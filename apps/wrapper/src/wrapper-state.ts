// The UI's state, and the pure transitions that change it. Everything comes
// from validated Snapshots and typed errors (W-28, W-29) or from the shell's
// verdicts; nothing here holds or sees a key or a token.

import type { EarlierRound } from "./earlier-round-input.ts";
import {
  type ProblemInput,
  type RoundCheck,
  roundIsOver,
  type RoundStatus,
  type SnapshotInput,
  type SnapshotRead,
} from "./round-input.ts";
import type { RoundVerdict } from "./round-verdict.ts";
import {
  clearProblem,
  endRound,
  type FailedRound,
  failureOf,
  gameCopied,
  leaveEndedRound,
  newlyEarly,
  withoutAnswers,
  withoutEarlierRound,
} from "./state-transitions.ts";

/**
 * The states that replace the round view (W-44), each shown distinctly. The
 * shell decides `other-tab` and `unsupported-browser` (W-14),
 * `verification-failed` (W-84), and `out-of-sync` (W-19); the UI only shows
 * them.
 */
export type BlockingState =
  | "loading"
  | "configuration-error"
  | "session-ended"
  /** A session that was open and ended (W-7, W-42): the launch had succeeded. */
  | "session-lapsed"
  | "other-tab"
  | "unsupported-browser"
  | "verification-failed"
  | "out-of-sync"
  | "snapshot-rejected"
  /** A changed session (W-53): "this round failed verification", final. */
  | "session-changed"
  /** A player-seed check failed (W-88), final; a new launch's wait (W-90). */
  | "round-failed"
  | "finishing";

/** A round that ended, kept until the player starts another one (W-39, W-40). */
export type EndedRound = {
  readonly roundId: string;
  /** The round's result. */
  readonly status: Extract<RoundStatus, "won" | "lost" | "canceled">;
  /**
   * The shell's last verdict of the round when it ended, for the round receipt
   * (W-59): a failure stays a failure after the round ends, and the details of
   * its signed start stay too (W-83).
   */
  readonly verdict?: RoundVerdict;
  /** Ended on its start's answer (W-86): its id waits for a read (W-39). */
  readonly early?: true;
};

export type WrapperState = {
  readonly blocking?: BlockingState;
  /** The last accepted Snapshot. */
  readonly snapshot?: SnapshotInput;
  /** The shell's checks of that Snapshot's round, when it holds the round. */
  readonly check?: RoundCheck;
  /** The shell did not act on the player's last request (nothing was sent). */
  readonly refused?: true;
  /** Why (W-82, W-85, W-88). */
  readonly refusal?: string | undefined;
  /** The game's `hello` did not declare what the Wrapper sends (W-38). */
  readonly gameIncompatible?: true;
  /** The SDK version gate blocked the game's SDK (W-110): final cover. */
  readonly gameBlocked?: true;
  /** The game declared `inset`: it draws under the bar (RFC-005, W-38). */
  readonly gameInset?: true;
  /** The rounds whose result the game reveals (W-101; poll-follow.ts). */
  readonly revealing?: readonly string[];
  /** The latest `playback` copy failed closed (W-38, W-55; stage-plan.ts). */
  readonly gameCopyFailed?: true;
  readonly endedRound?: EndedRound;
  /** The round the failed-round state names when it is not the shown one. */
  readonly failedRound?: FailedRound;
  /** An earlier page's round, shown at `idle` until a round of this one is. */
  readonly earlierRound?: EarlierRound;
  /** The typed error of the last call, shown beside the round (W-42). */
  readonly problem?: ProblemInput;
  /** A request got no response (W-43); cleared by the next response. */
  readonly connectionProblem: boolean;
  /** The browser reports being offline (W-43). */
  readonly offline: boolean;
  /** Polling has gone on longer than expected (W-35). */
  readonly slow: boolean;
};

export const initialState: WrapperState = Object.freeze({
  blocking: "loading",
  connectionProblem: false,
  offline: false,
  slow: false,
});

/** The codes that end the session when they answer a call (W-7, W-42). */
export const SESSION_ENDING_CODES: ReadonlySet<string> = new Set([
  "SESSION_EXPIRED",
  "SESSION_REVOKED",
  "UNAUTHENTICATED",
]);

/** States nothing later clears: the page has to be launched again. */
const FINAL_STATES: ReadonlySet<BlockingState> = new Set([
  "configuration-error",
  "session-ended",
  "session-lapsed",
  "other-tab",
  "unsupported-browser",
  "session-changed",
  "round-failed",
]);

/** States of one round: only its end, or another round, clears them. */
const ROUND_STATES: ReadonlySet<BlockingState> = new Set([
  "verification-failed",
  "out-of-sync",
]);

/** Whether the state is final: nothing later replaces it. */
export const isFinal = (state: WrapperState): boolean =>
  state.blocking !== undefined && FINAL_STATES.has(state.blocking);

/** Whether an accepted Snapshot lifts the current blocking state. */
const lifts = (state: WrapperState, snapshot: SnapshotInput): boolean =>
  state.blocking === undefined ||
  !ROUND_STATES.has(state.blocking) ||
  roundIsOver(snapshot);

const without = <K extends keyof WrapperState>(
  state: WrapperState,
  key: K,
): WrapperState => {
  const next = { ...state };
  delete next[key];
  return next;
};

/** The blocking state the shell's checks call for, if any (W-19, W-84, W-44). */
const checkBlocking = (check: RoundCheck): BlockingState | undefined => {
  if (check.seededFailure !== undefined) return "round-failed";
  if (check.verdict === "verification-failed") return "verification-failed";
  return check.outOfSync ? "out-of-sync" : undefined;
};

/**
 * Records the shell's checks of the shown round. A failed check blocks the
 * round until it is over (W-88: the page takes no further bet until it is
 * reloaded); a round that is over shows its result.
 */
const withCheck = (
  state: WrapperState,
  check: RoundCheck | undefined,
): WrapperState => {
  const shown = state.snapshot;
  if (check === undefined) return without(state, "check");
  const next = { ...state, check };
  const blocking = checkBlocking(check);
  return blocking === undefined ||
    shown === undefined ||
    (blocking !== "round-failed" && roundIsOver(shown))
    ? next
    : block(next, blocking);
};

/**
 * Accepts a validated Snapshot, or ignores it when its `version` is lower than
 * the last accepted one, or equal to it (W-29), unless it newly carries the
 * shell's early result of the shown round (W-86); the shell's checks of the
 * round, which may have decided since, are applied either way. An ended round
 * is kept as `endedRound` until the player starts another round (W-40).
 */
export const acceptSnapshot = (
  state: WrapperState,
  snapshot: SnapshotInput,
  check?: RoundCheck,
): WrapperState => {
  if (isFinal(state)) {
    return state;
  }
  if (
    state.snapshot !== undefined &&
    snapshot.version <= state.snapshot.version &&
    !newlyEarly(state, snapshot, check)
  ) {
    const kept =
      check !== undefined && snapshot.roundId === state.snapshot.roundId
        ? withCheck(state, check)
        : state;
    return kept.connectionProblem
      ? { ...kept, connectionProblem: false }
      : kept;
  }
  const base = withoutAnswers(state);
  let next: WrapperState = {
    ...(lifts(state, snapshot) ? without(base, "blocking") : base),
    snapshot,
    connectionProblem: false,
  };
  if (state.snapshot?.status !== snapshot.status) {
    next = { ...next, slow: false };
  }
  // The player's own round shows: the earlier page's goes, for good (W-40a).
  if (snapshot.status !== "idle") next = withoutEarlierRound(next);
  if (roundIsOver(snapshot)) {
    next = endRound(next, snapshot, check);
  }
  return withCheck(next, check);
};

/** A validated typed error (W-42). */
export const acceptProblem = (
  state: WrapperState,
  problem: ProblemInput,
): WrapperState => {
  if (isFinal(state)) {
    return state;
  }
  if (SESSION_ENDING_CODES.has(problem.code)) {
    return { ...state, blocking: "session-lapsed", connectionProblem: false };
  }
  if (problem.code === "STALE_ACTION") {
    return { ...state, blocking: "out-of-sync", connectionProblem: false };
  }
  if (problem.code === "ROUND_ACTIVE" && problem.snapshot !== undefined) {
    // The open round's Snapshot, validated with the problem: resume from it.
    return acceptSnapshot(state, problem.snapshot);
  }
  return { ...state, problem, connectionProblem: false };
};

/** One Snapshot read's outcome. */
export const acceptRead = (
  state: WrapperState,
  read: SnapshotRead,
): WrapperState => {
  switch (read.kind) {
    case "snapshot": {
      return acceptSnapshot(state, read.snapshot, read.check);
    }
    case "problem": {
      return acceptProblem(state, read.problem);
    }
    case "rejected": {
      return block(state, "snapshot-rejected");
    }
    case "network": {
      return isFinal(state) ? state : { ...state, connectionProblem: true };
    }
    case "session-ended": {
      return block(state, "session-lapsed");
    }
    case "session-changed": {
      return block(state, "session-changed");
    }
    case "refused": {
      return isFinal(state)
        ? state
        : { ...state, refused: true, refusal: read.reason };
    }
    default: {
      return state;
    }
  }
};

/**
 * Shows a blocking state (W-44). A final one (configuration error, session
 * ended, another tab) is never replaced.
 */
export const block = (
  state: WrapperState,
  blocking: BlockingState,
): WrapperState => (isFinal(state) ? state : { ...state, blocking });

/**
 * A round that is not the shell's current one failed a check (W-88): the
 * failed-round state, naming that round and its check, final like the others.
 */
export const failRound = (
  state: WrapperState,
  failed: FailedRound,
): WrapperState =>
  isFinal(state)
    ? state
    : { ...state, blocking: "round-failed", failedRound: failed };

export type { FailedRound };
export { clearProblem, failureOf, gameCopied, leaveEndedRound };
