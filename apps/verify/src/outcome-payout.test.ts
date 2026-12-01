// VT-2 (specs/verify-page.md): check 7's payout comparison for a Coin Flip
// round (OQ-B9): the payout follows from the recomputed outcome, Coin Flip's
// terms, and the bet; a value the kernel cannot take is refused, never thrown.

import { describe, expect, it } from "vitest";

import type { KernelCheck } from "./fairness-checks.ts";
import {
  BLOCK_VALUE,
  LOSING,
  ROUND_SECRET,
  SEED,
} from "./fixtures/reference-reveals.ts";
import {
  type CoinFlipEvidence,
  checkSeedAndOutcome,
  type OutcomeEvidence,
} from "./seed-outcome-check.ts";

// Coin Flip's terms and a 1.00 EUR bet: 1.94 EUR (`coin-flip-payout/b1000000`
// at another bet; floor(100 * 1940 / 1000) = 194).
const COIN: CoinFlipEvidence = {
  selectedIndex: 1 - LOSING,
  bet: { value: 100n, decimals: 2, currency: "EUR" },
  authorizedBet: { value: 100n, currency: "EUR" },
  payoutTerms: {
    houseEdgeWad: "30000000000000000",
    maxMultiplierMilli: 4_294_967_295,
  },
  payout: "1.94 EUR",
};

const WON: OutcomeEvidence = {
  blockValue: BLOCK_VALUE,
  roundSecret: ROUND_SECRET,
  seed: SEED,
  status: "won",
  steps: [{ n: 2, k: 1, losers: [LOSING] }],
  coinFlip: COIN,
};

/** `WON` with changes to what only a one-step, two-option round has. */
const withCoin = (
  change: Partial<CoinFlipEvidence>,
  over: Partial<OutcomeEvidence> = {},
): OutcomeEvidence => ({ ...WON, ...over, coinFlip: { ...COIN, ...change } });

const compOf = (check: KernelCheck, name: string) =>
  check.kind === "recomputed"
    ? check.comparisons.find(c => c.name === name)
    : undefined;
const payoutOf = (check: KernelCheck) => compOf(check, "payout");
const failedOf = (check: KernelCheck): string[] =>
  check.kind === "recomputed"
    ? check.comparisons.filter(c => !c.matches).map(c => c.name)
    : [];

describe("check 7's payout", () => {
  it("matches a won round's payout and shows the recomputed one", async () => {
    const check = await checkSeedAndOutcome(1, WON);
    expect(check).toMatchObject({
      kind: "recomputed",
      matches: true,
      values: { payout: "1.94 EUR" },
    });
    expect(payoutOf(check)).toMatchObject({
      recomputed: "1.94 EUR",
      evidence: "1.94 EUR",
      matches: true,
    });
  });

  it("compares amounts, not digits: 1.940 is 1.94", async () => {
    const check = await checkSeedAndOutcome(
      1,
      withCoin({
        bet: { value: 1000n, decimals: 3, currency: "EUR" },
        authorizedBet: { value: 1000n, currency: "EUR" },
      }),
    );
    expect(payoutOf(check)?.matches).toBe(true);
  });

  it("pays 0 on a lost round, whatever the terms", async () => {
    const check = await checkSeedAndOutcome(
      1,
      withCoin(
        {
          selectedIndex: LOSING,
          payoutTerms: {
            houseEdgeWad: "1".repeat(100),
            maxMultiplierMilli: 1,
          },
          payout: "0 EUR",
        },
        { status: "lost" },
      ),
    );
    expect(check).toMatchObject({ kind: "recomputed", matches: true });
  });

  it.each([
    ["another amount", { payout: "1.95 EUR" }],
    ["another currency", { payout: "1.94 USD" }],
    ["no payout in the body", { payout: undefined }],
    ["no bet", { bet: undefined }],
    ["no terms", { payoutTerms: undefined }],
    [
      "a cap below the multiplier",
      {
        payoutTerms: {
          houseEdgeWad: "30000000000000000",
          maxMultiplierMilli: 1000,
        },
      },
    ],
  ])("fails the payout with %s", async (_, change) => {
    const check = await checkSeedAndOutcome(1, withCoin(change));
    expect(check).toMatchObject({ kind: "recomputed", matches: false });
    expect(payoutOf(check)?.matches).toBe(false);
  });

  it.each([
    [
      "a house edge of 10^18",
      {
        payoutTerms: {
          houseEdgeWad: `1${"0".repeat(18)}`,
          maxMultiplierMilli: 1,
        },
      },
      "houseEdgeWad",
      "house-edge-out-of-range",
    ],
    [
      "a house edge longer than an amount",
      { payoutTerms: { houseEdgeWad: "9".repeat(79), maxMultiplierMilli: 1 } },
      "houseEdgeWad",
      "house-edge-out-of-range",
    ],
    [
      "a bet of 0",
      {
        bet: { value: 0n, decimals: 2, currency: "EUR" },
        authorizedBet: { value: 0n, currency: "EUR" },
      },
      "bet",
      "bet-out-of-range",
    ],
    [
      "a payout above 2^128 - 1",
      {
        bet: { value: (1n << 128n) - 1n, decimals: 2, currency: "EUR" },
        authorizedBet: { value: (1n << 128n) - 1n, currency: "EUR" },
      },
      "payout",
      "payout-too-large",
    ],
  ])("refuses %s", async (_, change, name, error) => {
    expect(await checkSeedAndOutcome(1, withCoin(change))).toEqual({
      kind: "refused",
      name,
      error,
    });
  });

  // The body's `bet` is the verify API's claim; the signed `newRound`'s is the
  // authorised one. A larger bet would pay more, so it fails the check whatever
  // payout the body writes for it (a dishonest bet, with a payout to match).
  it("fails a bet the signed newRound does not carry, and pays from none", async () => {
    const check = await checkSeedAndOutcome(
      1,
      withCoin({
        bet: { value: 200n, decimals: 2, currency: "EUR" },
        payout: "3.88 EUR",
      }),
    );
    expect(check).toMatchObject({ kind: "recomputed", matches: false });
    expect(compOf(check, "bet amount")).toMatchObject({
      recomputed: "100",
      evidence: "200",
      matches: false,
    });
    expect(compOf(check, "bet currency")?.matches).toBe(true);
    // No payout is derived from the unauthenticated bet.
    expect(payoutOf(check)).toMatchObject({ recomputed: undefined });
    expect(check).toMatchObject({
      values: expect.not.objectContaining({ payout: expect.anything() }),
    });
  });

  it("fails a bet in another currency than the signed one", async () => {
    const check = await checkSeedAndOutcome(
      1,
      withCoin({
        bet: { value: 100n, decimals: 2, currency: "USD" },
        payout: "1.94 USD",
      }),
    );
    expect(check).toMatchObject({ kind: "recomputed", matches: false });
    expect(failedOf(check)).toContain("bet currency");
  });

  it("writes the payout in the body's decimals: the same bet read at another scale fails the payout", async () => {
    const check = await checkSeedAndOutcome(
      1,
      withCoin({ bet: { value: 100n, decimals: 0, currency: "EUR" } }),
    );
    // Same base units and currency: the bet comparisons match; the payout is
    // written in the body's decimals and so no longer equals "1.94 EUR".
    expect(compOf(check, "bet amount")?.matches).toBe(true);
    expect(payoutOf(check)?.matches).toBe(false);
  });

  it.each([
    ["a lost round", { selectedIndex: LOSING, payout: "0 EUR" }, "lost"],
    ["a won round", {}, "won"],
  ] as const)(
    "fails %s with no signed bet to compare with",
    async (_, change, status) => {
      const check = await checkSeedAndOutcome(
        1,
        withCoin({ ...change, authorizedBet: undefined }, { status }),
      );
      expect(check).toMatchObject({ kind: "recomputed", matches: false });
    },
  );

  it("compares no payout for a canceled round", async () => {
    const check = await checkSeedAndOutcome(1, {
      ...WON,
      status: "canceled",
      coinFlip: { ...COIN, selectedIndex: undefined },
    });
    expect(payoutOf(check)).toBeUndefined();
  });
});
