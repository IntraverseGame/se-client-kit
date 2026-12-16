// What the Snapshot poller follows (W-35): the shown round, and whether its
// move or cash-out is not confirmed (W-16), or nothing when no poll may run (a
// typed error, a blocking state).

import { resultHeld, type RoundProgress, roundIsOver } from "./round-input.ts";
import type { ChangeCause } from "./view-options.ts";
import type { WrapperState } from "./wrapper-state.ts";

/**
 * What the poller follows: the shown round, and whether its move or cash-out is
 * not confirmed (W-16).
 */
export type Followed = {
  readonly round: RoundProgress | undefined;
  readonly unconfirmed?: boolean;
};

const NOTHING: Followed = Object.freeze({ round: undefined });

/** The round the poller follows, or none when nothing may be polled. */
export const followed = (state: WrapperState): Followed =>
  state.blocking === undefined && state.problem === undefined
    ? {
        round: state.snapshot,
        unconfirmed: state.check?.unconfirmed !== undefined,
      }
    : NOTHING;

/**
 * Which cause a change of the UI is shown with (W-46, W-55): a poll never moves
 * focus, except the poll that brings the result of the book round the player
 * just started (decided by the human, 2026-10-28): its start answered
 * `starting` and the round's result arrives by a poll, so the result heading
 * takes focus as it would after the player's own action. Only that round's
 * first shown result, and only once.
 */
export type ResultFocus = {
  /** The player asked to start a round. */
  readonly started: () => void;
  /**
   * The cause to show `state` with, given the cause of its change. A result
   * held while the game reveals it (W-101) moves no focus yet.
   */
  readonly causeOf: (state: WrapperState, cause: ChangeCause) => ChangeCause;
  /** Whether a held result put off a focus move until its reveal ends. */
  readonly afterReveal: () => boolean;
};

/**
 * Whether the bar holds a result while the game reveals it (W-101, W-38's
 * `reveal`, ADR-019): the result shown (`shown`, the state's own Snapshot
 * unless an overlapping round's released result shows, W-100) is of a round the
 * shell holds, over, and no blocking state shows. Several rounds may be held at
 * once; each one's result is held until its own release.
 */
export const revealHeld = (
  state: WrapperState,
  shown: WrapperState["snapshot"] = state.snapshot,
): boolean => resultHeld(state, shown);

/**
 * The app's `gameRevealing`: the shell's reveal hold names the rounds whose
 * result the bar holds, or none when every hold ended; the focus a held result
 * put off moves to the result once the shown result is no longer held (W-46,
 * W-101).
 */
export const revealing =
  (
    state: () => WrapperState,
    apply: (next: WrapperState, cause: ChangeCause) => void,
    focus: ResultFocus,
  ) =>
  (held: readonly string[]): void => {
    const was = state();
    const { revealing: _was, ...rest } = was;
    const next: WrapperState =
      held.length === 0 ? rest : { ...rest, revealing: held };
    const owed = revealHeld(was) && !revealHeld(next) && focus.afterReveal();
    apply(next, owed ? "player" : "poll");
  };

export const createResultFocus = (): ResultFocus => {
  // The player's start is waiting for its answer.
  let starting = false;
  // The book round the player started, until its result is shown.
  let round: string | undefined;
  // A focus move a held result put off until its reveal ends (W-101).
  let owed = false;
  const held = (state: WrapperState, cause: ChangeCause): ChangeCause => {
    if (!revealHeld(state)) {
      owed = false;
      return cause;
    }
    if (cause !== "poll") owed = true;
    return "poll";
  };
  const ownCause = (state: WrapperState, cause: ChangeCause): ChangeCause => {
    const { snapshot } = state;
    if (cause === "player") {
      if (starting) {
        starting = false;
        round =
          snapshot?.presentation === "playback" &&
          snapshot.status === "starting"
            ? snapshot.roundId
            : undefined;
      }
      return cause;
    }
    if (round === undefined || snapshot?.roundId !== round) return cause;
    if (!roundIsOver(snapshot)) return cause;
    round = undefined;
    return "player";
  };
  return Object.freeze({
    started: (): void => {
      starting = true;
      round = undefined;
    },
    afterReveal: (): boolean => owed,
    causeOf: (state: WrapperState, cause: ChangeCause): ChangeCause =>
      held(state, ownCause(state, cause)),
  });
};
