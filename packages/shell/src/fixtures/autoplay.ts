// Test-only: autoplay's run (autoplay-run.ts) over fake ports: a manual
// timer, starts the test answers, and the session's latest Snapshot the test
// sets, and a config round's actions (ADR-027) the test answers. Book
// Snapshots from fixtures/book.ts and config ones from fixtures/vectors.ts,
// each with the operator's autoplay policy (`context.autoplay`, W-61) that
// allows the test's runs, validated.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type { Amount } from "../autoplay-bet.ts";
import type { AutoplayPolicy } from "../autoplay-policy.ts";
import {
  type AutoplayPorts,
  type AutoplayRun,
  createAutoplayRun,
} from "../autoplay-run.ts";
import type { AutoplayRequest, AutoplayStop } from "../autoplay-types.ts";
import type { Bet } from "../round-types.ts";
import type { SessionRead } from "../session-types.ts";
import { type BookStatus, bookInput, versioned } from "./book.ts";
import { recordingRandom } from "./seeded.ts";
import { snapshot, type Status } from "./vectors.ts";

export const BET: Bet = { value: "100", unit: "EUR", decimals: 2 };

export const REQUEST: AutoplayRequest = {
  count: 3,
  bet: BET,
  minIntervalMs: 2500,
};

/** The policy the fixture's Snapshots state: it allows `REQUEST`'s runs. */
export const POLICY: AutoplayPolicy = {
  counts: [1, 2, 3, 5, 10],
  minIntervalMs: 0,
  requireLossLimit: false,
};

/**
 * `input` (a Snapshot input) with `context.autoplay` set to `policy`, or
 * removed when `policy` is `undefined`.
 */
export const withPolicy = (
  input: Record<string, unknown>,
  policy: AutoplayPolicy | undefined,
): Record<string, unknown> => {
  const context = { ...(input["context"] as Record<string, unknown>) };
  if (policy === undefined) delete context["autoplay"];
  else context["autoplay"] = { ...policy, counts: [...policy.counts] };
  return { ...input, context };
};

/** A book Snapshot's input of `status`, with `policy` (the fixture's). */
export const policyInput = (
  status: BookStatus,
  policy: AutoplayPolicy = POLICY,
): Record<string, unknown> => withPolicy(bookInput(status), policy);

export const read = (value: ValidSnapshotV2): SessionRead => ({
  kind: "snapshot",
  snapshot: value,
});

/**
 * A book Snapshot of `status` at `version`, with the fixture's policy, and
 * `bet` changed by `edit`.
 */
export const book = (
  status: "idle" | "starting" | "won" | "lost",
  version: number,
  edit: (bet: Record<string, unknown>) => void = () => {},
): ValidSnapshotV2 => {
  const input = policyInput(status);
  edit(input["bet"] as Record<string, unknown>);
  return versioned(input, version);
};

/**
 * A config (`steps`) Snapshot of `status` at `version`, at `step` when given,
 * with the fixture's policy and, for a result, a `payout` of `cents` base units
 * of EUR: the vectors' round, three steps of 3, 3, and 4 options once
 * `active`.
 */
export const steps = (
  status: Status,
  version: number,
  step?: number,
  cents?: string,
): ValidSnapshotV2 => {
  const input: Record<string, unknown> = withPolicy(
    structuredClone(snapshot(status, step === undefined ? {} : { step })),
    POLICY,
  );
  if (cents !== undefined) {
    input["payout"] = {
      value: cents,
      decimals: 2,
      unit: "EUR",
      normalized: 0,
      formatted: `€${cents}`,
    };
  }
  return versioned(input, version);
};

/** Lets a settled start's `then` run. */
const settled = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
};

/** A config round's action of the run (autoplay-steps.ts). */
type StepAction = Parameters<AutoplayPorts["act"]>[0];
type PickOutcome = Awaited<ReturnType<AutoplayPorts["act"]>>;

type Timer = { readonly callback: () => void; readonly ms: number };

export type Harness = {
  readonly run: AutoplayRun;
  /** The bets each start sent. */
  readonly starts: Bet[];
  /** What the run handed to the UI. */
  readonly answers: SessionRead[];
  readonly timers: Timer[];
  readonly state: { latest: ValidSnapshotV2 };
  /** The rounds whose start's answer gave the result (W-86), and its payout. */
  readonly early: Map<string, Amount>;
  /** Answers the start in flight and lets the run see it. */
  readonly answer: (value: SessionRead) => Promise<void>;
  /** The start in flight rejects. */
  readonly failStart: () => Promise<void>;
  /** A read the session made (the Wrapper's poll), seen by the run. */
  readonly see: (value: ValidSnapshotV2) => void;
  /** Fires the oldest timer. */
  readonly fire: () => void;
  readonly close: () => void;
  /** The actions the run took in config rounds, in order. */
  readonly acts: StepAction[];
  /**
   * Answers the action in flight with `outcome`; an accepted one's answer,
   * `after`, is seen first, as the session settles it before it returns.
   */
  readonly settleAct: (
    outcome: PickOutcome,
    after?: ValidSnapshotV2,
  ) => Promise<void>;
};

export const harness = (
  latest: ValidSnapshotV2 = book("idle", 1),
  ports: Partial<
    Pick<AutoplayPorts, "afterReveal" | "random" | "stepsAutoplay">
  > = {},
): Harness => {
  const starts: Bet[] = [];
  const acts: StepAction[] = [];
  let acting: ((outcome: PickOutcome) => void) | undefined;
  const answers: SessionRead[] = [];
  const timers: Timer[] = [];
  let pending:
    | {
        readonly resolve: (read: SessionRead) => void;
        readonly reject: (error: Error) => void;
      }
    | undefined;
  let closed = false;
  const state: { latest: ValidSnapshotV2 } = { latest };
  const early = new Map<string, Amount>();
  const run = createAutoplayRun({
    latest: () => state.latest,
    early: roundId => (roundId === undefined ? undefined : early.get(roundId)),
    start: bet => {
      starts.push(bet);
      return new Promise((resolve, reject) => {
        pending = { resolve, reject };
      });
    },
    closed: () => closed,
    answer: answer => {
      answers.push(answer);
    },
    setTimeout: (callback, ms) => {
      const timer = { callback, ms };
      timers.push(timer);
      return timer;
    },
    clearTimeout: handle => {
      const at = timers.indexOf(handle as (typeof timers)[number]);
      if (at !== -1) timers.splice(at, 1);
    },
    act: action => {
      acts.push(action);
      return new Promise(resolve => {
        acting = resolve;
      });
    },
    random: recordingRandom(5),
    // The operators turned config autoplay on; a test turns it off.
    stepsAutoplay: true,
    ...ports,
  });
  /** Answers the start in flight and lets the run see it. */
  const inFlight = () => {
    const call = pending;
    pending = undefined;
    if (call === undefined) throw new Error("no start in flight");
    return call;
  };
  const answer = async (value: SessionRead): Promise<void> => {
    const call = inFlight();
    if (value.kind === "snapshot") state.latest = value.snapshot;
    call.resolve(value);
    await settled();
  };
  /** The start in flight fails with no answer (a use case that rejected). */
  const failStart = async (): Promise<void> => {
    inFlight().reject(new Error("the start failed"));
    await settled();
  };
  /** A read the session made (the Wrapper's poll), seen by the run. */
  const see = (value: ValidSnapshotV2): void => {
    state.latest = value;
    run.see(read(value));
  };
  const fire = (): void => {
    const timer = timers.shift();
    if (timer === undefined) throw new Error("no timer");
    timer.callback();
  };
  return {
    run,
    starts,
    answers,
    timers,
    state,
    early,
    answer,
    failStart,
    see,
    fire,
    close: (): void => {
      closed = true;
    },
    acts,
    settleAct: async (outcome, after) => {
      const resolve = acting;
      acting = undefined;
      if (resolve === undefined) throw new Error("no action in flight");
      if (after !== undefined) see(after);
      resolve(outcome);
      await settled();
    },
  };
};

/** Plays one round of the run: its start answered `starting`, then `result`. */
export const playRound = async (
  h: Harness,
  version: number,
  result: "won" | "lost" = "won",
): Promise<void> => {
  await h.answer(read(book("starting", version)));
  h.see(book(result, version + 1));
};

export const stopped = (h: Harness): AutoplayStop | undefined => {
  const state = h.run.state();
  return state.kind === "stopped" ? state.reason : undefined;
};
