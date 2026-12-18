// What a granted game is sent (W-107): the stake ladder ascending, the armed
// stake, the payout and the banked amount, as base-unit strings with the
// Wrapper's `formatted` text; the autoplay policy (off while a free bet is
// armed, W-112); and the status a game with `toasts: "game"` shows.

import { describe, expect, it } from "vitest";

import { snapshotVector, withFields } from "./fixtures/vectors.ts";
import { ladderOf, moneyOf, policyOf, statusOf } from "./hud-money.ts";
import { initialState } from "./wrapper-state.ts";

const idle = snapshotVector("coinflip-idle");
const POLICY = {
  counts: [10, 25],
  minIntervalMs: 2500,
  requireLossLimit: true,
};
// Only a `se.snapshot/2` document states a policy (W-61).
const withPolicy = withFields(idle, {
  schema: "se.snapshot/2",
  context: { ...idle.context, autoplay: POLICY },
} as never);

describe("money (W-107)", () => {
  it("sends the ladder ascending by its bigint value, as strings, never the balance", () => {
    const shuffled = withFields(idle, {
      bet: {
        ...idle.bet,
        suggestedBets: [...idle.bet.suggestedBets].toReversed(),
      },
    });
    const money = moneyOf(shuffled);
    expect(ladderOf(shuffled).map(stake => stake.value)).toEqual([
      "100",
      "500",
      "1000",
    ]);
    expect(money.stakes[1]).toEqual({ value: "500", formatted: "€5.00" });
    expect(JSON.stringify(money)).not.toContain(idle.bet.balance.value);
  });

  it("arms the default bet until the game arms another stake of the ladder", () => {
    expect(moneyOf(idle).armed).toEqual({ value: "100", formatted: "€1.00" });
    expect(moneyOf(idle, "1000").armed).toEqual({
      value: "1000",
      formatted: "€10.00",
    });
  });

  it("sends a payout only for a won or lost round, and none while one plays", () => {
    expect(moneyOf(snapshotVector("coinflip-won-payout")).payout).toEqual({
      value: "194",
      formatted: "€1.94",
    });
    expect(moneyOf(snapshotVector("coinflip-active")).payout).toBeNull();
    expect(moneyOf(idle).banked).toBeNull();
  });
});

describe("autoplayPolicy (W-107, W-112)", () => {
  it("sends the policy's counts and loss-limit rule", () => {
    expect(policyOf(withPolicy, false, true)).toEqual({
      counts: [10, 25],
      requireLossLimit: true,
    });
  });

  it("sends null counts with no policy, or while a free bet is armed", () => {
    expect(policyOf(idle, false, true).counts).toBeNull();
    expect(policyOf(withPolicy, true, true).counts).toBeNull();
  });

  it("sends null counts for a steps round without the configuration's stepsAutoplay", () => {
    expect(withPolicy.presentation).toBe("steps");
    expect(policyOf(withPolicy, false, false).counts).toBeNull();
  });
});

describe("status for toasts: game (W-107)", () => {
  it.each([
    ["coinflip-starting", "preparing"],
    ["coinflip-resolving", "settling"],
    ["coinflip-idle", "none"],
    ["coinflip-won", "none"],
  ] as const)("%s is %s", (name, status) => {
    expect(
      statusOf({ ...initialState, snapshot: snapshotVector(name) }, false),
    ).toBe(status);
  });

  it("is autoplay while a run goes", () => {
    expect(statusOf({ ...initialState, snapshot: idle }, true)).toBe(
      "autoplay",
    );
  });
});
