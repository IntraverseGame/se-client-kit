// The run limits' amount parser (W-61): a decimal in display units turned into
// base units with the currency's `decimals`, as text; more fractional digits
// than the currency has refused, never rounded; zero, a sign, and anything
// that is not a plain decimal refused; an empty field is no limit.

import { describe, expect, it } from "vitest";

import { parseLimit } from "./autoplay-limits.ts";

describe("the run limits' amount parser (W-61)", () => {
  it.each([
    ["10", 2, "1000"],
    ["2.5", 2, "250"],
    ["2.50", 2, "250"],
    ["0.01", 2, "1"],
    [".5", 2, "50"],
    ["007", 2, "700"],
    [" 3 ", 2, "300"],
    ["15", 0, "15"],
    ["1", 18, `1${"0".repeat(18)}`],
    ["0.000000000000000001", 18, "1"],
  ])("reads %o with %i decimals as %o base units", (text, decimals, units) => {
    expect(parseLimit(text, decimals)).toEqual({ ok: true, units });
  });

  it.each(["", "   "])("reads %o as no limit", text => {
    expect(parseLimit(text, 2)).toEqual({ ok: true });
  });

  it.each([
    ["2.505", 2],
    ["1.5", 0],
    ["0.001", 2],
    ["1.000", 2],
  ])(
    "refuses %o, more fractional digits than %i, unrounded",
    (text, decimals) => {
      expect(parseLimit(text, decimals)).toEqual({
        ok: false,
        reason: "precision",
      });
    },
  );

  it.each([
    "0",
    "0.00",
    "00",
    "-1",
    "+1",
    "1e3",
    "1,000",
    "1 000",
    "5.",
    ".",
    "abc",
    "0x10",
    "١٢",
    "Infinity",
    "9".repeat(79),
  ])("refuses %o", text => {
    expect(parseLimit(text, 2)).toEqual({ ok: false, reason: "invalid" });
  });
});
