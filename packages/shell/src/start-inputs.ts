// The signed start's inputs that are plain values (W-76, W-77, W-78, W-79):
// the signed deadline in whole seconds, the stake checked in exact `bigint`
// arithmetic, the engine's fallback slot, and the client seed the player may
// set. Nothing here is secret; the seed store is memory only (RFC-008 question
// 2, decided 2026-12-02).

import type { Bytes32, RandomSource } from "@intraverse/se-client-signing";

const MAX_UINT64 = 2n ** 64n - 1n;
const MAX_UINT128 = 2n ** 128n - 1n;
const SEED_BYTES = 32;
const BYTES32 = /^0x[0-9a-fA-F]{64}$/u;
const FRACTION = /\.[0-9]+Z$/u;
// A mode's cost in base bets: a whole number or a reduced fraction, bounded.
const COST = /^([1-9][0-9]{0,99})(?:\/([1-9][0-9]{0,99}))?$/u;
const DECIMAL = /^(?:0|[1-9][0-9]{0,39})$/u;

/**
 * A book mode's cost in base bets (`"2"`, `"3/2"`), by the round's verified
 * `config.packageHash` and its mode (`config.model`), or `undefined` when the
 * host does not know it: then no start is signed (W-79).
 */
export type ModeCost = (game: {
  readonly packageHash: string;
  readonly mode: string;
}) => string | undefined;

/**
 * The cost when the host gives no lookup: 1, the base mode's. The Wrapper's
 * first version plays only the game's one mode, its base mode (W-50), whose
 * cost is one base bet; a priced mode needs a lookup.
 */
// shortcut: relies on W-50's one-mode scope; a priced (Stake) mode needs the backend to publish its cost first.
export const BASE_MODE_COST: ModeCost = () => "1";

/**
 * `expiresAt` (RFC 3339, UTC, as the schema allows it) as whole Unix seconds,
 * any fraction discarded: the signed deadline (W-76). `undefined` when it is
 * not a time or not a `uint64`.
 */
export const wholeSeconds = (expiresAt: string): bigint | undefined => {
  const ms = Date.parse(expiresAt.replace(FRACTION, "Z"));
  if (!Number.isSafeInteger(ms) || ms < 0) return undefined;
  return BigInt(ms / 1000);
};

/**
 * The stake a start of `bet` base units must reserve: `bet` times `cost`,
 * exactly (W-79). `undefined` for a malformed bet or cost, a product that is
 * not a whole number of base units, or one outside `uint128`.
 */
export const expectedStake = (
  bet: string,
  cost: string,
): bigint | undefined => {
  const parts = COST.exec(cost);
  if (!DECIMAL.test(bet) || parts?.[1] === undefined) return undefined;
  const product = BigInt(bet) * BigInt(parts[1]);
  const divisor = BigInt(parts[2] ?? "1");
  if (product % divisor !== 0n) return undefined;
  const stake = product / divisor;
  return stake <= MAX_UINT128 ? stake : undefined;
};

/** The engine's fallback slot (W-78), or `undefined` when it is not usable. */
export const fallbackSlot = (fallback: {
  readonly slot: string;
  readonly blockhash: string;
}): { readonly slot: bigint; readonly blockhash: Bytes32 } | undefined => {
  if (!DECIMAL.test(fallback.slot) || !BYTES32.test(fallback.blockhash)) {
    return undefined;
  }
  const slot = BigInt(fallback.slot);
  return slot <= MAX_UINT64
    ? { slot, blockhash: fallback.blockhash.toLowerCase() as Bytes32 }
    : undefined;
};

/** A client seed and where it came from (W-77). */
export type ClientSeed = {
  readonly seed: Bytes32;
  readonly source: "player" | "generated";
};

export type SeedStore = {
  /**
   * Sets the player's seed for the next signed start (`0x` and 64 hex digits),
   * or clears it with `undefined`. `false`, and nothing changed, for any other
   * value.
   */
  readonly set: (seed: string | undefined) => boolean;
  /** The seed the next start binds: the player's, or 32 fresh bytes. */
  readonly next: () => ClientSeed;
  /**
   * A signed start bound `seed`: the player's seed, if it is that one, is used
   * up.
   */
  readonly consume: (seed: ClientSeed) => void;
};

// The kit compiles without the DOM library: the platform `crypto`, typed here.
type GlobalWithCrypto = {
  readonly crypto: {
    readonly getRandomValues: (array: Uint8Array) => Uint8Array;
  };
};

const platformRandom: RandomSource = length =>
  (globalThis as unknown as GlobalWithCrypto).crypto.getRandomValues(
    new Uint8Array(length),
  );

/** The session's seed store; `random` is `crypto.getRandomValues` by default. */
export const createSeedStore = (
  random: RandomSource = platformRandom,
): SeedStore => {
  let player: Bytes32 | undefined;
  return Object.freeze({
    set: (seed: string | undefined): boolean => {
      if (seed === undefined) {
        player = undefined;
        return true;
      }
      if (typeof seed !== "string" || !BYTES32.test(seed)) return false;
      player = seed.toLowerCase() as Bytes32;
      return true;
    },
    next: (): ClientSeed => {
      if (player !== undefined) {
        return Object.freeze({ seed: player, source: "player" });
      }
      const bytes = random(SEED_BYTES);
      if (!(bytes instanceof Uint8Array) || bytes.length !== SEED_BYTES) {
        throw new TypeError("the random source gave no 32 bytes");
      }
      const hex = [...bytes].map(b => b.toString(16).padStart(2, "0"));
      return Object.freeze({
        seed: `0x${hex.join("")}`,
        source: "generated",
      });
    },
    consume: (used: ClientSeed): void => {
      if (used.source === "player" && used.seed === player) player = undefined;
    },
  });
};
