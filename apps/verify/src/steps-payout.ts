// The SuperEngine fairness kernel, kernelVersion 1: the payout schedule of a
// steps game of more than one node (specs/verify-page.md, V-12 check 7), pinned
// by the public vector set `kernel/public/v1/steps-payout`. All arithmetic is
// `bigint`; an amount is never a JS `number`.

import { KernelError } from "./kernel-error.ts";

/** 10^18: `houseEdgeWad` is a fraction of it. */
const WAD = 10n ** 18n;
/** The largest bet and payout the kernel takes, 2^128 - 1. */
const UINT128_MAX = (1n << 128n) - 1n;

/** What the schedule reads of a node: its `options` (n) and `losers` (k). */
export type StepsPayoutNode = {
  readonly options: number;
  readonly losers: number;
};

export type StepsPayoutTerms = {
  /** `game.terms.nodes`, indexed by node id. */
  readonly nodes: readonly StepsPayoutNode[];
  /** The house edge as a fraction of 10^18. */
  readonly houseEdgeWad: bigint;
  /** The cap of the multiplier, in thousandths (1000 = 1x). */
  readonly maxMultiplierMilli: bigint;
};

/** One survived node of the path and what a cash-out there pays. */
export type StepsPayoutStep = {
  readonly node: number;
  /** Min(m_j, maxMultiplierMilli), in thousandths. */
  readonly multiplierMilli: bigint;
  /** P_j, in the bet's base units. */
  readonly payout: bigint;
  /** P_j / bet times the odds of surviving every node up to j, reduced. */
  readonly rtp: string;
};

const gcd = (a: bigint, b: bigint): bigint => {
  let [x, y] = [a, b];
  while (y !== 0n) [x, y] = [y, x % y];
  return x;
};

/**
 * Schedule(terms, path, bet): for each node of `path`, in order, m_1 =
 * floor(1000 * (WAD - houseEdgeWad) * n_1 / (WAD * (n_1 - k_1))) and m_j =
 * floor(m_(j-1) * n_j / (n_j - k_j)) (a chain the cap does not touch); the step
 * reports multiplierMilli = min(m_j, maxMultiplierMilli); P_1 = floor(bet *
 * multiplierMilli / 1000) and P_j = min(floor(P_(j-1) * n_j / (n_j - k_j)),
 * floor(bet * multiplierMilli / 1000)). The set states its inputs' domain and
 * has no error vector: the refusals are the names the kit gives each condition
 * (`house-edge-out-of-range`, `max-multiplier-out-of-range`,
 * `bet-out-of-range`, `n-out-of-range` for a node the terms lack,
 * `k-out-of-range` for a node whose losers are not below its options,
 * `payout-too-large` for a P_j above 2^128 - 1). The path is the caller's: it
 * starts at node 0 and follows `next`.
 */
export const stepsSchedule = (
  terms: StepsPayoutTerms,
  path: readonly number[],
  bet: bigint,
): StepsPayoutStep[] => {
  if (terms.houseEdgeWad < 0n || terms.houseEdgeWad >= WAD)
    throw new KernelError("house-edge-out-of-range");
  if (terms.maxMultiplierMilli < 1n)
    throw new KernelError("max-multiplier-out-of-range");
  if (bet < 1n || bet > UINT128_MAX) throw new KernelError("bet-out-of-range");
  const steps: StepsPayoutStep[] = [];
  let [m, p] = [0n, 0n];
  // The odds of surviving every node so far, as numerator and denominator.
  let [alive, total] = [1n, 1n];
  for (const [j, id] of path.entries()) {
    const node = terms.nodes[id];
    if (node === undefined) throw new KernelError("n-out-of-range");
    if (node.losers < 0 || node.losers >= node.options)
      throw new KernelError("k-out-of-range");
    const [n, survive] = [
      BigInt(node.options),
      BigInt(node.options - node.losers),
    ];
    m =
      j === 0
        ? (1000n * (WAD - terms.houseEdgeWad) * n) / (WAD * survive)
        : (m * n) / survive;
    const multiplierMilli =
      m < terms.maxMultiplierMilli ? m : terms.maxMultiplierMilli;
    const direct = (bet * multiplierMilli) / 1000n;
    const chained = (p * n) / survive;
    p = j === 0 || direct < chained ? direct : chained;
    if (p > UINT128_MAX) throw new KernelError("payout-too-large");
    alive *= survive;
    total *= n;
    const [numerator, denominator] = [p * alive, bet * total];
    const divisor = gcd(numerator, denominator);
    steps.push({
      node: id,
      multiplierMilli,
      payout: p,
      rtp: `${String(numerator / divisor)}/${String(denominator / divisor)}`,
    });
  }
  return steps;
};
