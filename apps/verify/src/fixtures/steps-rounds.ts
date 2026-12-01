// Glue for VT-19's check 7 tests over a signed path (specs/verify-page.md,
// V-12 item 7, #290), written by this page: the `[3, 3, 4]` board of the
// vendored `kernel/public/v1/derive` vectors under the kernel's reference
// reveals, with signed actions, the bet, and the amounts of the vendored
// `steps-payout` vectors (bet 1,000,000, 2 decimals). Under that seed the losers
// of the three steps are 2, 0, and 1, so the picks `0, 1, 0` survive every step,
// and a pick of 0 at step 2 loses.

import type { CheckResult } from "../check-result.ts";
import { recomputeFairness } from "../fairness-run.ts";
import type {
  CreateRoundAuthEvidence,
  NewRoundEvidence,
  RoundEvidence,
  SignedActionEvidence,
} from "../round-evidence.ts";
import { verdictOf } from "../verify-round.ts";
import { roundOf } from "./derive-rounds.ts";
import {
  BLOCK_VALUE,
  SEED,
  vector as vectorByName,
} from "./reference-reveals.ts";
import { picks } from "./signed-lists.ts";

export const board = roundOf(
  vectorByName("derive", "derive/board-3-3-4"),
  SEED,
);
export const BET = 1_000_000n;
export const eur = (formatted: string, value: bigint) => ({
  formatted: `${formatted} EUR`,
  value,
  unit: "EUR",
});

/**
 * A round that plays `actions`, with the bet signed and the terms of the
 * vectors.
 */
export const play = (
  actions: readonly SignedActionEvidence[],
  status: RoundEvidence["status"],
  payout?: RoundEvidence["payout"],
  change: Partial<RoundEvidence> = {},
): RoundEvidence => ({
  ...board,
  status,
  actions,
  payout,
  payoutTerms: {
    houseEdgeWad: "30000000000000000",
    maxMultiplierMilli: 4_294_967_295,
  },
  bet: { value: BET, decimals: 2, currency: "EUR" },
  createRoundAuth: {
    newRound: { betAmount: BET, currency: "EUR" } as NewRoundEvidence,
  } as CreateRoundAuthEvidence,
  ...change,
});

export const ok = (id: CheckResult["id"]): CheckResult => ({
  id,
  title: "x",
  status: "matches",
  comparisons: [],
});

/** Checks 5 and 7, and the verdict with every other check matching. */
export const run = async (evidence: RoundEvidence) => {
  const [five, seven] = await recomputeFairness(evidence, BLOCK_VALUE);
  const verdict = verdictOf(evidence, [
    ok(1),
    ok(2),
    ok(3),
    ok(4),
    five,
    ok(6),
    seven,
    ok(10),
  ]);
  return { five, seven, verdict };
};

export const compared = (check: CheckResult, name: string) =>
  check.comparisons.find(c => c.name === name);
export const failed = (check: CheckResult): string[] =>
  check.comparisons.filter(c => !c.matches).map(c => c.name);
export const FULL = "the game's full payout, never the credit";

// The signed lists: picks at tiles 0, 1, 0 survive every step.
export const SURVIVING = [0, 1, 0];
export const list = (n: number, tiles = SURVIVING) =>
  picks([0, 1, 2].slice(0, n), tiles);
export const NOT_COVERED = /not recomputed: the signed actions end this round/u;
