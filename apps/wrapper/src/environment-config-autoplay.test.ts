// T-31's configuration half, the optional `autoplay` field (RFC-005 section 6,
// specs/wrapper.md, Configuration), deprecated: autoplay's policy comes only
// from the validated Snapshot's `context.autoplay` (W-61). The field is still
// accepted with its released shape (Wrapper 0.1.2), so such a document still
// loads, and ignored: it is not kept. A malformed one still refuses the whole
// document as `invalid-autoplay`, naming the field only. The verify page judges
// the same documents alike (tools/config-parity.test.ts, V-3).

import { describe, expect, it } from "vitest";

import {
  type EnvironmentConfig,
  validateEnvironmentConfig,
} from "./environment-config.ts";
import { environmentDocument, SE_ORIGIN } from "./fixtures/environment.ts";

/** The accepted document's configuration; a refusal fails the test. */
const configOf = (
  result: ReturnType<typeof validateEnvironmentConfig>,
): EnvironmentConfig => {
  if (!result.ok) throw new Error("refused");
  return result.config;
};

const validate = (autoplay: unknown) =>
  validateEnvironmentConfig(environmentDocument({ autoplay }), SE_ORIGIN);

describe("the deprecated autoplay field (T-31, W-61)", () => {
  it("is not kept from a document without it", () => {
    expect(
      configOf(validateEnvironmentConfig(environmentDocument(), SE_ORIGIN)),
    ).not.toHaveProperty("autoplay");
  });

  it("accepts the released shape, and ignores it", () => {
    const result = validate({ counts: [10, 25, 50, 100], minIntervalMs: 2500 });
    expect(result.ok).toBe(true);
    expect(configOf(result)).not.toHaveProperty("autoplay");
    expect(configOf(result)).toEqual(
      configOf(validateEnvironmentConfig(environmentDocument(), SE_ORIGIN)),
    );
  });

  it.each([
    ["not an object", [10]],
    ["null", null],
    ["no counts", { minIntervalMs: 2500 }],
    ["no interval", { counts: [10] }],
    ["an extra field", { counts: [10], minIntervalMs: 2500, turbo: true }],
    ["no count", { counts: [], minIntervalMs: 2500 }],
    ["nine counts", { counts: [1, 2, 3, 4, 5, 6, 7, 8, 9], minIntervalMs: 0 }],
    ["a count of 0", { counts: [0], minIntervalMs: 2500 }],
    ["a count over 1000", { counts: [1001], minIntervalMs: 2500 }],
    ["a fractional count", { counts: [2.5], minIntervalMs: 2500 }],
    ["counts out of order", { counts: [25, 10], minIntervalMs: 2500 }],
    ["a repeated count", { counts: [10, 10], minIntervalMs: 2500 }],
    ["a negative interval", { counts: [10], minIntervalMs: -1 }],
    ["an interval over 600 000", { counts: [10], minIntervalMs: 600_001 }],
    [
      "an operators map (never released)",
      {
        counts: [10],
        minIntervalMs: 2500,
        operators: { "https://operator.example": false },
      },
    ],
    [
      "requireLossLimit (the Snapshot's policy now)",
      { counts: [10], minIntervalMs: 2500, requireLossLimit: true },
    ],
  ])("refuses the document for %s, naming the field only", (_, autoplay) => {
    expect(validate(autoplay)).toEqual({
      ok: false,
      issues: [{ code: "invalid-autoplay", field: "autoplay" }],
    });
  });
});
