// What the bar reads off the state besides its slots: the note that replaces a
// state's own (a pending move's waiting detail, W-16; the slow notice, W-35;
// the player's limit that stopped the last run of autoplay, W-61).

import type { Messages } from "./messages.ts";
import type { AutoplayLimitStop, ViewOptions } from "./view-options.ts";
import type { WrapperState } from "./wrapper-state.ts";

/**
 * The note of a pending move or cash-out (W-16, W-57): only while an error that
 * does not stop the round shows beside an `active` round, so normal play never
 * flashes it.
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
 * The note that replaces the state's own: the waiting detail, the slow notice,
 * or the player's limit that stopped the last run, until the next start (W-61).
 * A run's count left is the autoplay segment's.
 */
export const waitingDetail = (
  m: Messages,
  state: WrapperState,
  options?: ViewOptions,
): string | undefined => {
  const limit = options?.autoplay?.limitStop;
  return (
    pendingDetail(m, state) ??
    (state.slow ? m["notice.slow"] : undefined) ??
    (limit === undefined ? undefined : limitStopText(m, limit))
  );
};

/** The words of the player's limit that stopped a run (W-61). */
export const limitStopText = (m: Messages, limit: AutoplayLimitStop): string =>
  m[limit === "loss-limit" ? "autoplay.stoppedLoss" : "autoplay.stoppedWin"];
