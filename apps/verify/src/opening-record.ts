// A `player-seed` round's opening record (V-38, V-39): `abi.encode(NewRound)`
// (a config round, 11 words) or `abi.encode(NewDrawRound)` (a book round, 16
// words), whose keccak256 is the commitment's `recordHash`. The words are read
// as they are laid out; a record of another length is no record, and a word
// with bytes above its field's width is refused, so no field is read that the
// hashed bytes do not carry.

import { keccak256 } from "@intraverse/se-client-signing";

import { bytesFromHash, hashFromBytes } from "./hex.ts";

const WORD = 32;
const CONFIG_WORDS = 11;
const DRAW_WORDS = 16;

/** The fields both kinds of record open with, as their words. */
export type OpeningRecord = {
  readonly kind: "config" | "draw";
  /** Keccak256 of the record: what the commitment's `recordHash` must be. */
  readonly hash: string;
  readonly roundId: string;
  /** The currency as the commitment signs it: ASCII, left-aligned. */
  readonly currency: string;
  /** `uint128` base units. */
  readonly bet: bigint;
  readonly gameId: bigint;
  readonly gameVersion: bigint;
  /** `H(s)`. */
  readonly secretHash: string;
  /** Config: `randomnessTarget`, which names the player's seed hash. */
  readonly randomnessTarget?: string;
  /** Config: the action key, as an address. */
  readonly actionKey?: string;
  /** Config: `payoutTermsHash`. Book: the package hash. */
  readonly termsHash: string;
  /** Book: the package's table commitments. */
  /** Book: the randomness target's source, chain id and block number. */
  readonly target?: {
    readonly source: string;
    readonly chainId: bigint;
    readonly blockNumber: bigint;
  };
  readonly package?: {
    readonly merkleRoot: string;
    readonly entryCount: bigint;
    readonly totalWeight: bigint;
  };
};

const BITS_128 = 1n << 128n;
const BITS_32 = 1n << 32n;

/** The record in `hex`, or `undefined` when it is not canonical for its kind. */
export const readOpeningRecord = (
  hex: string,
  kind: OpeningRecord["kind"],
): OpeningRecord | undefined => {
  const bytes = bytesFromHash(hex);
  const words = kind === "config" ? CONFIG_WORDS : DRAW_WORDS;
  if (bytes?.length !== words * WORD) return undefined;
  const word = (i: number): string =>
    hashFromBytes(bytes.slice(i * WORD, (i + 1) * WORD));
  const uint = (i: number, limit: bigint): bigint | undefined => {
    const value = BigInt(word(i));
    return value < limit ? value : undefined;
  };
  const bet = uint(3, BITS_128);
  const gameId = uint(4, BITS_32);
  const gameVersion = uint(5, BITS_32);
  if (bet === undefined || gameId === undefined || gameVersion === undefined) {
    return undefined;
  }
  const common = {
    kind,
    hash: hashFromBytes(keccak256(bytes)),
    roundId: word(0),
    currency: word(2),
    bet,
    gameId,
    gameVersion,
    secretHash: word(7),
  };
  if (kind === "draw") {
    return {
      ...common,
      target: {
        source: word(8),
        chainId: BigInt(word(9)),
        blockNumber: BigInt(word(10)),
      },
      termsHash: word(11),
      package: {
        merkleRoot: word(12),
        entryCount: BigInt(word(13)),
        totalWeight: BigInt(word(14)),
      },
    };
  }
  // The action key is an address in a word: its 12 high bytes are zero.
  if (!word(9).startsWith(`0x${"00".repeat(12)}`)) return undefined;
  return {
    ...common,
    randomnessTarget: word(8),
    actionKey: `0x${word(9).slice(26)}`,
    termsHash: word(10),
  };
};
