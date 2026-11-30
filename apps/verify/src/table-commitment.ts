// A book table's commitment, the SuperEngine fairness kernel, kernelVersion 1
// (specs/verify-page.md, V-19 check 8), pinned by the public vector set
// `kernel/public/v1/book-table-commitment`: each row's leaf, the Merkle root
// over them, `entryCount`, and `totalWeight`. Hashing runs in blocks with a
// yield and an abort check between them, so a table of 250,000 rows (about
// 500,000 hashes) does not hold the page's thread.

import { keccak256 } from "@intraverse/se-client-signing";

import { KernelError } from "./kernel-error.ts";
import { BLOCK, MAX_UINT64, pause, putUint, WORD } from "./kernel-words.ts";

/** A row as the commitment takes it: `payoutMultiplier` in hundredths. */
export type TableRow = {
  readonly id: bigint;
  readonly weight: bigint;
  readonly payoutMultiplier: bigint;
};

export type TableCommitment = {
  /** The 32-byte Merkle root. */
  readonly merkleRoot: Uint8Array;
  readonly entryCount: bigint;
  readonly totalWeight: bigint;
};

const inUint64 = (value: bigint): boolean => value >= 0n && value <= MAX_UINT64;

/** Whether `a` is above `b` as 32-byte big-endian numbers. */
const above = (nodes: Uint8Array, a: number, b: number): boolean => {
  for (let i = 0; i < WORD; i += 1) {
    const x = nodes[a + i] as number;
    const y = nodes[b + i] as number;
    if (x !== y) return x > y;
  }
  return false;
};

/**
 * The commitment to `rows` in row order. A leaf is `keccak256(abi.encode(index,
 * id, cumulativeStart, weight, payoutMultiplier))`; the tree is the complete
 * binary tree in array form: `2n - 1` nodes, leaf `i` at node `2n - 2 - i`,
 * node `i` the hash of its children (`2i + 1`, `2i + 2`), the smaller first as
 * 32-byte big-endian numbers, built from node `n - 2` down to node 0; one leaf
 * is its own root. No rows is `table-empty`; an `id`, `weight`, or
 * `payoutMultiplier` outside 0..2^64 - 1 is `row-value-out-of-range`. Rejects
 * with an `AbortError` when `signal` aborts.
 */
export const tableCommitment = async (
  rows: readonly TableRow[],
  signal?: AbortSignal,
): Promise<TableCommitment> => {
  const n = rows.length;
  if (n === 0) throw new KernelError("table-empty");
  const nodes = new Uint8Array((2 * n - 1) * WORD);
  const leaf = new Uint8Array(WORD * 5);
  let cumulative = 0n;
  for (const [i, row] of rows.entries()) {
    if (
      !inUint64(row.id) ||
      !inUint64(row.weight) ||
      !inUint64(row.payoutMultiplier)
    ) {
      throw new KernelError("row-value-out-of-range");
    }
    putUint(leaf, 0, BigInt(i));
    putUint(leaf, WORD, row.id);
    putUint(leaf, WORD * 2, cumulative);
    putUint(leaf, WORD * 3, row.weight);
    putUint(leaf, WORD * 4, row.payoutMultiplier);
    nodes.set(keccak256(leaf), (2 * n - 2 - i) * WORD);
    cumulative += row.weight;
    // oxlint-disable-next-line no-await-in-loop -- a yield between blocks of hashing
    if ((i + 1) % BLOCK === 0) await pause(signal);
  }
  const pair = new Uint8Array(WORD * 2);
  let done = 0;
  for (let i = n - 2; i >= 0; i -= 1, done += 1) {
    const left = (2 * i + 1) * WORD;
    const right = (2 * i + 2) * WORD;
    const [low, high] = above(nodes, left, right)
      ? [right, left]
      : [left, right];
    pair.set(nodes.subarray(low, low + WORD), 0);
    pair.set(nodes.subarray(high, high + WORD), WORD);
    nodes.set(keccak256(pair), i * WORD);
    // oxlint-disable-next-line no-await-in-loop -- a yield between blocks of hashing
    if ((done + 1) % BLOCK === 0) await pause(signal);
  }
  return {
    merkleRoot: nodes.slice(0, WORD),
    entryCount: BigInt(n),
    totalWeight: cumulative,
  };
};
