// T-96's shell half, what a granted game is sent (W-107, ADR-022): `money`
// with no balance and each amount's closed shape, `autoplayPolicy`, and
// `status` without `unconfirmed` and `offline`.

import { describe, expect, it } from "vitest";

import {
  moneyMessageOf,
  policyMessageOf,
  statusMessageOf,
} from "./controller-money.ts";
import type { Money, Status } from "./controller-protocol.ts";
import { amount, MONEY } from "./fixtures/fake-hud.ts";

describe("money (W-107)", () => {
  it("carries exactly the four values, never a balance", () => {
    const message = moneyMessageOf({
      ...MONEY,
      balance: amount("999"),
    } as Money);
    expect(message).toEqual({
      schema: "se.controller/1",
      type: "money",
      ...MONEY,
    });
  });

  it.each<[string, Money]>([
    ["no stakes", { ...MONEY, stakes: [] }],
    [
      "stakes out of order",
      { ...MONEY, stakes: [amount("200"), amount("100")] },
    ],
    ["a repeated stake", { ...MONEY, stakes: [amount("100"), amount("100")] }],
    ["a value with a leading zero", { ...MONEY, armed: amount("0100") }],
    [
      "a number value",
      { ...MONEY, payout: { value: 1, formatted: "x" } as never },
    ],
    ["an empty formatted", { ...MONEY, banked: { value: "1", formatted: "" } }],
    [
      "a formatted of 65 characters",
      { ...MONEY, banked: { value: "1", formatted: "x".repeat(65) } },
    ],
  ])("is not sent with %s", (_name, money) => {
    expect(moneyMessageOf(money)).toBeUndefined();
  });

  it("copies each amount's two fields only", () => {
    const message = moneyMessageOf({
      ...MONEY,
      payout: { value: "5", formatted: "€0.05", extra: 1 } as never,
    });
    expect(message?.payout).toEqual({ value: "5", formatted: "€0.05" });
  });
});

describe("autoplayPolicy (W-107)", () => {
  it("takes ascending whole counts, or null with no loss limit", () => {
    expect(
      policyMessageOf({ counts: [10, 25], requireLossLimit: true }),
    ).toEqual({
      schema: "se.controller/1",
      type: "autoplayPolicy",
      counts: [10, 25],
      requireLossLimit: true,
    });
    expect(
      policyMessageOf({ counts: null, requireLossLimit: false }),
    ).toMatchObject({
      counts: null,
    });
    for (const counts of [[], [0], [10, 10], [25, 10], [1.5]]) {
      expect(
        policyMessageOf({ counts, requireLossLimit: false }),
      ).toBeUndefined();
    }
    expect(
      policyMessageOf({ counts: null, requireLossLimit: true }),
    ).toBeUndefined();
  });
});

describe("status (W-107)", () => {
  it("sends only the first release's codes", () => {
    for (const status of [
      "none",
      "preparing",
      "settling",
      "autoplay",
    ] as const) {
      expect(statusMessageOf(status)).toMatchObject({ status });
    }
    for (const status of ["unconfirmed", "offline", "blocked"]) {
      expect(statusMessageOf(status as Status)).toBeUndefined();
    }
  });
});
