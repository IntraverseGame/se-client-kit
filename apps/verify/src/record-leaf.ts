// The leaf of a signed record and the root its Merkle path leads to (V-47,
// item 2). Pure.

import { keccak256 } from "@intraverse/se-client-signing";

import { bytesFromHash, hashFromBytes } from "./hex.ts";
import { uintWord } from "./record-codec.ts";

/** The record format's version, in every leaf and statement. */
export const RECORD_VERSION = 1;
const LEAF_PREFIX = "00";
/** The format's kinds, 1 to 5; the page's readers refuse 5 for a round (V-47). */
const MAX_KIND = 5;

const keccakHex = (hex: string): string | undefined => {
  const bytes = bytesFromHash(`0x${hex}`);
  return bytes === undefined ? undefined : hashFromBytes(keccak256(bytes));
};

const isWord = (hex: string): boolean => /^0x[0-9a-f]{64}$/u.test(hex);

/** The leaf of one record; `undefined` for a kind or a word outside the format. */
export const recordLeaf = (
  kind: number,
  roundId: string,
  evidence: string,
): string | undefined =>
  Number.isInteger(kind) &&
  kind >= 1 &&
  kind <= MAX_KIND &&
  isWord(roundId) &&
  isWord(evidence)
    ? keccakHex(
        `${LEAF_PREFIX}${uintWord(BigInt(RECORD_VERSION))}${uintWord(BigInt(kind))}${roundId.slice(2)}${evidence.slice(2)}`,
      )
    : undefined;

/** The root `path` leads to from `leaf`: each pair is hashed in ascending order. */
export const rootOfPath = (
  leaf: string,
  path: readonly string[],
): string | undefined => {
  let node: string | undefined = leaf;
  for (const sibling of path) {
    if (node === undefined || !isWord(node) || !isWord(sibling)) {
      return undefined;
    }
    // Lowercase hex of one length sorts as its bytes do.
    const [low, high] = node < sibling ? [node, sibling] : [sibling, node];
    node = keccakHex(`${low.slice(2)}${high.slice(2)}`);
  }
  return node;
};
