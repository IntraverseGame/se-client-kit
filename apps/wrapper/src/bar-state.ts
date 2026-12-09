// What the bar reads off the state besides its slots: the status detail that
// replaces a state's own (a pending move's waiting detail, W-16; the slow
// notice, W-35; a run of autoplay, and the player's limit that stopped the
// last run, W-61), and the state edge (W-60), a 2 px
// line that mirrors the status line: it sweeps while a round is starting,
// checked, or resolving (or a start is in flight), flashes once on a win (a
// payout above the stake, as the status line words it), and takes the problem
// colour while a connection problem or an error shows. The edge is decoration
// (`aria-hidden`): the status line carries the meaning.

import { withCount } from "./bar-messages.ts";
import type { Messages } from "./messages.ts";
import { resultOf } from "./round-amounts.ts";
import type { AutoplayLimitStop, ViewOptions } from "./view-options.ts";
import type { WrapperState } from "./wrapper-state.ts";

/** The state edge's form (W-60). */
export type Edge = "none" | "sweep" | "won" | "problem";

/**
 * The status detail of a pending move or cash-out (W-16, W-57): only while an
 * error that does not stop the round shows beside an `active` round, so normal
 * play never flashes it.
 */
const pendingDetail = (
  m: Messages,
  state: WrapperState,
): string | undefined => {
  const pending = state.check?.pending;
  const erred =
    state.problem !== undefined ||
    state.refused === true ||
    state.connectionProblem;
  if (pending === undefined || !erred || state.snapshot?.status !== "active") {
    return undefined;
  }
  return pending === "cash-out"
    ? m["detail.waitingCashOut"]
    : m["detail.waitingMove"];
};

/**
 * The detail that replaces the status line's own: the waiting detail, the slow
 * notice, "Autoplay · n left" while a run goes, or the player's limit that
 * stopped the last run until the next start (W-61).
 */
export const waitingDetail = (
  m: Messages,
  state: WrapperState,
  options?: ViewOptions,
): string | undefined => {
  const run = options?.autoplay?.run;
  const limit = options?.autoplay?.limitStop;
  return (
    pendingDetail(m, state) ??
    (state.slow ? m["notice.slow"] : undefined) ??
    (run === undefined
      ? undefined
      : withCount(m["autoplay.status"], run.left)) ??
    (limit === undefined ? undefined : limitStopText(m, limit))
  );
};

/** The words of the player's limit that stopped a run (W-61). */
export const limitStopText = (m: Messages, limit: AutoplayLimitStop): string =>
  m[limit === "loss-limit" ? "autoplay.stoppedLoss" : "autoplay.stoppedWin"];

/** The state edge for the state (W-60). */
export const edgeOf = (state: WrapperState, options: ViewOptions): Edge => {
  const { snapshot, check } = state;
  // The alert line's errors (W-41 to W-43), and every state on the cover.
  if (
    state.problem !== undefined ||
    state.refused === true ||
    state.connectionProblem ||
    (state.blocking !== undefined && state.blocking !== "loading") ||
    state.gameIncompatible === true
  ) {
    return "problem";
  }
  if (
    options.calling === true ||
    snapshot?.status === "starting" ||
    snapshot?.status === "resolving" ||
    (snapshot?.status === "active" && check?.verdict === "checking")
  ) {
    return "sweep";
  }
  // A win is the result the status line words as one (W-31): the payout above
  // the stake (a free bet: above 0), never the bet or part of it returned.
  return snapshot !== undefined &&
    resultOf(snapshot, check?.bet, check?.grantId !== undefined) === "won"
    ? "won"
    : "none";
};
