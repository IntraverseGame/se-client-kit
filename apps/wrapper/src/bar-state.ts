// What the bar reads off the state besides its slots: the note that replaces a
// state's own (a pending move's waiting detail, W-16; the slow notice, W-35;
// the player's limit that stopped the last run of autoplay, W-61).

import type { AutoplayLimitStop } from "./autoplay-view.ts";
import type { Messages } from "./messages.ts";
import type { ViewOptions } from "./view-options.ts";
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

const LIMIT_STOP_KEYS = {
  "loss-limit": "autoplay.stoppedLoss",
  "win-limit": "autoplay.stoppedWin",
  win: "autoplay.stoppedOnWin",
  "not-legal": "autoplay.stoppedNotLegal",
} as const satisfies Record<AutoplayLimitStop, keyof Messages>;

/** The words of what the player set that stopped a run (W-61). */
export const limitStopText = (m: Messages, limit: AutoplayLimitStop): string =>
  m[LIMIT_STOP_KEYS[limit]];

/**
 * Whether the status slot and the note line show (W-108). Over the bar always;
 * for a granted game, as a toast over the frame only for what is in progress: a
 * move or cash-out not confirmed, and a connection problem, always the
 * Wrapper's; preparing, checking, settling, the slow notice, and a run of
 * autoplay only with `toasts: "wrapper"` (with `"game"`, the game is sent
 * `status`).
 */
export const toastShown = (
  state: WrapperState,
  options: ViewOptions,
): boolean => {
  const { hud } = options;
  if (hud === undefined) return true;
  const { snapshot, check } = state;
  if (
    check?.unconfirmed !== undefined ||
    state.connectionProblem ||
    state.offline
  ) {
    return true;
  }
  if (hud.toasts === "game" || state.blocking !== undefined) return false;
  return (
    options.autoplay?.run !== undefined ||
    snapshot?.status === "starting" ||
    snapshot?.status === "resolving" ||
    (snapshot?.status === "active" && check?.verdict === "checking") ||
    state.slow
  );
};
