// How an amount shows (W-34): the figure of `formatted` without its sign or
// code, then the unit's code.

import { describe, expect, it } from "vitest";

import { amountParts, amountText } from "./round-amounts.ts";

const eur = (value: string, formatted: string) =>
  ({ value, decimals: 2, unit: "EUR", formatted }) as const;

describe("amountParts", () => {
  it.each([
    [{ formatted: "€10.00", unit: "EUR" }, "10.00", "EUR"],
    [{ formatted: "-€1.00", unit: "EUR" }, "-1.00", "EUR"],
    [{ formatted: "1.00 USDT", unit: "USDT-TRON" }, "1.00", "USDT"],
    [{ formatted: "1.1579e59 ETH", unit: "ETH" }, "1.1579e59", "ETH"],
    [{ formatted: "12,50 €", unit: "eur" }, "12,50", "EUR"],
    [{ formatted: "€-1.00", unit: "EUR" }, "-1.00", "EUR"],
    [{ formatted: "EUR 1 000,00", unit: "EUR" }, "1 000,00", "EUR"],
    [{ formatted: "1.00 USDT-ERC20", unit: "USDT-ERC20" }, "1.00", "USDT"],
    [{ formatted: "7", unit: "PTS" }, "7", "PTS"],
    [{ formatted: "$25.00", unit: "USD" }, "25.00", "USD"],
    [{ formatted: "1.00 EUR+", unit: "EUR" }, "+1.00", "EUR"],
  ])("%o shows %s and %s", (amount, figure, code) => {
    expect(amountParts(amount)).toEqual({ figure, code });
  });

  // The figure is never cut out of a text the Wrapper cannot read: a
  // magnitude, a bracketed negative, another currency, a second number.
  it.each([
    ["1.5K EUR", "EUR"],
    ["1,5 Mio. €", "EUR"],
    ["(1.00)", "EUR"],
    ["€1.00 x2", "EUR"],
    ["999.99 USD", "EUR"],
    ["$1.00", "EUR"],
    ["€1.00", "USDT-TRON"],
    ["1.00 USDT-ERC20", "USDT-TRON"],
    ["-€1.00-", "EUR"],
  ])("shows %s whole, with no code", (formatted, unit) => {
    expect(amountParts({ formatted, unit })).toEqual({
      figure: formatted,
      code: "",
    });
  });

  it("shows a formatted with no digit whole, with no code", () => {
    expect(amountParts({ formatted: "—", unit: "EUR" })).toEqual({
      figure: "—",
      code: "",
    });
  });

  it("reads as one line, led by what is given", () => {
    expect(amountText(eur("194", "€1.94"), "+")).toBe("+1.94 EUR");
  });
});
