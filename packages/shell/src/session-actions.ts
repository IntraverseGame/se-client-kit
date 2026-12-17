// The open session's use cases besides the start (W-23, W-24, W-74): the
// player's free-bet grants, the cash-out of the session's round, the game's
// pick through the round flow, and a run of autoplay's moves and cash-out in a
// config round (ADR-027), each through the same round flow. While a run goes
// the game's pick is refused `busy` (W-61's "Config rounds"; a granted game's
// bridge answers `not_now` first, W-111). Every answer is a validated
// Snapshot, a typed error, or a closed code; nothing returns a key, token, or
// signature.

import type { StepAction } from "./autoplay-steps.ts";
import type { PickOutcome, PickUseCase } from "./controller-bridge.ts";
import { createPickUseCase } from "./pick-use-case.ts";
import { beforeOf, type Before, refused } from "./session-answers.ts";
import type { SessionRound } from "./session-round.ts";
import type { ChangeSource, SessionRead } from "./session-types.ts";
import type { FreeBetGrant, SnapshotReader } from "./snapshot-read.ts";

export type SessionActionsHost = {
  readonly reader: Pick<SnapshotReader, "grants">;
  /** The session's round. */
  readonly current: () => SessionRound | undefined;
  /** The answer of a use case that may not run (ended or changed), if any. */
  readonly closed: () => SessionRead | undefined;
  readonly changed: () => boolean;
  /** An action's answer (session-reads.ts). */
  readonly settle: (flow: SessionRound, before: Before) => SessionRead;
  /** One start or cash-out at a time (session-play.ts). */
  readonly oneAtATime: (
    action: () => Promise<SessionRead>,
  ) => Promise<SessionRead>;
  /** Hands an answer outside a call of the UI to the run and the UI. */
  readonly answer: (read: SessionRead, source: ChangeSource) => void;
  /** A run of autoplay goes: the game's pick is refused `busy`. */
  readonly running: () => boolean;
};

export type SessionActions = {
  readonly grants: () => Promise<readonly FreeBetGrant[]>;
  readonly cashOut: () => Promise<SessionRead>;
  readonly pick: PickUseCase;
  /**
   * A run's move or cash-out in a config round (ADR-027): the round's own use
   * case, checked as a press is (W-23, W-15); its answer is the run's.
   */
  readonly act: (action: StepAction) => Promise<PickOutcome>;
};

const BUSY: PickOutcome = Object.freeze({ accepted: false, reason: "busy" });

const NOT_ACTIVE: PickOutcome = Object.freeze({
  accepted: false,
  reason: "not_active",
});

export const createSessionActions = (
  host: SessionActionsHost,
): SessionActions => {
  const { closed, current, settle } = host;

  // The usable free-bet grants (W-74): none once closed; no page is asked then.
  const grants = async (): Promise<readonly FreeBetGrant[]> => {
    if (closed() !== undefined) return [];
    let found: readonly FreeBetGrant[];
    try {
      found = await host.reader.grants();
    } catch (error) {
      // A session that ended while a read was in flight is none, not a throw.
      if (closed() !== undefined) return [];
      throw error;
    }
    return closed() === undefined ? found : [];
  };

  const cashOutOnce = async (): Promise<SessionRead> => {
    const flow = current();
    if (flow === undefined) return refused("not_active");
    const before = beforeOf(flow);
    const outcome = await flow.cashOut();
    return outcome.accepted ? settle(flow, before) : refused(outcome.reason);
  };

  const cashOut = (): Promise<SessionRead> => {
    const answer = closed();
    return answer === undefined
      ? host.oneAtATime(cashOutOnce)
      : Promise.resolve(answer);
  };

  // A changed session takes no pick (W-53): its bridge is closed anyway.
  const flowPick = createPickUseCase(() =>
    host.changed() ? undefined : current(),
  );
  // An action through the round flow (the gate, W-23); its answer reaches the
  // run and the UI through `onChange`, as `source`'s.
  const through = async (
    action: (flow: SessionRound | undefined) => Promise<PickOutcome>,
    source: ChangeSource,
  ): Promise<PickOutcome> => {
    const flow = host.changed() ? undefined : current();
    const before = beforeOf(flow);
    const outcome = await action(flow);
    if (outcome.accepted && flow !== undefined) {
      host.answer(settle(flow, before), source);
    }
    return outcome;
  };

  // The game's pick: never while a run goes, whose moves are the strategy's.
  const pick: PickUseCase = value =>
    host.running()
      ? Promise.resolve(BUSY)
      : through(() => flowPick(value), "pick");

  const act = (action: StepAction): Promise<PickOutcome> =>
    through(flow => {
      if (flow === undefined) return Promise.resolve(NOT_ACTIVE);
      return action.kind === "move" ? flow.pick(action.pick) : flow.cashOut();
    }, "autoplay");

  return Object.freeze({ grants, cashOut, pick, act });
};
