// The UI state's smaller transitions: keeping a round that ended as the ended
// round (W-40, with its last verdict for the round receipt, W-59), leaving it
// once another round shows (W-40), clearing a typed error when the player tries again (W-42), and
// whether the game's latest copy was built (W-38, W-55), a book round's result
// from its start's answer at the shown version (W-86), and a failed round that
// is not the shown one (W-88). wrapper-state.ts re-exports them with the rest
// of the state's transitions.

import {
  type RoundCheck,
  roundIsOver,
  type SeededFailure,
  type SnapshotInput,
} from "./round-input.ts";
import type { RoundVerdict } from "./round-verdict.ts";
import { isRoundsFull } from "./rounds-full.ts";
import type { EndedRound, WrapperState } from "./wrapper-state.ts";

const withoutEndedRound = ({
  endedRound: _ended,
  ...rest
}: WrapperState): WrapperState => rest;

/** The earlier page's round goes once a round of this page shows (W-40a). */
export const withoutEarlierRound = ({
  earlierRound: _earlier,
  ...rest
}: WrapperState): WrapperState => rest;

/**
 * A Snapshot is the next answer: the last error and refusal go (W-42). The
 * notice that every place of the depth is taken stays while the rounds in
 * flight are read (W-100): a result released, or the next start, ends it.
 */
export const withoutAnswers = ({
  problem,
  refused: _refused,
  refusal: _refusal,
  ...rest
}: WrapperState): WrapperState =>
  problem !== undefined && isRoundsFull(problem) ? { ...rest, problem } : rest;

const withoutProblem = ({
  problem: _problem,
  ...rest
}: WrapperState): WrapperState => rest;

/**
 * The player started another round from the ended round `from` (W-40): once a
 * Snapshot of another round is shown, `from`'s panel goes. Until then (a start
 * refused, or not answered yet) it stays with its result.
 */
export const leaveEndedRound = (
  state: WrapperState,
  from: string,
): WrapperState =>
  state.endedRound?.roundId === from &&
  state.snapshot?.roundId !== undefined &&
  state.snapshot.roundId !== from
    ? withoutEndedRound(state)
    : state;

/** The player asks to try again: the error goes until the next answer. */
export const clearProblem = (state: WrapperState): WrapperState =>
  state.problem === undefined ? state : withoutProblem(state);

/**
 * Whether the latest Snapshot's game copy was built (W-38, W-55): a `playback`
 * copy that failed closed shows the notice in place of the frame until a later
 * one is built.
 */
export const gameCopied = (
  state: WrapperState,
  copied: boolean,
): WrapperState => {
  if (!copied) {
    return state.gameCopyFailed === true
      ? state
      : { ...state, gameCopyFailed: true };
  }
  if (state.gameCopyFailed === undefined) return state;
  const { gameCopyFailed: _failed, ...rest } = state;
  return rest;
};

/**
 * The shown round is over: it is kept as the ended round until the player
 * starts another one (W-40), with its result. The slow notice goes with the
 * poll.
 */
export const endRound = (
  state: WrapperState,
  snapshot: SnapshotInput,
  check: RoundCheck | undefined,
): WrapperState =>
  snapshot.roundId === undefined
    ? state
    : {
        ...state,
        slow: false,
        endedRound: {
          roundId: snapshot.roundId,
          status: snapshot.status as EndedRound["status"],
          ...(check === undefined ? {} : { verdict: verdictOf(check) }),
          // Its result is the start's answer's (W-86): a read of it showing it
          // over replaces this ended round with one that is not `early`.
          ...(check?.early === true ? { early: true as const } : {}),
        },
      };

/** What the ended round keeps of the shell's checks (W-59). */
export const verdictOf = (check: RoundCheck): RoundVerdict => ({
  verdict: check.verdict,
  ...(check.seeded === undefined ? {} : { seeded: check.seeded }),
  ...(check.seededFailure === undefined
    ? {}
    : { seededFailure: check.seededFailure }),
});

/**
 * A round of this page that failed a check while another round was the shell's
 * (W-88: a next bet may already be in flight): the failed-round state names it,
 * not the round shown.
 */
export type FailedRound = {
  readonly roundId: string;
  readonly failure: SeededFailure;
};

/** The check that put the page in the failed-round state, if one did. */
export const failureOf = (state: WrapperState): SeededFailure | undefined =>
  state.failedRound?.failure ?? state.check?.seededFailure;

/**
 * Whether `snapshot`, at the shown round's `version`, is news the shell gives
 * from the start's answer (W-86), with no newer Snapshot to carry it: a book
 * result that came after the start was answered (a late commitment, W-84), or
 * the `starting` round's board, `active`. W-29 drops older Snapshots, not
 * these.
 */
export const newlyFromAnswer = (
  state: WrapperState,
  snapshot: SnapshotInput,
  check: RoundCheck | undefined,
): boolean => {
  const shown = state.snapshot;
  return (
    shown !== undefined &&
    snapshot.version === shown.version &&
    snapshot.roundId === shown.roundId &&
    ((check?.early === true &&
      state.check?.early !== true &&
      !roundIsOver(shown)) ||
      (shown.status === "starting" && snapshot.status === "active"))
  );
};
