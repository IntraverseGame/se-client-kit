// `refuseOldRuleStarts` (W-97): optional, a boolean, absent reads as false.

import { describe, expect, it } from "vitest";

import { validateEnvironmentConfig } from "./environment-config.ts";
import { environmentDocument, SE_ORIGIN } from "./fixtures/environment.ts";

describe("refuseOldRuleStarts (W-97)", () => {
  it.each([[{}], [{ refuseOldRuleStarts: false }]])(
    "is absent from the config for %j",
    extra => {
      const result = validateEnvironmentConfig(
        environmentDocument(extra),
        SE_ORIGIN,
      );
      expect(result).toMatchObject({ ok: true });
      expect(result).not.toHaveProperty("config.refuseOldRuleStarts");
    },
  );

  it("is carried when true", () => {
    const result = validateEnvironmentConfig(
      environmentDocument({ refuseOldRuleStarts: true }),
      SE_ORIGIN,
    );
    expect(result).toMatchObject({
      ok: true,
      config: { refuseOldRuleStarts: true },
    });
  });

  it("refuses anything but a boolean, naming the field only", () => {
    const result = validateEnvironmentConfig(
      environmentDocument({ refuseOldRuleStarts: "yes" }),
      SE_ORIGIN,
    );
    expect(result).toMatchObject({
      ok: false,
      issues: [
        {
          code: "invalid-refuse-old-rule-starts",
          field: "refuseOldRuleStarts",
        },
      ],
    });
  });
});
