// A result's payout in the bar (W-31, W-47, W-57): in the default bar's pills
// the win field under the balance in the ledger pill, as large as it, the last
// result's payout the bar showed, kept in memory only; in a controller the game
// named, the amount beside the result heading in the status line.

import { unitsOf } from "./bet-options.ts";
import type { Builder } from "./dom.ts";
import type { Messages } from "./messages.ts";
import { amountNodes, type Result, shownPayout } from "./round-amounts.ts";
import type { ShownAmount, SnapshotInput } from "./round-input.ts";

/** A result's payout, which the result heading's description names. */
const RESULT_PAYOUT_ID = "se-result-payout";

/**
 * A result's payout as the bar shows it: the Snapshot's `formatted` and unit,
 * "+" before a payout above zero, and the result its colour follows; no
 * `amount` for a result whose payout is unknown (W-31).
 */
export type ShownWin = {
  readonly amount?: Pick<ShownAmount, "formatted" | "unit">;
  readonly lead: "" | "+";
  readonly result: Result;
};

/**
 * A result is one coloured amount (W-31, W-47): "+1.20 EUR" green above the
 * stake, "+0.70 EUR" yellow below it, "0.00 EUR" red on a loss. Its heading,
 * `title`, stays for assistive technology only; the icon keeps colour from
 * carrying it alone. In a controller the game named the amount is the status
 * line's; in the default bar's pills it is the ledger's win field (`win`), and
 * the heading is quiet, even while it holds the focus, so the status pill shows
 * none (W-57).
 */
export const resultPayout = (
  { el, m, title }: { el: Builder; m: Messages; title: HTMLElement },
  snapshot: SnapshotInput,
  result: Result | undefined,
  controller: { readonly vertical?: boolean; readonly split?: boolean },
): { readonly amount?: HTMLElement; readonly win?: ShownWin } => {
  if (result === undefined) return {};
  const payout = shownPayout(snapshot);
  title.classList.add("se-result-heading");
  title.dataset["result"] = result;
  if (payout === undefined) {
    // No payout to show: the win field clears to "–", so the last round's
    // figure never reads as this one's.
    return {
      amount: el("span", { "aria-hidden": "true" }, [m["status.settled"]]),
      win: { lead: "", result },
    };
  }
  title.setAttribute("aria-describedby", RESULT_PAYOUT_ID);
  const lead = (unitsOf(payout) ?? 0n) > 0n ? "+" : "";
  // Only the fields the line shows: the bar's signatures read the win (T-6).
  const shown = { formatted: payout.formatted, unit: payout.unit };
  const win: ShownWin = { amount: shown, lead, result };
  if (controller.vertical !== true && controller.split !== true) {
    title.classList.add("se-heading--quiet");
    return { win };
  }
  const amount = el(
    "p",
    { class: "se-amount", "data-result": result, id: RESULT_PAYOUT_ID },
    [
      el("span", { class: "se-visually-hidden" }, [`${m["label.payout"]} `]),
      ...amountNodes(el, shown, lead),
    ],
  );
  return { amount, win };
};

/**
 * The pills' win field under the balance (W-57): `win`'s payout, in its
 * result's colour, or "–" before any result and for a result with no payout to
 * show. While it is the shown result's own (`current`), it is what the result
 * heading's description names.
 */
export const winField = (
  el: Builder,
  m: Messages,
  win: ShownWin | undefined,
  current: boolean,
): HTMLElement =>
  el(
    "p",
    {
      class: "se-field se-win",
      ...(win === undefined ? {} : { "data-result": win.result }),
      ...(current && win?.amount !== undefined ? { id: RESULT_PAYOUT_ID } : {}),
    },
    [
      el("span", { class: "se-field__label" }, [m["label.win"]]),
      " ",
      el(
        "span",
        { class: "se-field__value" },
        win?.amount === undefined
          ? ["–"]
          : amountNodes(el, win.amount, win.lead),
      ),
    ],
  );
