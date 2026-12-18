// Autoplay's policy (W-61, T-31): read only from a validated `se.snapshot/2`
// Snapshot's `context.autoplay`, of book or config rounds (ADR-027), with
// strictly ascending counts; anything else is autoplay off (fail closed). The Snapshots are the
// vendored `snapshot-v2` vectors (`context-autoplay-book`, `-on`), validated.

import { describe, expect, it } from "vitest";

import { autoplayPolicyOf, policyAllows } from "./autoplay-policy.ts";
import { policyInput } from "./fixtures/autoplay.ts";
import { bookInput } from "./fixtures/book.ts";
import { snapshot, validated, vectorInput } from "./fixtures/vectors.ts";

const BOOK_POLICY = {
  counts: [10, 25, 50, 100],
  minIntervalMs: 1500,
  requireLossLimit: true,
};

describe("autoplay's policy, from the Snapshot only (W-61)", () => {
  it("is the book Snapshot's context.autoplay, frozen", () => {
    const policy = autoplayPolicyOf(
      validated(vectorInput("context-autoplay-book")),
    );
    expect(policy).toEqual(BOOK_POLICY);
    expect(Object.isFrozen(policy)).toBe(true);
    expect(Object.isFrozen(policy?.counts)).toBe(true);
  });

  it("is off without the field", () => {
    expect(autoplayPolicyOf(validated(bookInput("idle")))).toBeUndefined();
  });

  it("is off with no Snapshot yet", () => {
    expect(autoplayPolicyOf()).toBeUndefined();
  });

  it("is off on a steps Snapshot, even with the field, without stepsAutoplay", () => {
    const steps = validated(vectorInput("context-autoplay-on"));
    expect(steps.presentation).toBe("steps");
    expect(steps.context.autoplay).toBeDefined();
    expect(autoplayPolicyOf(steps)).toBeUndefined();
  });

  it("is the steps Snapshot's context.autoplay with stepsAutoplay, and off without it (ADR-027)", () => {
    const steps = validated(vectorInput("context-autoplay-on"));
    expect(autoplayPolicyOf(steps, true)).toEqual(steps.context.autoplay);
    expect(autoplayPolicyOf(snapshot("idle"), true)).toBeUndefined();
  });

  it("is off on a Snapshot of another schema (se.snapshot/1)", () => {
    const v2 = validated(vectorInput("context-autoplay-book"));
    expect(
      autoplayPolicyOf({ ...v2, schema: "se.snapshot/1" }),
    ).toBeUndefined();
    // A document that names no schema is not a `se.snapshot/2` one.
    expect(
      autoplayPolicyOf({ presentation: v2.presentation, context: v2.context }),
    ).toBeUndefined();
  });

  it.each([
    ["descending", [25, 10]],
    ["a repeated count", [10, 10]],
    ["out of order", [10, 50, 25]],
  ])(
    "is off when the counts are %s (the schema cannot say so)",
    (_, counts) => {
      const input = policyInput("idle", { ...BOOK_POLICY, counts });
      expect(autoplayPolicyOf(validated(input))).toBeUndefined();
    },
  );
});

describe("what a policy allows (W-61)", () => {
  const request = { count: 25, minIntervalMs: 1500, lossLimit: "500" };

  it("a count it offers, at its interval or longer, with a loss limit it requires", () => {
    expect(policyAllows(BOOK_POLICY, request)).toBe(true);
    expect(policyAllows(BOOK_POLICY, { ...request, minIntervalMs: 9000 })).toBe(
      true,
    );
  });

  it.each([
    ["no policy", undefined, request],
    ["a count it does not offer", BOOK_POLICY, { ...request, count: 3 }],
    ["a shorter interval", BOOK_POLICY, { ...request, minIntervalMs: 1499 }],
    [
      "no loss limit where it requires one",
      BOOK_POLICY,
      { count: 25, minIntervalMs: 1500 },
    ],
  ])("never %s", (_, policy, wanted) => {
    expect(policyAllows(policy, wanted)).toBe(false);
  });

  it("no loss limit where the policy does not require one", () => {
    expect(
      policyAllows(
        { ...BOOK_POLICY, requireLossLimit: false },
        { count: 25, minIntervalMs: 1500 },
      ),
    ).toBe(true);
  });
});
