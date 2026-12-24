// A press of several rounds as the bar shows it (W-104, press-total.ts).

import type { ShownAmount } from "./round-input.ts";

/**
 * What the rounds of one press of several rounds paid and staked in all: the
 * result shows the sum, worded against the stakes.
 */
export type PressTotal = {
  readonly payout: ShownAmount;
  readonly stake: { readonly value: string; readonly unit: string };
};

/** The latest press of several rounds: its rounds' ids and its total so far. */
export type PressView = {
  readonly roundIds: readonly string[];
  readonly total: PressTotal;
};
