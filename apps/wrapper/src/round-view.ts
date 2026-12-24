// The round as its status gives it (W-31 to W-34), in the control bar's slots
// (W-57, RFC-005): the status line (with the multiplier, which never
// truncates), the bet stepper and the start control when `idle` and beside the
// result of a round that is over, the cash-out control in the start control's
// place when the shell offers it, with the Snapshot's `cashOutValue` as
// `formatted` beside it when the Snapshot carries one, else the multiplier
// (round-amounts.ts says which), the pick prompt while the first pick is owed,
// and the result's payout in the status line. The round id and verify link are
// the round receipt's (W-59, fairness-view.ts). The balance is the bar's own
// slot. An `active` round is shown as ready only once the shell's
// checks passed (W-84); until then it reads as being prepared, under the
// stage's scrim. A move or cash-out not
// confirmed (W-16) shows its own state in place of the `active` round. Money
// is the Snapshot's `formatted`; a choice compares `value` as a `bigint`
// (bet-options.ts). A result shows the Snapshot's formatted payout, including
// zero, or a neutral fallback when absent. Its icon and accessible outcome
// follow the net result (round-amounts.ts). A book round
// (`playback`, W-54) shows its mode's return to player in the round line, from
// `config.rtp.decimal` by string operations (W-56); never an amount from the
// draw's `payoutMultiplier`, the bet, or the RTP.

import {
  type BarParts,
  type Builder,
  type Child,
  field,
  heading,
  STATUS_HEADING_ID,
} from "./dom.ts";
import type { IconName } from "./icons.ts";
import type { Localized, MessageKey } from "./messages.ts";
import { formatMultiplier, resultOf, resultWords } from "./round-amounts.ts";
import {
  type BarContext,
  cashOutButton,
  lockedBet,
  nextBet,
  owesPick,
} from "./round-controls.ts";
import {
  refundClaimed,
  type RoundCheck,
  roundIsOver,
  type SnapshotInput,
} from "./round-input.ts";
import { pickPrompt } from "./start-control.ts";
import { unconfirmedView } from "./unconfirmed-view.ts";
import type { Intents } from "./view-options.ts";
import { resultPayout, type ShownWin } from "./win-line.ts";

export type { BarContext };

/** The round's slots, with its result's payout for the pills' win line. */
export type RoundParts = BarParts & { readonly win?: ShownWin };

const STATUS_ICON: Partial<Record<SnapshotInput["status"], IconName>> = {
  canceled: "info",
  starting: "progress",
  resolving: "progress",
};

export const ICON_LABEL: Readonly<Record<IconName, MessageKey>> = {
  win: "icon.win",
  loss: "icon.loss",
  error: "icon.error",
  info: "icon.info",
  progress: "icon.progress",
};

/**
 * A player-seed round's own line (W-86): a late start's cancelled round, and,
 * while a config start has no receipt, that a reload abandons the round.
 */
const seededDetail = (
  m: Localized["messages"],
  status: SnapshotInput["status"],
  check: RoundCheck | undefined,
): string | undefined => {
  const seeded = check?.seeded;
  // Only a signed late receipt, or a read that shows the round cancelled,
  // claims the refund (RFC-011 decision 21).
  if (refundClaimed(status, seeded)) return m["round.refusedLate"];
  return seeded?.kind === "config" &&
    (seeded.stage === "awaiting-commitment" || seeded.stage === "starting")
    ? m["detail.reloadAbandons"]
    : undefined;
};

/** The pieces of a round's own state, before the next bet joins them. */
type Own = {
  readonly multiplier: Child[];
  readonly controls: Child[];
  readonly detail: string | undefined;
};

const ownOf = (
  el: Builder,
  doc: Document,
  localized: Localized,
  snapshot: SnapshotInput,
  intents: Intents,
  check: RoundCheck | undefined,
  verifying: boolean,
): Own => {
  const m = localized.messages;
  const own: Own = {
    multiplier: [],
    controls: [],
    detail: undefined,
  };
  switch (verifying ? "verifying" : snapshot.status) {
    case "active": {
      if (snapshot.currentMultiplier !== undefined) {
        own.multiplier.push(
          field(
            el,
            m["label.multiplier"],
            formatMultiplier(localized.language, snapshot.currentMultiplier),
          ),
        );
      }
      const { cashOut } = intents;
      if (check?.cashOutOffered === true && cashOut !== undefined) {
        own.controls.push(cashOutButton(el, localized, snapshot, cashOut));
        return own;
      }
      // The first pick is owed: its words hold the control's place (RFC-005
      // section 5).
      return owesPick(snapshot, check)
        ? { ...own, controls: [pickPrompt(el, doc, m)] }
        : own;
    }
    case "canceled": {
      return { ...own, detail: m["detail.canceled"] };
    }
    default: {
      return own;
    }
  }
};

/**
 * The round as its status gives it (W-31 to W-34), in the bar's slots (W-57).
 * `detail`, when given, replaces the note line's own: the slow notice (W-35), a
 * pending move's waiting detail (W-16), the limit that stopped a run of
 * autoplay (W-61), or an earlier page's round (W-40a).
 */
export const roundView = (
  el: Builder,
  doc: Document,
  localized: Localized,
  snapshot: SnapshotInput,
  intents: Intents,
  bar: BarContext,
  check?: RoundCheck,
  detail?: string,
): RoundParts => {
  const m = localized.messages;
  // A result the game is still revealing is held (W-101, ADR-019): no result
  // and no payout until the reveal ends. The next bet keeps its place, busy
  // (RFC-005), and a run's stop segment still stops the run (W-61); with
  // overlapping book rounds it stays open, as it is while a round plays
  // (W-100).
  if (bar.revealing === true && roundIsOver(snapshot)) {
    const overlapping =
      bar.options.overlap !== undefined && snapshot.presentation === "playback";
    const next = nextBet(
      el,
      doc,
      m,
      snapshot,
      intents,
      overlapping
        ? bar
        : { ...bar, options: { ...bar.options, calling: true } },
    );
    // Both custom controllers already show the reveal indicator.
    const revealNote =
      detail ??
      (bar.options.vertical === true || bar.options.split === true
        ? undefined
        : m["detail.revealing"]);
    return {
      status: [
        heading(
          el,
          doc,
          "h1",
          STATUS_HEADING_ID,
          m["status.revealing"],
          "progress",
          m[ICON_LABEL.progress],
        ),
      ],
      note: [revealNote].filter(line => line !== undefined),
      ...next,
      round: [],
    };
  }
  // An `active` round the shell has not passed is not shown as ready (W-84):
  // it reads as being prepared, under the stage's scrim (W-57).
  const verifying =
    snapshot.status === "active" && check?.verdict === "checking";
  // The move or cash-out whose one resend was lost too (W-16).
  if (
    !verifying &&
    snapshot.status === "active" &&
    check?.unconfirmed !== undefined
  ) {
    return unconfirmedView(
      el,
      doc,
      m,
      check.unconfirmed,
      snapshot.roundId,
      intents,
    );
  }
  const shownStatus = verifying ? "starting" : snapshot.status;
  // A round of a press of several rounds shows what the press paid in all so
  // far, worded against what it staked (W-104, press-total.ts): the released
  // result's own total while it shows, then the latest press's.
  const overlap = bar.options.overlap;
  const total =
    overlap?.result === undefined
      ? snapshot.roundId !== undefined &&
        overlap?.press?.roundIds.includes(snapshot.roundId) === true
        ? overlap.press.total
        : undefined
      : overlap.result.roundId === snapshot.roundId
        ? overlap.result.total
        : undefined;
  const paid =
    total === undefined ? snapshot : { ...snapshot, payout: total.payout };
  const stake = total?.stake ?? check?.bet;
  const free = check?.grantId !== undefined;
  const result = resultOf(paid, stake, free);
  const words = resultWords(paid, stake, free);
  const iconName = words?.icon ?? STATUS_ICON[shownStatus];
  const title = heading(
    el,
    doc,
    "h1",
    STATUS_HEADING_ID,
    m[words?.heading ?? `status.${shownStatus}`],
    iconName,
    iconName === undefined ? "" : m[ICON_LABEL[iconName]],
  );
  // At `idle` the start control says it: the heading is for assistive
  // technology only, unless it holds the focus (W-57).
  if (shownStatus === "idle") title.classList.add("se-heading--quiet");
  const { amount: resultAmount, win } = resultPayout(
    { el, m, title },
    paid,
    result,
    bar.options,
  );
  const own = ownOf(el, doc, localized, snapshot, intents, check, verifying);
  // A round that is over offers the next bet beside its result, from its own
  // Snapshot's `bet` (W-31, W-40): the read keeps showing the ended round until
  // the next start. A round in play keeps the next bet's place, locked (W-57).
  // With overlapping book rounds the next bet is open while a round plays
  // (W-100): it waits only while every place of the depth is taken.
  const over = snapshot.status === "idle" || roundIsOver(snapshot);
  const overlaps =
    bar.options.overlap !== undefined && snapshot.presentation === "playback";
  const next =
    over || overlaps
      ? nextBet(
          el,
          doc,
          m,
          snapshot,
          intents,
          bar,
          over ? undefined : "action.placeBet",
        )
      : lockedBet(el, doc, m, snapshot, check?.bet, bar);
  // The detail and the `expired` line are the note line's, above the bar, in
  // full (W-57): a result is one row, its round id on the receipt (W-59).
  const note = [
    detail ?? seededDetail(m, snapshot.status, check) ?? own.detail,
    snapshot.closeReason === "expired" ? m["detail.expired"] : undefined,
  ].filter(line => line !== undefined);
  return {
    status: [title, resultAmount, ...own.multiplier],
    note,
    // The cash-out control or pick prompt replaces the start and its autoplay.
    ...(own.controls.length > 0
      ? { bet: next.bet, controls: own.controls }
      : next),
    round: [],
    ...(win === undefined ? {} : { win }),
  };
};
