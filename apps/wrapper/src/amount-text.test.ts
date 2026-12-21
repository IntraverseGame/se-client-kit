// How an amount shows (W-34): the figure of `formatted` without its sign or
// code, then the unit's code; and the start control's total (W-104).

import { describe, expect, it } from "vitest";

import { amountParts, amountText } from "./round-amounts.ts";
import { totalParts } from "./stake-total.ts";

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

/** An ETH bet of `value` wei, served as "1,000 ETH". */
const eth = (value: string) =>
  ({ value, decimals: 18, unit: "ETH", formatted: "1,000 ETH" }) as const;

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

  it("writes the total as the bet's figure groups its digits", () => {
    expect(totalParts(eur("100000", "€1,000.00"), 5)?.figure).toBe("5,000.00");
    expect(totalParts(eur("100000", "1.000,00 €"), 5)?.figure).toBe("5.000,00");
    expect(totalParts(eur("100000", "€1,000"), 5)?.figure).toBe("5,000");
    expect(totalParts(eur("100000", "1 000,00 €"), 12)?.figure).toBe(
      "12 000,00",
    );
  });

  it("reads a lone mark as the bet's value has it", () => {
    // One ETH written "1,000": the mark is the point.
    expect(totalParts(eth("1000000000000000000"), 2)?.figure).toBe("2,000");
    // A thousand ETH written "1,000": the mark groups.
    expect(totalParts(eth("1000".padEnd(22, "0")), 2)?.figure).toBe("2,000");
    expect(totalParts(eth("1000".padEnd(22, "0")), 1500)?.figure).toBe(
      "1,500,000",
    );
  });

  it("shows no total for a figure that disagrees with the value", () => {
    // 0.999 shown rounded as "1.00".
    const rounded = {
      value: "999",
      decimals: 3,
      unit: "EUR",
      formatted: "€1.00",
    } as const;
    expect(totalParts(rounded, 2)).toBeUndefined();
    // 0.999 shown cut as "0.99": the digit left off is not zero.
    expect(totalParts({ ...rounded, formatted: "€0.99" }, 2)).toBeUndefined();
  });

  it("shows no total for a figure that is not plain grouped digits", () => {
    const big = {
      value: "1".padEnd(78, "0"),
      decimals: 18,
      unit: "ETH",
      formatted: "1.1579e59 ETH",
    };
    expect(totalParts(big, 2)).toBeUndefined();
    expect(totalParts(eur("100000", "€1,00,000.00"), 2)).toBeUndefined();
  });
});
