// A released round that ended at its receipt with no result (W-100, RFC-011
// section D), in the bar's slots (W-57): no read shows it over and the page has
// no result for it, so the status line says "Round over" with no amount and the
// note line sends the player to the verify link (the round receipt's,
// fairness.ts). The next bet is offered beside it, as beside any result. Never
// an amount, a verdict, or a status the round's Snapshot does not hold.

import {
  type BarParts,
  type Builder,
  heading,
  STATUS_HEADING_ID,
} from "./dom.ts";
import type { Localized } from "./messages.ts";
import { type BarContext, nextBet } from "./round-controls.ts";
import type { SnapshotInput } from "./round-input.ts";
import { ICON_LABEL } from "./round-view.ts";
import type { Intents } from "./view-options.ts";

export const endedAtReceiptView = (
  el: Builder,
  doc: Document,
  localized: Localized,
  snapshot: SnapshotInput,
  intents: Intents,
  bar: BarContext,
): BarParts => {
  const m = localized.messages;
  const title = heading(
    el,
    doc,
    "h1",
    STATUS_HEADING_ID,
    m["status.endedAtReceipt"],
    "info",
    m[ICON_LABEL.info],
  );
  const next = nextBet(el, doc, m, snapshot, intents, bar, "action.playAgain");
  return {
    status: [title],
    note: [m["detail.endedAtReceipt"]],
    bet: next.bet,
    controls: next.controls,
    round: [],
  };
};
