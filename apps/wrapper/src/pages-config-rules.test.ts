import { describe, expect, it } from "vitest";

import { buildPagesConfigs, type PagesConfigInputs } from "../pages-config.ts";

// The Pages configuration tool's own rules (pages-config.ts,
// pages-config-rules.ts; ADR-009, amendment note of 2026-11-17): in both
// modes, every origin the deploy's headers step reads must be one it accepts;
// in production mode only, `environment` must be `production`, which
// staging's mode does not require.
// tools/pages-config-origins.test.ts runs the deploy's own headers step against
// the same kinds of values.
// The hosts are reserved example names; the addresses are the signing
// vectors' public development values, as in pages-config.test.ts.

const WRAPPER = "https://wrapper.example";
const VERIFIER = "https://verifier.example";

const PINS = {
  environment: "production",
  runtimeSigner: "0x5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e",
  registryDomain: {
    chainId: 31337,
    verifyingContract: "0xd5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5",
  },
};

type Overrides = {
  readonly pins?: Readonly<Record<string, unknown>>;
  readonly inputs?: Partial<Record<keyof PagesConfigInputs, string>>;
};

/** The tool's inputs: production's pins. */
const inputs = ({
  pins = {},
  inputs: rest = {},
}: Overrides = {}): PagesConfigInputs => ({
  PAGES_WRAPPER_ORIGIN: WRAPPER,
  PAGES_VERIFIER_ORIGIN: VERIFIER,
  PAGES_CHAIN_PINS: JSON.stringify({ ...PINS, ...pins }),
  PAGES_GAME_ORIGINS: "https://game.example",
  PAGES_OPERATOR_ORIGINS: "https://operator.example",
  ...rest,
});

const issuesIn = (production: boolean, overrides: Overrides = {}) => {
  const result = buildPagesConfigs(inputs(overrides), { production });
  return result.ok ? [] : result.issues;
};

const production = (overrides: Overrides = {}) => issuesIn(true, overrides);
const staging = (overrides: Overrides = {}) => issuesIn(false, overrides);

/** The tool's own issues, without the validators' (`... document: ...`). */
const ownIssues = (issues: readonly string[]) =>
  issues.filter(issue => issue.startsWith("PAGES_"));

describe("the Pages configuration's own rules", () => {
  it("accepts production's pins and writes the same documents as staging's mode", () => {
    const strict = buildPagesConfigs(inputs(), { production: true });
    expect(strict.ok).toBe(true);
    expect(strict).toEqual(buildPagesConfigs(inputs()));
  });

  it.each(["preview", "local"])(
    "refuses environment %s, which staging's mode accepts",
    environment => {
      const pins = { environment };
      expect(production({ pins })).toEqual([
        "PAGES_CHAIN_PINS: not-production at environment",
      ]);
      expect(staging({ pins })).toEqual([]);
    },
  );

  it.each([
    [
      "PAGES_GAME_ORIGINS",
      "https://game.example https://game_2.example",
      "gameOrigins.1",
    ],
    ["PAGES_GAME_ORIGINS", "http://localhost:5173", "gameOrigins.0"],
    [
      "PAGES_OPERATOR_ORIGINS",
      "https://operator_1.example",
      "operatorOrigins.0",
    ],
    ["PAGES_OPERATOR_ORIGINS", "http://127.0.0.1:8080", "operatorOrigins.0"],
  ] as const)(
    "refuses an entry of %s the headers step would refuse, in both modes",
    (input, value, field) => {
      const overrides = { inputs: { [input]: value } };
      const refused = [`${input}: not-https-origin at ${field}`];
      expect(ownIssues(production(overrides))).toEqual(refused);
      expect(ownIssues(staging(overrides))).toEqual(refused);
    },
  );

  it("refuses loopback http outside a local document, by the validators too", () => {
    const overrides = {
      inputs: { PAGES_GAME_ORIGINS: "http://localhost:5173" },
    };
    expect(production(overrides)).toContain(
      "wrapper document: invalid-game-origins at gameOrigins",
    );
  });

  it("refuses a Wrapper origin the headers step would refuse, in both modes", () => {
    const overrides = {
      inputs: { PAGES_WRAPPER_ORIGIN: "https://wrapper_site.example" },
    };
    const refused = [
      "PAGES_WRAPPER_ORIGIN: not-https-origin at playApiBaseUrl",
    ];
    expect(production(overrides)).toEqual(refused);
    expect(staging(overrides)).toEqual(refused);
  });

  it("accepts origins with a port, and an empty operator list, in both modes", () => {
    const overrides = {
      inputs: {
        PAGES_WRAPPER_ORIGIN: "https://wrapper.example:8443",
        PAGES_GAME_ORIGINS: "https://game.example:8443",
        PAGES_OPERATOR_ORIGINS: "",
      },
    };
    expect(production(overrides)).toEqual([]);
    expect(staging(overrides)).toEqual([]);
  });

  it("names every problem at once, and never a value; staging's mode names the same but the environment", () => {
    const issues = production({
      pins: { environment: "preview" },
      inputs: { PAGES_GAME_ORIGINS: "https://game_1.example" },
    });
    expect(issues).toEqual([
      "PAGES_CHAIN_PINS: not-production at environment",
      "PAGES_GAME_ORIGINS: not-https-origin at gameOrigins.0",
    ]);
    for (const issue of issues) expect(issue).not.toMatch(/example|https?:/u);
    expect(
      staging({
        pins: { environment: "preview" },
        inputs: { PAGES_GAME_ORIGINS: "https://game_1.example" },
      }),
    ).toEqual(issues.slice(1));
  });
});
