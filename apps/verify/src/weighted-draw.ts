// WeightedDraw and the book Draw, the SuperEngine fairness kernel, kernelVersion
// 1 (drawAlgorithmVersion 1; specs/verify-page.md, V-19 check 8), pinned by the
// public vector sets `kernel/public/v1/weighted-draw` and
// `kernel/public/v1/book-draw` (the draw and the payout of a base bet).

import { keccak256 } from "@intraverse/se-client-signing";

import { KernelError } from "./kernel-error.ts";
import {
  labelWord,
  MAX_UINT64,
  putUint,
  uintOf,
  WORD,
} from "./kernel-words.ts";
import { acceptDraw } from "./steps-derive.ts";

const DRAW_LABEL = labelWord("draw-v1");
/** The most weights a table may have, 2^32. */
const MAX_WEIGHTS = 2 ** 32;
/** The largest total weight, 2^63. */
const MAX_TOTAL = 1n << 63n;

/** WeightedDraw's result: the row, `r` in `[0, W)`, and the accepted counter. */
export type WeightedResult = {
  readonly index: bigint;
  readonly r: bigint;
  readonly ctr: bigint;
};

/**
 * WeightedDraw(seed, weights): the row whose interval `[cumulativeStart,
 * cumulativeStart + weight)` holds `r`, where `(r, ctr)` is the first `x =
 * keccak256(abi.encode(bytes32("draw-v1"), seed, ctr))` below `2^256 - (2^256
 * mod W)`, reduced by `W`. The checks come in the set's order: `seed-length`,
 * `weights-empty`, `weights-too-many`, `weight-out-of-range`,
 * `weight-total-zero`, `weight-total-too-large`.
 */
export const weightedDraw = (
  seed: Uint8Array,
  weights: readonly bigint[],
): WeightedResult => {
  if (seed.length !== WORD) throw new KernelError("seed-length");
  if (weights.length === 0) throw new KernelError("weights-empty");
  if (weights.length > MAX_WEIGHTS) throw new KernelError("weights-too-many");
  let total = 0n;
  for (const weight of weights) {
    if (weight < 0n || weight > MAX_UINT64) {
      throw new KernelError("weight-out-of-range");
    }
    total += weight;
  }
  if (total < 1n) throw new KernelError("weight-total-zero");
  if (total > MAX_TOTAL) throw new KernelError("weight-total-too-large");

  const preimage = new Uint8Array(WORD * 3);
  preimage.set(DRAW_LABEL, 0);
  preimage.set(seed, WORD);
  let r: bigint | undefined;
  let ctr = 0n;
  for (; r === undefined; ctr += 1n) {
    putUint(preimage, WORD * 2, ctr);
    r = acceptDraw(uintOf(keccak256(preimage)), total);
  }
  const acceptedAt = ctr - 1n;

  let start = 0n;
  for (const [i, weight] of weights.entries()) {
    if (r < start + weight) return { index: BigInt(i), r, ctr: acceptedAt };
    start += weight;
  }
  // Unreachable: r < total.
  throw new KernelError("weight-total-zero");
};

/** A table row, as the draw reads it. */
export type DrawRow = {
  readonly weight: bigint;
  readonly multiplierMilli: bigint;
};

/** The book Draw's result: the drawn row and its multiplier. */
export type BookDraw = WeightedResult & { readonly multiplierMilli: bigint };

/**
 * The book Draw over `rows` in row order: `drawAlgorithmVersion` first
 * (`draw-algorithm-version`, unless it is 1), then WeightedDraw's checks over
 * the weights. The multipliers are no input to the draw.
 */
export const bookDraw = (
  drawAlgorithmVersion: bigint,
  seed: Uint8Array,
  rows: readonly DrawRow[],
): BookDraw => {
  if (drawAlgorithmVersion !== 1n) {
    throw new KernelError("draw-algorithm-version");
  }
  const drawn = weightedDraw(
    seed,
    rows.map(row => row.weight),
  );
  // Safe: the index is below rows.length (a 32-bit count), so a number holds it.
  const row = rows[Number(drawn.index)];
  if (row === undefined)
    throw new RangeError("the drawn row is not in the table");
  return { ...drawn, multiplierMilli: row.multiplierMilli };
};

const MAX_UINT128 = (1n << 128n) - 1n;

/**
 * The book Payout of a base bet: `floor(baseBet x multiplierMilli / 1000)`,
 * `bet-out-of-range` unless the base bet is in `1..2^128 - 1`, and
 * `payout-too-large` when the payout is above `2^128 - 1`.
 */
export const bookPayout = (
  baseBet: bigint,
  multiplierMilli: bigint,
): bigint => {
  if (baseBet < 1n || baseBet > MAX_UINT128) {
    throw new KernelError("bet-out-of-range");
  }
  const payout = (baseBet * multiplierMilli) / 1000n;
  if (payout > MAX_UINT128) throw new KernelError("payout-too-large");
  return payout;
};
