// T-31's configuration half, the optional `autoplay` field (RFC-005 section 6,
// specs/wrapper.md, Configuration): without it there is no autoplay (fail
// closed); a well-formed one is kept, frozen; a malformed one refuses the
// whole document as `invalid-autoplay`, naming the field only. Its optional
// `requireLossLimit` and per-operator rules (W-61): each `operators` key an
// exact entry of `operatorOrigins`, each value `false` or a full rule; the
// session's operator gets its entry wholesale, any other the top-level rule.
// The verify page judges the same documents alike (tools/config-parity.test.ts,
// V-3).

import { describe, expect, it } from "vitest";

import { effectiveAutoplay } from "./autoplay-config.ts";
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

const autoplayOf = (
  config: EnvironmentConfig,
): NonNullable<EnvironmentConfig["autoplay"]> => {
  if (config.autoplay === undefined) throw new Error("no autoplay");
  return config.autoplay;
};

const validate = (autoplay: unknown) =>
  validateEnvironmentConfig(environmentDocument({ autoplay }), SE_ORIGIN);

describe("the autoplay field (T-31)", () => {
  it("is absent from a document without it: no autoplay", () => {
    expect(
      configOf(validateEnvironmentConfig(environmentDocument(), SE_ORIGIN))
        .autoplay,
    ).toBeUndefined();
  });

  it("keeps a well-formed field, frozen", () => {
    const result = validate({ counts: [10, 25, 50, 100], minIntervalMs: 2500 });
    expect(result).toMatchObject({
      ok: true,
      config: {
        autoplay: {
          counts: [10, 25, 50, 100],
          minIntervalMs: 2500,
          requireLossLimit: false,
          operators: {},
        },
      },
    });
    const autoplay = autoplayOf(configOf(result));
    expect(Object.isFrozen(autoplay)).toBe(true);
    expect(Object.isFrozen(autoplay.counts)).toBe(true);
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
      "a requireLossLimit not a boolean",
      { counts: [10], minIntervalMs: 0, requireLossLimit: "true" },
    ],
    [
      "operators not an object",
      {
        counts: [10],
        minIntervalMs: 0,
        operators: ["https://operator.example"],
      },
    ],
    [
      "an operator not in operatorOrigins",
      {
        counts: [10],
        minIntervalMs: 0,
        operators: { "https://other.example": false },
      },
    ],
    [
      "an operator key with a path",
      {
        counts: [10],
        minIntervalMs: 0,
        operators: { "https://operator.example/": false },
      },
    ],
    [
      "an operator set to true",
      {
        counts: [10],
        minIntervalMs: 0,
        operators: { "https://operator.example": true },
      },
    ],
    [
      "an operator's rule without counts",
      {
        counts: [10],
        minIntervalMs: 0,
        operators: { "https://operator.example": { minIntervalMs: 0 } },
      },
    ],
    [
      "an operator's rule out of bounds",
      {
        counts: [10],
        minIntervalMs: 0,
        operators: {
          "https://operator.example": { counts: [10], minIntervalMs: 600_001 },
        },
      },
    ],
    [
      "an operator's rule with operators",
      {
        counts: [10],
        minIntervalMs: 0,
        operators: {
          "https://operator.example": {
            counts: [10],
            minIntervalMs: 0,
            operators: {},
          },
        },
      },
    ],
  ])("refuses the document for %s, naming the field only", (_, autoplay) => {
    expect(validate(autoplay)).toEqual({
      ok: false,
      issues: [{ code: "invalid-autoplay", field: "autoplay" }],
    });
  });
});

describe("the autoplay rule per operator (W-61)", () => {
  const OPERATOR = "https://operator.example";
  const OTHER = "https://other.example";
  const document = (operators: unknown) =>
    validateEnvironmentConfig(
      environmentDocument({
        operatorOrigins: [OPERATOR, OTHER],
        autoplay: {
          counts: [10, 25],
          minIntervalMs: 2500,
          requireLossLimit: true,
          operators,
        },
      }),
      SE_ORIGIN,
    );

  it("keeps the operators' rules, frozen, requireLossLimit false unless given", () => {
    const autoplay = autoplayOf(
      configOf(
        document({
          [OPERATOR]: { counts: [5], minIntervalMs: 4000 },
          [OTHER]: false,
        }),
      ),
    );
    expect(autoplay.operators).toEqual({
      [OPERATOR]: { counts: [5], minIntervalMs: 4000, requireLossLimit: false },
      [OTHER]: false,
    });
    expect(Object.isFrozen(autoplay.operators)).toBe(true);
    expect(Object.isFrozen(autoplay.operators[OPERATOR])).toBe(true);
  });

  it("gives a listed operator its own rule, wholesale", () => {
    const autoplay = autoplayOf(
      configOf(document({ [OPERATOR]: { counts: [5], minIntervalMs: 4000 } })),
    );
    // The top level requires a loss limit; the operator's rule does not.
    expect(effectiveAutoplay(autoplay, OPERATOR)).toEqual({
      counts: [5],
      minIntervalMs: 4000,
      requireLossLimit: false,
    });
  });

  it("gives no autoplay to an operator set to false", () => {
    const autoplay = autoplayOf(configOf(document({ [OPERATOR]: false })));
    expect(effectiveAutoplay(autoplay, OPERATOR)).toBeUndefined();
  });

  it("gives an unlisted operator, and a page with none, the top-level rule", () => {
    const autoplay = autoplayOf(configOf(document({ [OPERATOR]: false })));
    const top = {
      counts: [10, 25],
      minIntervalMs: 2500,
      requireLossLimit: true,
    };
    expect(effectiveAutoplay(autoplay, OTHER)).toEqual(top);
    expect(effectiveAutoplay(autoplay)).toEqual(top);
  });

  it("matches the operator's serialized origin exactly", () => {
    const autoplay = autoplayOf(configOf(document({ [OPERATOR]: false })));
    expect(effectiveAutoplay(autoplay, `${OPERATOR}:443`)).toMatchObject({
      counts: [10, 25],
    });
    expect(
      effectiveAutoplay(autoplay, "https://sub.operator.example"),
    ).toMatchObject({
      counts: [10, 25],
    });
  });

  it("gives no autoplay without the field", () => {
    expect(effectiveAutoplay(undefined, OPERATOR)).toBeUndefined();
  });
});
