// Autoplay of config rounds (RFC-010 section D, ADR-027; W-61's "Config
// rounds"; W-13 and W-24 amended for the run only): the player's strategy, read
// and frozen at the run's start, and the moves and the cash-out the shell signs
// from it inside the run, with no press. The strategy is closed: one fixed
// option, or one drawn uniformly from the step's legal options with the
// session's injected random source (W-83's `seedRandom`: never `Math.random`,
// never the game), and the cash-out at a whole step compared with the
// Snapshot's `step`, never a multiplier (W-34). Each action goes through the
// round's own use case, checked as a press is: W-23's legality against the
// shell's own latest validated Snapshot and W-15's refusal of a step already
// signed. An action that is not legal stops the run, `not-legal`: nothing is
// signed for it, and the round waits for the player. Nothing reads the game's
// state beyond the validated Snapshot, and the game never drives an action.

import type { RandomSource } from "@intraverse/se-client-signing";
import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type {
  AutoplayOption,
  AutoplayStop,
  AutoplayStrategy,
} from "./autoplay-types.ts";
import type { PickOutcome } from "./controller-bridge-types.ts";
import type { Pick } from "./controller-protocol.ts";

/** What the shell signs for the run at a step: a move, or the cash-out. */
export type StepAction =
  | { readonly kind: "move"; readonly pick: Pick }
  | { readonly kind: "cash-out" };

const whole = (value: unknown, low: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= low;

const RANDOM: AutoplayOption = Object.freeze({ kind: "random" });

const optionOf = (option: AutoplayOption): AutoplayOption | undefined => {
  switch (option.kind) {
    case "random": {
      return RANDOM;
    }
    case "fixed": {
      return whole(option.option, 0)
        ? Object.freeze({ kind: "fixed", option: option.option })
        : undefined;
    }
    default: {
      return undefined;
    }
  }
};

/**
 * The strategy, frozen, when its option is a known kind (a fixed one a whole
 * number of at least 0) and its cash-out step a whole number of at least 1;
 * else `undefined`.
 */
export const readStrategy = (
  strategy: AutoplayStrategy,
): AutoplayStrategy | undefined => {
  const option = optionOf(strategy.option);
  if (option === undefined || !whole(strategy.cashOutStep, 1)) return undefined;
  return Object.freeze({ option, cashOutStep: strategy.cashOutStep });
};

const RANGE = 0x1_00_00_00_00;
/** Draws after which a source that only gives rejected values fails. */
const MAX_DRAWS = 64;

/**
 * An index below `count` drawn uniformly from `random`: four bytes as an
 * unsigned 32-bit number, drawn again while it falls in the range's biased
 * tail, so no option is likelier than another. A source that gives only such
 * values throws (the run stops, `error`).
 */
export const uniformIndex = (random: RandomSource, count: number): number => {
  const limit = RANGE - (RANGE % count);
  for (let draw = 0; draw < MAX_DRAWS; draw += 1) {
    const bytes = random(4);
    const value = new DataView(
      bytes.buffer,
      bytes.byteOffset,
      bytes.byteLength,
    ).getUint32(0);
    if (value < limit) return value % count;
  }
  throw new RangeError("the random source gave no usable value");
};

const CASH_OUT: StepAction = Object.freeze({ kind: "cash-out" });

type ActiveStep = {
  readonly round: string;
  /** The Snapshot's `step`: the moves survived. */
  readonly step: number;
  readonly steps: readonly {
    readonly index: number;
    readonly optionCount: number;
  }[];
};

/** `snapshot`'s round and step when it is an `active` steps round. */
const activeStep = (snapshot: ValidSnapshotV2): ActiveStep | undefined => {
  const { roundId, step, config } = snapshot;
  if (
    snapshot.status !== "active" ||
    config.kind !== "steps" ||
    roundId === undefined ||
    step === undefined
  ) {
    return undefined;
  }
  return { round: roundId, step, steps: config.steps };
};

/**
 * What the strategy does at `snapshot`, an `active` steps round: the cash-out
 * once its `step` reached the strategy's, else the move at that step with the
 * strategy's option. `undefined` for any other Snapshot.
 */
export const stepAction = (
  snapshot: ValidSnapshotV2,
  strategy: AutoplayStrategy,
  random: RandomSource,
): StepAction | undefined => {
  const active = activeStep(snapshot);
  if (active === undefined) return undefined;
  const at = active.step;
  if (at >= strategy.cashOutStep) return CASH_OUT;
  // The step by its node id, as the bridge's pre-check finds it; a step the
  // config lacks is left to W-23's check, which finds it not legal.
  const node = active.steps.find(step => step.index === at) ?? {
    index: at,
    optionCount: 1,
  };
  const option =
    strategy.option.kind === "fixed"
      ? strategy.option.option
      : uniformIndex(random, node.optionCount);
  return Object.freeze({
    kind: "move",
    pick: Object.freeze({ step: node.index, option }),
  });
};

/**
 * The run's strategy for `latest`'s rounds: required and read for config
 * (`steps`) rounds, absent for book rounds; `null` when it does not fit.
 */
export const strategyFor = (
  latest: ValidSnapshotV2,
  wanted: AutoplayStrategy | undefined,
): AutoplayStrategy | undefined | null => {
  if (latest.presentation !== "steps")
    return wanted === undefined ? undefined : null;
  return wanted === undefined ? null : (readStrategy(wanted) ?? null);
};

export type StepDriverPorts = {
  /** Signs and sends `action` through the round's use case (W-23, W-15). */
  readonly act: (action: StepAction) => Promise<PickOutcome>;
  /** The session's injected random source (W-83's `seedRandom`). */
  readonly random: RandomSource;
  /** The session's latest accepted Snapshot, read once an action settles. */
  readonly latest: () => ValidSnapshotV2 | undefined;
  readonly running: () => boolean;
  readonly stop: (reason: AutoplayStop) => void;
};

export type StepDriver = {
  /** The run's strategy; `undefined` for a run of book rounds. */
  readonly use: (strategy: AutoplayStrategy | undefined) => void;
  /**
   * A Snapshot of the run's own round: the driver acts on it when it is
   * `active` at a step it has not acted on, and nothing of the run is in
   * flight.
   */
  readonly consider: (snapshot: ValidSnapshotV2) => void;
};

/** The run's actions in its config rounds, one at a time. */
export const createStepDriver = (ports: StepDriverPorts): StepDriver => {
  let strategy: AutoplayStrategy | undefined;
  let acting = false;
  // The last step of a round the run's action was taken at: a read that shows
  // it again (an older one, or the answer of a move not yet applied) acts on
  // nothing.
  let done: { readonly round: string; readonly step: number } | undefined;

  const settled = (
    at: ActiveStep,
    action: StepAction,
    outcome: PickOutcome,
  ): void => {
    acting = false;
    if (!ports.running()) return;
    if (!outcome.accepted) {
      // Not legal: the round waits for the player. Busy or not active (the
      // round not ready, or the player's own action in flight): the next read
      // decides. Anything else fails closed.
      if (outcome.reason === "not_legal") ports.stop("not-legal");
      else if (outcome.reason !== "busy" && outcome.reason !== "not_active") {
        ports.stop("error");
      }
      return;
    }
    done = {
      round: at.round,
      step: action.kind === "cash-out" ? Number.MAX_SAFE_INTEGER : at.step,
    };
    // The action's answer was seen while it was in flight: act on it now.
    const latest = ports.latest();
    if (latest?.roundId === at.round) consider(latest);
  };

  const consider = (snapshot: ValidSnapshotV2): void => {
    if (strategy === undefined || acting || !ports.running()) return;
    const at = activeStep(snapshot);
    if (
      at === undefined ||
      (done?.round === at.round && at.step <= done.step)
    ) {
      return;
    }
    let action: StepAction | undefined;
    try {
      action = stepAction(snapshot, strategy, ports.random);
    } catch {
      ports.stop("error");
      return;
    }
    if (action === undefined) return;
    const taken = action;
    acting = true;
    void ports.act(taken).then(
      outcome => {
        settled(at, taken, outcome);
        return null;
      },
      () => {
        acting = false;
        ports.stop("error");
        return null;
      },
    );
  };

  return Object.freeze({
    use: (next: AutoplayStrategy | undefined): void => {
      strategy = next;
      done = undefined;
    },
    consider,
  });
};
