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

import { unitsOf } from "./bet-options.ts";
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
import {
  formatMultiplier,
  resultOf,
  resultWords,
  shownPayout,
} from "./round-amounts.ts";
import {
  type BarContext,
  cashOutButton,
  nextBet,
  owesPick,
} from "./round-controls.ts";
import {
  type RoundCheck,
  roundIsOver,
  type SnapshotInput,
} from "./round-input.ts";
import { pickPrompt } from "./start-control.ts";
import { unconfirmedView } from "./unconfirmed-view.ts";
import type { Intents } from "./view-options.ts";

export type { BarContext };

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

/** The status line: the state's heading and at most one line of detail. */
export const statusLine = (
  el: Builder,
  title: HTMLElement,
  detail: string | undefined,
): Child[] => [
  title,
  detail !== undefined && el("p", { class: "se-detail" }, [detail]),
];

/**
 * A player-seed round's own line (W-86): a late start's cancelled round, and,
 * while a config start has no receipt, that a reload abandons the round.
 */
const seededDetail = (
  m: Localized["messages"],
  check: RoundCheck | undefined,
): string | undefined => {
  const seeded = check?.seeded;
  if (seeded?.stage === "refused" && seeded.refusal === "late") {
    return m["round.refusedLate"];
  }
  return seeded?.kind === "config" &&
    (seeded.stage === "awaiting-commitment" || seeded.stage === "starting")
    ? m["detail.reloadAbandons"]
    : undefined;
};

/** The pieces of a round's own state, before the next bet joins them. */
type Own = {
  readonly multiplier: Child[];
  readonly controls: Child[];
  readonly round: Child[];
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
    round: [],
    detail: undefined,
  };
  switch (verifying ? "verifying" : snapshot.status) {
    case "starting":
    case "resolving": {
      return {
        ...own,
        detail:
          m[`detail.${snapshot.status as "starting" | "resolving"}` as const],
      };
    }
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
      // The first pick is owed: its words hold the control's place, and the
      // status line says them too (RFC-005 section 5).
      return owesPick(snapshot, check)
        ? {
            ...own,
            controls: [pickPrompt(el, doc, m)],
            detail: m["start.pickDetail"],
          }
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
 * `detail`, when given, replaces the status line's detail: the slow notice
 * (W-35) or the waiting detail of a pending move (W-16).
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
): BarParts => {
  const m = localized.messages;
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
  const result = resultOf(snapshot, check?.bet, check?.grantId !== undefined);
  const words = resultWords(snapshot, check?.bet, check?.grantId !== undefined);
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
  // A result is one coloured amount (W-31, W-47): "+€1.20" green above the
  // stake, "+€0.70" yellow below it, "€0.00" red on a loss. Its heading stays
  // for assistive technology only; the icon keeps colour from carrying it alone.
  let resultAmount: HTMLElement | undefined;
  if (result !== undefined) {
    const payout = shownPayout(snapshot);
    title.classList.add("se-result-heading");
    title.dataset["result"] = result;
    if (payout === undefined) {
      resultAmount = el("span", { "aria-hidden": "true" }, [
        m["status.settled"],
      ]);
    } else {
      title.setAttribute("aria-describedby", "se-result-payout");
      const plus = (unitsOf(payout) ?? 0n) > 0n ? "+" : "";
      resultAmount = el(
        "p",
        { class: "se-amount", "data-result": result, id: "se-result-payout" },
        [
          el("span", { class: "se-visually-hidden" }, [
            `${m["label.payout"]} `,
          ]),
          `${plus}${payout.formatted}`,
        ],
      );
    }
  }
  const own = ownOf(el, doc, localized, snapshot, intents, check, verifying);
  const round = [...own.round];
  if (snapshot.closeReason === "expired") {
    round.push(
      el("p", { class: "se-detail se-detail--close" }, [m["detail.expired"]]),
    );
  }
  // A round that is over offers the next bet beside its result, from its own
  // Snapshot's `bet` (W-31, W-40): the read keeps showing the ended round until
  // the next start.
  const next =
    snapshot.status === "idle" || roundIsOver(snapshot)
      ? nextBet(el, doc, m, snapshot, intents, bar)
      : undefined;
  const shownDetail = detail ?? seededDetail(m, check) ?? own.detail;
  // The return to player and the `expired` line stay in the status line
  // (RFC-005): a result is one row, its round id on the receipt (W-59).
  return {
    status: [
      title,
      resultAmount,
      ...own.multiplier,
      shownDetail !== undefined &&
        el("p", { class: "se-detail" }, [shownDetail]),
      ...round,
      ...(next?.round ?? []),
    ],
    bet: next?.bet ?? [],
    controls: [...own.controls, ...(next?.controls ?? [])],
    round: [],
  };
};
