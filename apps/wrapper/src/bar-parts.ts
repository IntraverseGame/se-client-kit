// The bar's slots for a state (W-57, RFC-005): the round as its status gives it
// (round-view.ts), or what a state on the cover gives (state-views.ts), and, at
// `idle`, the earlier page's round when the redeem answer named one (W-40a,
// earlier-round-view.ts): its words on the note line above the bar, its id and
// verify link in the round line. A released round that ended at its receipt
// has its own slots (ended-at-receipt-view.ts, W-100).

import type { BalanceLook, Builder } from "./dom.ts";
import { earlierRoundDetail, earlierRoundLine } from "./earlier-round-view.ts";
import { endedAtReceiptView } from "./ended-at-receipt-view.ts";
import type { Localized, Messages } from "./messages.ts";
import {
  endedUnread,
  resultHeld,
  roundIsOver,
  type ShownAmount,
  type SnapshotInput,
} from "./round-input.ts";
import { type BarContext, type RoundParts, roundView } from "./round-view.ts";
import { rtpPercent } from "./rtp.ts";
import { blockingView } from "./state-views.ts";
import type { ViewOptions } from "./view-options.ts";
import type { WrapperState } from "./wrapper-state.ts";

/** What the slots are built with. */
export type PartsTools = {
  readonly el: Builder;
  readonly doc: Document;
  readonly model: BarContext["model"];
  readonly announce: (text: string) => void;
};

/** The state, the view's options, and the session's language. */
export type PartsInput = {
  readonly state: WrapperState;
  readonly options: ViewOptions;
  readonly localized: Localized;
};

/**
 * Whether the balance shows as updating (W-34): a result from a start's answer
 * (W-86), released or shown, a result held while the game reveals it (W-101),
 * or a round that ended for the page with no result no read shows over (RFC-011
 * decision 21).
 */
const balanceUpdating = (
  state: WrapperState,
  options: ViewOptions,
): boolean => {
  const released = options.overlap?.result;
  const check = released?.check ?? state.check;
  // A held result's balance would tell it before the game does (W-101).
  return (
    check?.early === true ||
    balanceHeld(state, options) ||
    (released === undefined && endedUnread(state.snapshot, state.check))
  );
};

/**
 * Whether the balance beats (W-34): only while a round is in play, as the money
 * moves with it. The round the page shows has begun and has neither ended nor
 * shown its result (W-86, W-100), or a run of autoplay goes on. Never at idle,
 * and never beside a result or a round that ended with no read, even while the
 * shell still holds that round for its read or a start call is still open: the
 * balance there is `balanceUpdating`, told to assistive technology, and still.
 * Beside a released result of an earlier round it beats while a later round of
 * the page plays; beside the result of the round it shows, it does not
 * (W-100).
 */
const balanceBeating = (state: WrapperState, options: ViewOptions): boolean => {
  const { snapshot, check } = state;
  // A result released for the very round the page shows ends it, though the
  // page's check has not caught up yet (a commitment that came late, W-86).
  const ownResult =
    snapshot !== undefined &&
    options.overlap?.result?.roundId === snapshot.roundId;
  const shownInPlay =
    snapshot !== undefined &&
    snapshot.status !== "idle" &&
    !roundIsOver(snapshot) &&
    !ownResult &&
    check?.early !== true &&
    check?.endedAtReceipt !== true;
  return shownInPlay || options.autoplay?.run !== undefined;
};

/**
 * Whether the bar holds a result whose balance it would tell (W-101): the
 * balance then shows no figure, only that it is updating.
 */
export const balanceHeld = (
  state: WrapperState,
  options: ViewOptions,
): boolean =>
  resultHeld(state, options.overlap?.result?.snapshot ?? state.snapshot);

/**
 * What the balance line shows (W-34, W-101): "updating" while the bar holds a
 * result, else the latest read's balance, only the fields the line shows (never
 * `normalized`); none before any read.
 */
export const balanceFigure = (
  state: WrapperState,
  options: ViewOptions,
  m: Messages,
  snapshot: SnapshotInput | undefined,
): Pick<ShownAmount, "formatted" | "unit"> | string | undefined => {
  if (balanceHeld(state, options)) return m["label.balanceUpdating"];
  const balance = snapshot?.bet.balance;
  return balance && { formatted: balance.formatted, unit: balance.unit };
};

/** How the balance line shows in a state (W-34): beating, updating, or plain. */
export const balanceLook = (
  state: WrapperState,
  options: ViewOptions,
): BalanceLook => {
  if (balanceBeating(state, options)) return "beating";
  return balanceUpdating(state, options) ? "updating" : "plain";
};

/**
 * The slots of `input`'s state. `detail`, when given, replaces the note line's
 * own (the slow notice, a pending move's waiting detail, the limit that stopped
 * a run of autoplay).
 */
export const barParts = (
  { el, doc, model, announce }: PartsTools,
  { state, options: given, localized }: PartsInput,
  showsRound: boolean,
  detail: string | undefined,
): RoundParts => {
  const m = localized.messages;
  // The vertical controller's bet has the game's counts of rounds (W-104):
  // only while its column shows (render.ts sets `vertical`).
  const { multiBet: multi } = state;
  const options =
    given.vertical === true && multi !== undefined
      ? { ...given, multi }
      : given;
  const { earlierRound } = state;
  // A released result of an overlapping book round holds the status slot for
  // its least time (W-100); the bar shows the last round's state again after.
  const released = options.overlap?.result;
  const snapshot = released?.snapshot ?? state.snapshot;
  const check = released === undefined ? state.check : released.check;
  // An earlier page's round, at `idle` until a round of this page shows (W-40a).
  const earlier =
    showsRound && snapshot?.status === "idle" ? earlierRound : undefined;
  // A round that ended for the page with no result (RFC-011 sections D, F,
  // decision 21): released, or, with no result released, the round shown.
  const unread =
    released === undefined
      ? endedUnread(snapshot, check)
      : released.endedAtReceipt === true;
  const shown =
    showsRound && snapshot !== undefined && unread
      ? endedAtReceiptView(el, doc, localized, snapshot, options.intents, {
          model,
          options,
        })
      : showsRound && snapshot !== undefined
        ? roundView(
            el,
            doc,
            localized,
            snapshot,
            options.intents,
            // A result the game is still revealing is held (W-101).
            { model, options, revealing: resultHeld(state, snapshot) },
            check,
            detail ??
              (released?.givenUp === true ? m["detail.givenUp"] : undefined) ??
              (released?.refusedLate === true
                ? m["round.refusedLate"]
                : undefined) ??
              (earlier === undefined
                ? undefined
                : earlierRoundDetail(m, earlier)),
          )
        : blockingView(el, m, state, options, announce);
  // A book round's return to player, small and quiet in the round line at
  // `idle` and after a result (W-56): `config.rtp.decimal` by string operations.
  const decimal =
    showsRound && snapshot?.presentation === "playback"
      ? snapshot.config.rtp?.decimal
      : undefined;
  const rtp = decimal === undefined ? undefined : rtpPercent(decimal);
  // A compact round line shows the short words (W-40a); the full ones stay
  // its text, for assistive technology.
  const rtpLine =
    rtp === undefined
      ? []
      : [
          el("span", { class: "se-rtp" }, [
            el("span", { class: "se-rtp__text" }, [
              `${m["label.rtp"]} ${rtp}%`,
            ]),
            el("span", { class: "se-rtp__short", "aria-hidden": "true" }, [
              `${m["label.rtpShort"]} ${rtp}%`,
            ]),
          ]),
        ];
  // The ended round's id, its copy control, and the verify link (W-39, W-40) are
  // the round receipt's (bar-chrome.ts); a state on the cover gives its own
  // round line.
  return {
    ...shown,
    round: [
      ...(earlier === undefined
        ? shown.round
        : earlierRoundLine(el, m, earlier, options, announce)),
      ...rtpLine,
    ],
    note:
      !showsRound && detail !== undefined && shown.status.length > 0
        ? [...shown.note, detail]
        : shown.note,
  };
};
