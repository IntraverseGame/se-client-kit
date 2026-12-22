// What the rounds of one press of several rounds paid in all (W-104): each
// released result of a round whose start carried the press's label
// (`RoundState.batch`) shows the sum of the payouts of that press's rounds
// shown so far, its own included, against the sum of their stakes, so the
// result reads as the press's, not the last round's. Sums are `bigint` base
// units, written as the payouts' own figures write them (stake-total.ts);
// nothing is rounded, stored, logged, or sent.

import type { RoundState } from "@intraverse/se-client-shell";

import { shownPayout } from "./round-amounts.ts";
import type { ShownAmount } from "./round-input.ts";
import { sumParts } from "./stake-total.ts";
import type { OverlapResult } from "./view-options.ts";

/** The presses whose sums are kept: the session's depth at most is enough. */
const KEPT = 8;

type Press = {
  readonly payouts: ShownAmount[];
  stake: bigint;
  /** False once one of its rounds ended with a payout not known here. */
  known: boolean;
};

/**
 * `add` gives back a released result with its press's `total`, when its round
 * belongs to a press of several rounds and every one of that press's rounds so
 * far has a payout to add; any other result as it is. A canceled round returns
 * its stake and adds neither; a round whose payout is not known (none shown,
 * ended at its receipt) leaves the press's total unknown from then on.
 */
export const createPressTotals = (): {
  readonly add: (shown: OverlapResult, round: RoundState) => OverlapResult;
} => {
  const presses = new Map<string, Press>();
  return {
    add: (shown, round) => {
      const { batch } = round;
      if (batch === undefined) return shown;
      const press = presses.get(batch) ?? {
        payouts: [],
        stake: 0n,
        known: true,
      };
      presses.delete(batch);
      presses.set(batch, press);
      const [oldest] = presses.keys();
      if (presses.size > KEPT && oldest !== undefined) presses.delete(oldest);
      if (
        shown.snapshot.status === "canceled" &&
        shown.endedAtReceipt !== true
      ) {
        return shown;
      }
      const payout = shownPayout(shown.snapshot);
      if (
        payout === undefined ||
        payout.unit !== round.bet.unit ||
        !/^\d+$/u.test(round.bet.value)
      ) {
        press.known = false;
      }
      if (!press.known || payout === undefined) return shown;
      press.payouts.push(payout);
      press.stake += BigInt(round.bet.value);
      const sum = sumParts(press.payouts);
      if (sum === undefined) return shown;
      const total = press.payouts.reduce(
        (all, each) => all + BigInt(each.value),
        0n,
      );
      return {
        ...shown,
        total: {
          payout: {
            value: total.toString(),
            decimals: payout.decimals,
            unit: payout.unit,
            formatted: sum.figure,
          },
          stake: { value: press.stake.toString(), unit: round.bet.unit },
        },
      };
    },
  };
};
