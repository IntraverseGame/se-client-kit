// The input errors of the fairness kernel, kernelVersion 1, by the names its
// public vectors give them (`expected.error` in `kernel/public/v1/seed`,
// `kernel/public/v1/shuffle-draw`, `kernel/public/v1/steps-derive`,
// `kernel/public/v1/round-secret-hash`, and `kernel/public/v1/coin-flip-payout`).

export type KernelErrorCode =
  /** Seed: the block value is not 32 bytes. */
  | "block-value-length"
  /** Seed, and the round secret's commitment: the secret is not 32 bytes. */
  | "secret-length"
  /**
   * StepsDerive, ShuffleDraw, and the seed's commitment: the seed is not 32
   * bytes.
   */
  | "seed-length"
  /** StepsDerive: a step's option count `n` is not a whole number in 1..2^32. */
  | "n-out-of-range"
  /** StepsDerive: a step's loser count `k` is not a whole number in 0..n. */
  | "k-out-of-range"
  /** ShuffleDraw: the label is not 1 to 32 UTF-8 bytes without a zero byte. */
  | "label-invalid"
  /** ShuffleDraw: `m` is not in 1..2^64 - 1. */
  | "m-out-of-range"
  /** Coin Flip's payout: `houseEdgeWad` is not below 10^18. */
  | "house-edge-out-of-range"
  /** Coin Flip's payout: `maxMultiplierMilli` is below 1. */
  | "max-multiplier-out-of-range"
  /** Coin Flip's payout: the bet is not in 1..2^128 - 1. */
  | "bet-out-of-range"
  /** Coin Flip's payout: the payout is above 2^128 - 1. */
  | "payout-too-large"
  /** The book draw: `drawAlgorithmVersion` is not 1. */
  | "draw-algorithm-version"
  /** WeightedDraw: a table with no weights. */
  | "weights-empty"
  /** WeightedDraw: more than 2^32 weights. */
  | "weights-too-many"
  /** WeightedDraw: a weight outside 0..2^64 - 1. */
  | "weight-out-of-range"
  /** WeightedDraw: the weights add up to 0. */
  | "weight-total-zero"
  /** WeightedDraw: the weights add up to more than 2^63. */
  | "weight-total-too-large"
  /** The table's commitment: a table of no rows has no tree. */
  | "table-empty"
  /**
   * The table's commitment (the page's reading of a row): an id, weight, or
   * payout multiplier outside 0..2^64 - 1.
   */
  | "row-value-out-of-range"
  /**
   * The table's commitment (the page's reading of a row): a `multiplierMilli`
   * that is not whole hundredths.
   */
  | "multiplier-not-hundredths"
  /**
   * A book payout (the page's reading of the round): `cost` is not `n` or
   * `n/d`.
   */
  | "cost-invalid"
  /**
   * A book payout (the page's reading of the round): `bet` is not a whole
   * number of base bets.
   */
  | "bet-not-multiple-of-cost";

/**
 * A kernel input the kernel refuses. Its message is its `code`, the name the
 * vendored vectors give it.
 */
export class KernelError extends Error {
  public readonly code: KernelErrorCode;

  public constructor(code: KernelErrorCode) {
    super(code);
    this.name = "KernelError";
    this.code = code;
  }
}
