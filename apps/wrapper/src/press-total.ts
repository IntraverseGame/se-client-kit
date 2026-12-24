// What the rounds of one press of several rounds paid in all (W-104): each
// released result of a round whose start carried the press's label
// (`RoundState.batch`) shows the sum of the payouts of that press's rounds
// shown so far, its own included, against the sum of their stakes, so the
// result reads as the press's, not the last round's. The latest press keeps
// its total once its results have shown (`last`), so the bar does not fall
// back to one round's payout when it shows a round of that press again. Sums
// are `bigint` base units, written as the payouts' own figures write them
// (stake-total.ts); nothing is rounded, stored, logged, or sent.

import type { RoundState } from "@intraverse/se-client-shell";

import type { PressTotal, PressView } from "./press-view.ts";
import { shownPayout } from "./round-amounts.ts";
import type { ShownAmount } from "./round-input.ts";
import { sumParts } from "./stake-total.ts";
import type { OverlapResult } from "./view-options.ts";

/** The presses whose sums are kept: the session's depth at most is enough. */
const KEPT = 8;

type Press = {
  readonly roundIds: string[];
  readonly payouts: ShownAmount[];
  stake: bigint;
  /** False once one of its rounds ended with a payout not known here. */
  known: boolean;
  /** The sum so far, while every payout is known and written exactly. */
  total?: PressTotal;
};

/**
 * `add` gives back a released result with its press's `total`, when its round
 * belongs to a press of several rounds and every one of that press's rounds so
 * far has a payout to add; any other result as it is. A canceled round returns
 * its stake and adds neither; a round whose payout is not known (none shown,
 * ended at its receipt) leaves the press's total unknown from then on. `last`
 * is the press of the latest result added and its total, while it has one; a
 * result of no press clears it.
 */
export const createPressTotals = (): {
  readonly add: (shown: OverlapResult, round: RoundState) => OverlapResult;
  readonly last: () => PressView | undefined;
} => {
  const presses = new Map<string, Press>();
  let latest: Press | undefined;
  const add = (shown: OverlapResult, round: RoundState): OverlapResult => {
    const { batch } = round;
    if (batch === undefined) {
      latest = undefined;
      return shown;
    }
    const press = presses.get(batch) ?? {
      roundIds: [],
      payouts: [],
      stake: 0n,
      known: true,
    };
    latest = press;
    press.roundIds.push(round.roundId);
    presses.delete(batch);
    presses.set(batch, press);
    const [oldest] = presses.keys();
    if (presses.size > KEPT && oldest !== undefined) presses.delete(oldest);
    if (shown.snapshot.status === "canceled" && shown.endedAtReceipt !== true) {
      return shown;
    }
    const payout = shownPayout(shown.snapshot);
    if (
      payout === undefined ||
      payout.unit !== round.bet.unit ||
      !/^\d+$/u.test(round.bet.value)
    ) {
      press.known = false;
      delete press.total;
    }
    if (!press.known || payout === undefined) return shown;
    press.payouts.push(payout);
    press.stake += BigInt(round.bet.value);
    const sum = sumParts(press.payouts);
    if (sum === undefined) {
      delete press.total;
      return shown;
    }
    const total = press.payouts.reduce(
      (all, each) => all + BigInt(each.value),
      0n,
    );
    press.total = {
      payout: {
        value: total.toString(),
        decimals: payout.decimals,
        unit: payout.unit,
        formatted: sum.figure,
      },
      stake: { value: press.stake.toString(), unit: round.bet.unit },
    };
    return { ...shown, total: press.total };
  };
  return {
    add,
    last: () =>
      latest?.total === undefined
        ? undefined
        : { roundIds: latest.roundIds, total: latest.total },
  };
};
