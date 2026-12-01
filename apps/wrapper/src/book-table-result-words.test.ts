// T-52 (#246, #279): the bar words a book round from its payout against the bet
// (W-31); a game words it from the draw's multiplier against 1 (the reference
// game does). The payout is the multiplier, in hundredths of the bet, times the
// bet rounded down to a base unit, so the two can split where the rounding moves
// the payout across the bet or down to 0. The book tables vendored here (the
// kernel's `book-table-commitment` vectors) have no row near enough to ×0 or ×1
// for that at a bet of 20 base units (€0.20) or more, so the game and the bar
// agree for them; this test holds that claim of the controller boundary spec.

import { kernelVectors } from "@intraverse/se-client-contracts/testing";
import { describe, expect, it } from "vitest";

import { type Result, resultOf } from "./round-amounts.ts";

const record = (value: unknown, where: string): Record<string, unknown> => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(`${where}: not an object`);
  }
  return value as Record<string, unknown>;
};

const list = (value: unknown, where: string): readonly unknown[] => {
  if (!Array.isArray(value)) throw new TypeError(`${where}: not an array`);
  return value;
};

/** Every row's `payoutMultiplier` (hundredths of the bet) of every vector. */
const multipliers = (): bigint[] =>
  list(
    record(kernelVectors.v1["book-table-commitment"], "file")["vectors"],
    "vectors",
  ).flatMap(vector =>
    list(
      record(record(vector, "vector")["input"], "input")["rows"],
      "rows",
    ).map(row => BigInt(String(record(row, "row")["payoutMultiplier"]))),
  );

/** What a game words from the multiplier alone, as the reference game does. */
const fromMultiplier = (hundredths: bigint): Result => {
  if (hundredths === 0n) return "lost";
  if (hundredths > 100n) return "won";
  return hundredths === 100n ? "bet-returned" : "part-returned";
};

const BETS = [20n, 50n, 100n, 500n, 1000n];

const amount = (value: bigint) => ({
  value: String(value),
  decimals: 2,
  unit: "EUR",
  formatted: "",
});

/** The bar's words for a row on `bet`: its payout, rounded down, against it. */
const fromPayout = (bet: bigint, row: bigint): Result | undefined =>
  resultOf(
    { status: row === 0n ? "lost" : "won", payout: amount((bet * row) / 100n) },
    { value: String(bet), unit: "EUR" },
  );

/** A row within ×0.04 of ×0 or of ×1, where a 20-unit bet's rounding bites. */
const nearZeroOrOne = (row: bigint): boolean =>
  (row > 0n && row < 5n) || (row > 100n && row < 105n);

describe("the vendored book tables, at a bet of 20 base units or more", () => {
  it("have rows, none within ×0.04 of ×0 or ×1", () => {
    const rows = multipliers();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.filter(row => nearZeroOrOne(row))).toEqual([]);
  });

  it.each(BETS)(
    "word every row the same from the payout and from the multiplier (bet %s)",
    bet => {
      expect(multipliers().map(row => fromPayout(bet, row))).toEqual(
        multipliers().map(row => fromMultiplier(row)),
      );
    },
  );

  it("split where the rounding moves the payout: ×0.04 and ×1.04 on 20 units", () => {
    // ×0.04 of 20 units is 0.8: rounded down, 0. ×1.04 is 20.8: the bet.
    expect([fromPayout(20n, 4n), fromMultiplier(4n)]).toEqual([
      "lost",
      "part-returned",
    ]);
    expect([fromPayout(20n, 104n), fromMultiplier(104n)]).toEqual([
      "bet-returned",
      "won",
    ]);
  });
});
