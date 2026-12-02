// What the round shows of its amounts and display values (W-31, W-34): the
// payout a result shows, the result's words from that payout against the
// round's stake (#246) or, on a free bet, from its credit alone (#278, #280),
// the cash-out value the cash-out control shows, and the
// multiplier's display form. Money is the Snapshot's `formatted`; a decision
// compares `value` as a `bigint`; nothing is ever computed from a multiplier.

import { unitsOf } from "./bet-options.ts";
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
 * `grantId`, #280): its `payout` is the credit, the winnings only, so it is
 * never compared with a stake, a win above 0, whatever the `status`. When
 * either amount is unknown (a round the shell does not hold, an absent
 * `payout`, a value that is not base units) or their units differ, a `lost`
 * round reads as a loss, and a `won` one as `settled`: without the stake a
 * payout below it (×0.5) cannot be told from a win, so no verdict is worded.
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
    return status === "won" ? "settled" : status;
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
 * The payout a result shows (W-31): a `won` or `lost` round's, only when it
 * credits something (`value` above 0, compared as a `bigint`, W-34), so a zero
 * payout never shows beside "You lost", whatever the status. None on any other
 * status, none when the Snapshot carries none, and none when `value` is not a
 * base-units string (the validator rules that out; the guard keeps a bad value
 * from throwing, as `bet-options.ts` does).
 */
export const shownPayout = (
  snapshot: Pick<SnapshotInput, "payout" | "status">,
): ShownAmount | undefined => {
  const { payout, status } = snapshot;
  if (payout === undefined) return undefined;
  if (status !== "won" && status !== "lost") return undefined;
  const units = unitsOf(payout);
  return units !== undefined && units > 0n ? payout : undefined;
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
