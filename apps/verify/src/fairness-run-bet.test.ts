// V-12, item 7: the body's `bet` is the verify API's claim, unauthenticated;
// the signed `newRound` carries the authorised bet and currency. A Coin Flip
// round's payout check holds only when the body's bet equals the signed one, so
// a body that raises the bet (and writes the larger payout to match) fails check
// 7 and makes the round V-7's, never "matches".

import { describe, expect, it } from "vitest";

import type { CheckResult } from "./check-result.ts";
import { recomputeFairness } from "./fairness-run.ts";
import {
  BLOCK_VALUE,
  LOSING,
  ROUND_SECRET,
  ROUND_SECRET_HASH,
  SEED,
  SEED_HASH,
} from "./fixtures/reference-reveals.ts";
import type {
  CreateRoundAuthEvidence,
  NewRoundEvidence,
  RoundEvidence,
} from "./round-evidence.ts";
import { verdictOf } from "./verify-round.ts";

const SIGNED_BET = { betAmount: 100n, currency: "EUR" };

const signed = (change: Partial<NewRoundEvidence> = {}) =>
  ({
    newRound: { ...SIGNED_BET, ...change } as NewRoundEvidence,
  }) as CreateRoundAuthEvidence;

/** An ended Coin Flip round (one step, two options) that won on 1.00 EUR. */
const won = (change: Partial<RoundEvidence> = {}): RoundEvidence => ({
  roundId: "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0d",
  kernelVersion: 1,
  status: "won",
  shape: [],
  terms: [{ options: 2, losers: 1, next: [] }],
  payoutTerms: {
    houseEdgeWad: "30000000000000000",
    maxMultiplierMilli: 4_294_967_295,
  },
  bet: { value: 100n, decimals: 2, currency: "EUR" },
  steps: [
    { node: 0, optionCount: 2, selectedIndex: 1 - LOSING, losers: [LOSING] },
  ],
  hasReplay: true,
  actions: [],
  payout: { formatted: "1.94 EUR", value: 194n, unit: "EUR" },
  randomnessProof: {
    source: "ethereum:block",
    blockNumber: 1n,
    roundSecretHash: ROUND_SECRET_HASH,
    roundSecret: ROUND_SECRET,
  },
  fairnessProof: { seedHash: SEED_HASH, seed: SEED },
  createRoundAuth: signed(),
  ...change,
});

const ok = (id: CheckResult["id"]): CheckResult => ({
  id,
  title: "x",
  status: "matches",
  comparisons: [],
});

const run = async (evidence: RoundEvidence) => {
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
  return { seven, verdict };
};

const failedNames = (check: CheckResult): string[] =>
  check.comparisons.filter(c => !c.matches).map(c => c.name);

describe("check 7 and the authorised bet", () => {
  it("matches a round whose body's bet is the signed one", async () => {
    const { seven, verdict } = await run(won());
    expect(seven.status).toBe("matches");
    expect(verdict.kind).toBe("matches");
  });

  it("fails a body that raises the bet and writes its larger payout", async () => {
    const { seven, verdict } = await run(
      won({
        bet: { value: 1_000_000n, decimals: 2, currency: "EUR" },
        payout: { formatted: "19400 EUR", value: 1_940_000n, unit: "EUR" },
      }),
    );
    expect(seven.status).toBe("mismatch");
    expect(failedNames(seven)).toContain("bet amount");
    expect(seven.comparisons.find(c => c.name === "payout")?.recomputed).toBe(
      undefined,
    );
    expect(verdict).toEqual({ kind: "mismatch", failed: [7] });
  });

  it("fails a body in another currency than the signed one", async () => {
    const { seven, verdict } = await run(
      won({
        bet: { value: 100n, decimals: 2, currency: "USD" },
        payout: { formatted: "1.94 USD", value: 194n, unit: "USD" },
      }),
    );
    expect(failedNames(seven)).toContain("bet currency");
    expect(verdict.kind).toBe("mismatch");
  });

  it("fails a won round that carries no signed authorization", async () => {
    const { seven, verdict } = await run(won({ createRoundAuth: undefined }));
    expect(seven.status).toBe("mismatch");
    expect(verdict.kind).toBe("mismatch");
  });

  it("does not show the bet comparisons' failure as a payout the page derived", async () => {
    const { seven } = await run(
      won({ createRoundAuth: signed({ betAmount: 50n }) }),
    );
    expect(failedNames(seven)).toEqual(
      expect.arrayContaining(["bet amount", "payout"]),
    );
    expect(seven.details?.some(d => d.label === "payout")).toBe(false);
  });
});
