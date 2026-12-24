// What the bar reads off the state besides its slots: the note that replaces a
// state's own (a pending move's waiting detail, W-16; the slow notice, W-35;
// the player's limit that stopped the last run of autoplay, W-61), and the
// balance slot (W-34, W-57).

import {
  balanceFigure,
  balanceHeld,
  balanceLook,
  type PartsInput,
} from "./bar-parts.ts";
import { balanceField, type Builder, type Child, demoBadge } from "./dom.ts";
import type { Messages } from "./messages.ts";
import type { ShownAmount } from "./round-input.ts";
import type { AutoplayLimitStop, ViewOptions } from "./view-options.ts";
import { type ShownWin, winField } from "./win-line.ts";
import type { WrapperState } from "./wrapper-state.ts";

/** What the balance slot shows for one update: its signature and its nodes. */
export type BalanceSlot = {
  readonly demo: boolean;
  readonly key: string;
  readonly children: () => readonly Child[];
};

/**
 * The balance slot (W-34, W-57, W-102): the play-money badge, the balance line
 * while the bar shows the round, and in the default bar's pills the win field
 * beside it, the last result's payout the bar showed until the next result
 * replaces it (`win`, the shown result's), kept in memory only. The balance
 * shows the latest figure read and derives none (W-34). It beats while a round
 * is in play, and is told as updating, still, after a book round's early result
 * (W-86) and beside a released result of an overlapping round (W-100); beside a
 * held result (W-101) it keeps the figure it showed before that result, which
 * the new one would give away, and beats as while the round played; a held
 * result gives no win. Its look is in its `key`: autoplay starting or ending
 * changes it.
 */
export const createBalanceSlot = (el: Builder) => {
  let last: ShownWin | undefined;
  let lastFigure: Pick<ShownAmount, "formatted" | "unit"> | undefined;
  return (
    { state, options, localized }: PartsInput,
    showsRound: boolean,
    win: ShownWin | undefined,
  ): BalanceSlot => {
    if (win !== undefined) last = win;
    const shownWin = last;
    const m = localized.messages;
    const { snapshot } = state;
    const look = balanceLook(state, options);
    const held = balanceHeld(state, options);
    if (!held) lastFigure = balanceFigure(snapshot) ?? lastFigure;
    // With no figure before the held result, a dash, never a word (W-101).
    const figure = held ? (lastFigure ?? "–") : balanceFigure(snapshot);
    const demo = snapshot?.context.mode === "demo";
    const pills = options.vertical !== true && options.split !== true;
    const round = showsRound && snapshot !== undefined;
    const current = win !== undefined;
    return {
      demo,
      key: JSON.stringify([
        look,
        figure,
        demo,
        round,
        pills && [last, current],
      ]),
      children: () => [
        demo && demoBadge(el, m),
        round && balanceField(el, m, figure ?? "", look),
        round && pills && winField(el, m, shownWin, current),
      ],
    };
  };
};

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
