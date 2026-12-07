// The earlier page's round as the redeem answer named it (W-40a).

import type { RoundStatus, ShownAmount } from "./round-input.ts";

/**
 * The player's latest round of the game from an earlier page, as the redeem
 * answer named it (W-40a): kept in memory until the player's own round shows,
 * never stored. Its status is the backend's as of the launch.
 */
export type EarlierRound = {
  readonly roundId: string;
  readonly status: Exclude<RoundStatus, "idle">;
  readonly closeReason?: "expired";
  /** On `won` and `lost` only. */
  readonly payout?: ShownAmount;
};
