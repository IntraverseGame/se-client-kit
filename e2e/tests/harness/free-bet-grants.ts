// Free-bet grants for the e2e suite (W-74): grants of the fake Play API whose
// stake is the Coin Flip idle Snapshot's own default bet, so the Wrapper's
// bar shows a stake the vectors serve, and the start check a free-bet start
// must pass.

import type { BodyCheck, PlayGrant } from "./fake-play-wire.ts";
import { startCheck } from "./round-vector.ts";
import { validVector } from "./vectors.ts";

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The idle Snapshot's default bet, as an `Amount`. */
const defaultBet = (): PlayGrant["stake"] => {
  const { bet } = validVector("coinflip-idle", "Snapshot").input;
  if (!isRecord(bet) || !isRecord(bet["defaultBet"])) {
    throw new TypeError("coinflip-idle carries no defaultBet");
  }
  return bet["defaultBet"] as PlayGrant["stake"];
};

/** Stake of the grants below. */
export const STAKE: PlayGrant["stake"] = defaultBet();

/** A usable grant of the Coin Flip game, `uses` left of 3. */
export const grantOf = (suffix: string, uses: number): PlayGrant => ({
  grantId: `01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c${suffix}`,
  stake: STAKE,
  usesRemaining: uses,
  usesTotal: 3,
  expiresAt: "2030-01-01T00:00:00Z",
});

/**
 * `count` usable grants with ids and expiry times of their own, in the order a
 * server lists them: the soonest `expiresAt` first.
 */
export const manyGrants = (count: number): readonly PlayGrant[] =>
  Array.from({ length: count }, (_, index) => ({
    ...grantOf("00", 3),
    expiresAt: new Date(Date.UTC(2030, 0, 1 + index))
      .toISOString()
      .replace(".000Z", "Z"),
    grantId: `01927c5e-8b3a-7f21-9c4d-${(index + 1).toString(16).padStart(12, "0")}`,
  }));

/** The start is the round's and carries `grantId`, with the stake as its bet. */
export const freeStartCheck =
  (grant: PlayGrant): BodyCheck =>
  body => {
    const refusal = startCheck(body);
    if (refusal !== undefined) return refusal;
    if (!isRecord(body) || body["grantId"] !== grant.grantId) {
      return "the start does not carry the grant's id";
    }
    const bet = body["bet"];
    return isRecord(bet) &&
      bet["value"] === grant.stake.value &&
      bet["unit"] === grant.stake.unit
      ? undefined
      : "the start's bet is not the grant's stake";
  };
