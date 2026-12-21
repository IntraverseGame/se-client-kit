// What the round shows of its amounts and display values (W-31, W-34): the
// payout a result shows, the result's words from that payout against the
// round's stake or, on a free bet, from its credit alone (#278),
// the cash-out value the cash-out control shows, and the
// multiplier's display form. Money is the Snapshot's `formatted`, shown as its
// figure without its currency sign or code, then the amount's currency code,
// smaller and muted ("10.00 EUR"): the code
// is the `unit` up to its first "-" (a token's network is not shown, so
// "USDT-TRON" is "USDT"). A `formatted` with anything else beside its figure
// shows whole, as served. A decision compares `value` as a `bigint`; nothing is
// ever computed from a multiplier.

import { unitsOf } from "./bet-options.ts";
import type { Builder } from "./dom.ts";
import type { IconName } from "./icons.ts";
import type { MessageKey } from "./messages.ts";
import type { RoundCheck, ShownAmount, SnapshotInput } from "./round-input.ts";

/**
 * A win, the bet returned, part of the bet returned, a loss, or a `won` round
 * whose stake is unknown, worded by its payout alone (`settled`).
 */
export type Result =
  | "won"
  | "bet-returned"
  | "part-returned"
  | "lost"
  | "settled";

/**
 * The result of a `won` or `lost` round (W-31). Paid from the balance: its
 * `payout` against `stake`, the bet the shell sent in its start. A loss at 0,
 * whatever the stake (a zero bet included); otherwise a win only when the
 * payout is above the stake, the bet returned when it equals it, and part of
 * the bet returned below it. A free bet (`freeBet`: the start carried a
 * `grantId`): its `payout` is the credit, the winnings only, so it is never
 * compared with a stake, a win above 0, whatever the `status`. When either
 * amount is unknown (a round the shell does not hold, an absent `payout`, a
 * value that is not base units) or their units differ, the round is `settled`
 * whatever its `status`: a payout below the stake cannot be told from a win or
 * a loss, so no verdict is given. A known payout of 0 is still a loss.
 * `undefined` on any other status.
 */
export const resultOf = (
  snapshot: Pick<SnapshotInput, "status" | "payout">,
  stake?: RoundCheck["bet"],
  freeBet = false,
): Result | undefined => {
  const { payout, status } = snapshot;
  if (status !== "won" && status !== "lost") return undefined;
  const paid = payout === undefined ? undefined : unitsOf(payout);
  if (paid === 0n) return "lost";
  if (freeBet && paid !== undefined) return "won";
  const staked = stake === undefined ? undefined : unitsOf(stake);
  if (
    paid === undefined ||
    staked === undefined ||
    payout?.unit !== stake?.unit
  ) {
    return "settled";
  }
  if (paid > staked) return "won";
  return paid === staked ? "bet-returned" : "part-returned";
};

/** A result's status heading and icon (W-47, W-57's result row). */
export type ResultWords = {
  readonly heading: MessageKey;
  readonly icon: IconName;
};

// The bet returned is neither a win nor a loss; part of it returned is a loss,
// said in its own words; a round settled without its stake says neither.
const RESULT_WORDS: Readonly<Record<Result, ResultWords>> = {
  won: { heading: "status.won", icon: "win" },
  "bet-returned": { heading: "status.betReturned", icon: "info" },
  "part-returned": { heading: "status.partReturned", icon: "loss" },
  lost: { heading: "status.lost", icon: "loss" },
  settled: { heading: "status.settled", icon: "info" },
};

/** The heading and icon of a `won` or `lost` round's result (`resultOf`). */
export const resultWords = (
  snapshot: Pick<SnapshotInput, "status" | "payout">,
  stake?: RoundCheck["bet"],
  freeBet = false,
): ResultWords | undefined => {
  const result = resultOf(snapshot, stake, freeBet);
  return result === undefined ? undefined : RESULT_WORDS[result];
};

/**
 * The payout a result shows (W-31): the Snapshot's own amount, including zero.
 * A missing or malformed payout is unknown, not zero.
 */
export const shownPayout = (
  snapshot: Pick<SnapshotInput, "payout" | "status">,
): ShownAmount | undefined => {
  const { payout, status } = snapshot;
  if (payout === undefined) return undefined;
  if (status !== "won" && status !== "lost") return undefined;
  return unitsOf(payout) === undefined ? undefined : payout;
};

/**
 * The cash-out value the cash-out control shows (W-31): an `active` round's
 * `cashOutValue`, the server's quote of what a cash-out credits now. None on
 * any other status, none when the Snapshot carries none, and none when `value`
 * is not a base-units string (the validator rules that out; the guard keeps a
 * bad value from throwing, as `shownPayout` does). Never computed (W-34).
 */
export const shownCashOutValue = (
  snapshot: SnapshotInput,
): ShownAmount | undefined => {
  const { cashOutValue, status } = snapshot;
  if (status !== "active" || cashOutValue === undefined) return undefined;
  return unitsOf(cashOutValue) === undefined ? undefined : cashOutValue;
};

export const formatMultiplier = (
  language: string,
  multiplier: number,
): string =>
  `×${new Intl.NumberFormat(language, { maximumFractionDigits: 4 }).format(multiplier)}`;

/** An amount as it shows: the figure, and the currency code after it. */
export type AmountParts = {
  readonly figure: string;
  readonly code: string;
};

// A figure is digits with their group marks and point between them, and an
// exponent after them ("1,000.00", "1 000,00", "1.1579e59"), with what stands
// before it and after it.
const FIGURE = /^(\D*)(\d(?:[\d.,'’\s]*\d)?(?:e[+-]?\d+)?)(.*)$/isu;
// What stands before a figure: a sign before or after the currency's mark.
const SIGNED = /^([+\-−]?)\s*(.*?)\s*([+\-−]?)$/su;
// What stands after it: the currency's mark, then a sign.
const SIGN_LAST = /^\s*(.*?)\s*([+\-−]?)$/su;

const SYMBOLS = new Map<string, readonly string[]>();

// The symbols `Intl` writes for `code`, wide and narrow ("€" for EUR, "$" for
// USD); none for a code that is not ISO 4217 ("USDT"), which `Intl` refuses.
const symbolsOf = (code: string): readonly string[] => {
  const known = SYMBOLS.get(code);
  if (known !== undefined) return known;
  let found: readonly string[] = [];
  try {
    found = (["symbol", "narrowSymbol"] as const).map(
      currencyDisplay =>
        new Intl.NumberFormat("en", {
          style: "currency",
          currency: code,
          currencyDisplay,
        })
          .formatToParts(0)
          .find(part => part.type === "currency")?.value ?? "",
    );
  } catch {
    // Not an ISO 4217 code: only the code or the unit names it.
  }
  SYMBOLS.set(code, found);
  return found;
};

// Whether `mark`, the text beside a figure, is the amount's currency and
// nothing else: nothing, a symbol `Intl` writes for its code, or the unit,
// whole or as its code. A magnitude ("K", "Mio."), a bracket, or another
// currency's code or symbol ("$" for EUR) is not.
const namesCurrency = (mark: string, unit: string, code: string): boolean => {
  const text = mark.trim();
  const upper = text.toUpperCase();
  return (
    text === "" ||
    symbolsOf(code).includes(text) ||
    upper === code ||
    upper === unit.toUpperCase()
  );
};

/** An amount, or a text that stands in its place ("–"), shown as it is. */
type Shown = Pick<ShownAmount, "formatted" | "unit"> | string;

/**
 * The figure and the currency code of `amount`. A text shows whole, with no
 * code after it, and so does a `formatted` with no digit or with anything
 * beside its figure that is not the amount's currency (W-34): the figure is
 * never cut out of text the Wrapper cannot read ("1.5K EUR", "(1.00)").
 */
export const amountParts = (amount: Shown): AmountParts => {
  if (typeof amount === "string") return { figure: amount, code: "" };
  const whole = { figure: amount.formatted, code: "" };
  const match = FIGURE.exec(amount.formatted);
  if (match === null) return whole;
  const [, before = "", digits = "", after = ""] = match;
  const [, lead = "", mark = "", trail = ""] = SIGNED.exec(before.trim()) ?? [];
  const [, suffix = "", last = ""] = SIGN_LAST.exec(after) ?? [];
  const code = (amount.unit.split("-")[0] ?? "").toUpperCase();
  const plain = [mark, suffix].every(text =>
    namesCurrency(text, amount.unit, code),
  );
  // One sign at most, wherever the served form puts it.
  const signs = [lead, trail, last].filter(sign => sign !== "");
  if (!plain || signs.length > 1) return whole;
  return { figure: `${signs.join("")}${digits}`, code };
};

/** The amount as one line of text ("10.00 EUR"), for a name or a sentence. */
export const amountText = (amount: Shown, lead = ""): string => {
  const { figure, code } = amountParts(amount);
  return code === "" ? `${lead}${figure}` : `${lead}${figure} ${code}`;
};

/**
 * The amount's nodes: its figure, then its currency code in a smaller, muted
 * span (`.se-currency`, styles.css). `lead` goes before the figure ("+").
 */
export const amountNodes = (
  el: Builder,
  amount: Shown,
  lead = "",
): (Node | string)[] => {
  const { figure, code } = amountParts(amount);
  return code === ""
    ? [`${lead}${figure}`]
    : [`${lead}${figure}`, " ", el("span", { class: "se-currency" }, [code])];
};
