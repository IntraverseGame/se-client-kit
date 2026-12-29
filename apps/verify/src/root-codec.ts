// The two reads a batched record needs beside `getRound` (V-47, items 5 and 6),
// encoded and decoded by hand against recorded fixtures: `rootOf` of the
// `RecordRootRegistry` and `gameTerms` of a config registry. Pure.

import { bytesFromHash } from "./hex.ts";
import { uintWord } from "./record-codec.ts";

/** `rootOf(address,bytes32)`'s selector. */
export const ROOT_OF_SELECTOR = "0xb7d225a6";
/** `gameTerms(uint32,uint32)`'s selector. */
export const GAME_TERMS_SELECTOR = "0xb24f5dd7";

export const rootOfCalldata = (registry: string, root: string): string =>
  `${ROOT_OF_SELECTOR}${registry.slice(2).padStart(64, "0")}${root.slice(2)}`;

export const gameTermsCalldata = (
  gameId: number,
  gameVersion: number,
): string =>
  `${GAME_TERMS_SELECTOR}${uintWord(BigInt(gameId))}${uintWord(BigInt(gameVersion))}`;

/** The words of a call's answer, when it is hex of exactly `count` words. */
const wordsOf = (data: unknown, count: number): readonly string[] | undefined =>
  typeof data === "string" && bytesFromHash(data)?.length === count * 32
    ? Array.from(
        { length: count },
        (_, i) => `0x${data.slice(2 + i * 64, 66 + i * 64)}`,
      )
    : undefined;

/** A root as the contract stores it; `seq` 0 is a root it does not hold. */
export type StoredRoot = {
  readonly seq: bigint;
  /** Unix seconds. */
  readonly postedAt: bigint;
  readonly leafCount: bigint;
  readonly isVoid: boolean;
};

/** `rootOf`'s answer; `undefined` for one the contract cannot give. */
export const decodeRootOf = (data: unknown): StoredRoot | undefined => {
  const words = wordsOf(data, 4)?.map(BigInt);
  if (words === undefined) return undefined;
  const [seq = 0n, postedAt = 0n, leafCount = 0n, flag = 0n] = words;
  const inRange =
    seq < 1n << 64n &&
    postedAt < 1n << 40n &&
    leafCount < 1n << 32n &&
    flag < 2n;
  const absent = seq === 0n;
  return !inRange || (absent && postedAt + leafCount + flag !== 0n)
    ? undefined
    : { seq, postedAt, leafCount, isVoid: flag === 1n };
};

/** `gameTerms`' answer, a hash. */
export const decodeGameTerms = (data: unknown): string | undefined =>
  wordsOf(data, 1)?.[0];
