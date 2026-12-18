// How an amount shows (W-34): the figure of `formatted` without its sign or
// code, then the unit's code; and the start control's total (W-104).

import { describe, expect, it } from "vitest";

import { totalParts } from "./multi-bet.ts";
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
  ])("%o shows %s and %s", (amount, figure, code) => {
    expect(amountParts(amount)).toEqual({ figure, code });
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

describe("totalParts", () => {
  it("multiplies in base units, with the bet's shown fraction digits", () => {
    expect(totalParts(eur("1000", "€10.00"), 5)).toEqual({
      figure: "50.00",
      code: "EUR",
    });
    expect(totalParts(eur("5", "€0.05"), 3)).toEqual({
      figure: "0.15",
      code: "EUR",
    });
  });

  it("keeps a decimal comma and a whole figure", () => {
    expect(totalParts(eur("1250", "12,50 €"), 2)?.figure).toBe("25,00");
    expect(
      totalParts({ value: "7", decimals: 0, unit: "PTS", formatted: "7" }, 3),
    ).toEqual({ figure: "21", code: "PTS" });
  });

  it("refuses a value that is not base units", () => {
    expect(totalParts(eur("1.5", "€1.50"), 2)).toBeUndefined();
  });
});
