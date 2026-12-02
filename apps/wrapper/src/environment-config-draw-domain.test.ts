import { describe, expect, it } from "vitest";

import { buildPagesConfigs, type PagesConfigInputs } from "../pages-config.ts";
import {
  type EnvironmentConfig,
  validateEnvironmentConfig,
} from "./environment-config.ts";
import { environmentDocument, SE_ORIGIN } from "./fixtures/environment.ts";

// `drawRegistryDomain` (W-75, RFC-008): optional, under `registryDomain`'s
// rule, in the Wrapper's validator and in the Pages sites' documents. The
// hosts are reserved example names; the addresses are of the fixtures' style.

const DRAW = {
  chainId: 84532,
  verifyingContract: "0xC3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3c3C3",
};

const MAX_SAFE = 2 ** 53 - 1;

/** The malformed values, each refused at the field. */
const MALFORMED: readonly (readonly [string, unknown])[] = [
  ["not an object", "84532"],
  ["null", null],
  ["without a contract", { chainId: 84532 }],
  ["the zero contract", { ...DRAW, verifyingContract: `0x${"0".repeat(40)}` }],
  ["a short contract", { ...DRAW, verifyingContract: "0xc3c3" }],
  ["chain id 0", { ...DRAW, chainId: 0 }],
  ["chain id as text", { ...DRAW, chainId: "84532" }],
  ["chain id above 2^53 - 1", { ...DRAW, chainId: MAX_SAFE + 1 }],
  ["a fractional chain id", { ...DRAW, chainId: 1.5 }],
];

/** The config of an accepted document, or a thrown refusal. */
const accepted = (document: unknown): EnvironmentConfig => {
  const result = validateEnvironmentConfig(document, SE_ORIGIN);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.config;
};

describe("drawRegistryDomain in the Wrapper's validator (W-75)", () => {
  it("is absent from the config when the document has none", () => {
    expect(accepted(environmentDocument())).not.toHaveProperty(
      "drawRegistryDomain",
    );
  });

  it("exposes it typed, its address lowercase, at the 2^53 - 1 bound too", () => {
    const config = accepted(
      environmentDocument({
        drawRegistryDomain: { ...DRAW, chainId: MAX_SAFE },
      }),
    );
    expect(config.drawRegistryDomain).toEqual({
      chainId: BigInt(MAX_SAFE),
      verifyingContract: DRAW.verifyingContract.toLowerCase(),
    });
  });

  it.each(MALFORMED)("refuses one %s, naming the field only", (_, value) => {
    expect(
      validateEnvironmentConfig(
        environmentDocument({ drawRegistryDomain: value }),
        SE_ORIGIN,
      ),
    ).toEqual({
      ok: false,
      issues: [{ code: "invalid-domain", field: "drawRegistryDomain" }],
    });
  });
});

describe("drawRegistryDomain in the Pages sites' documents (W-75)", () => {
  const WRAPPER = "https://wrapper.example";
  const PINS = {
    environment: "preview",
    runtimeSigner: "0x5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e",
    registryDomain: {
      chainId: 31337,
      verifyingContract: "0xd5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5",
    },
    entropyChainKind: { base: "evm" },
    entropyChainId: { base: 8453 },
    minRpcQuorum: 2,
    tipLagMargin: { base: 2 },
  };
  const PAIR = {
    registryDomain: {
      chainId: 127,
      verifyingContract: "0xc4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4c4",
    },
    runtimeSigner: "0x4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f",
  };
  const CURRENT = {
    registryDomain: PINS.registryDomain,
    runtimeSigner: PINS.runtimeSigner,
    drawRegistryDomain: DRAW,
  };

  const inputs = (
    pins: Readonly<Record<string, unknown>>,
  ): PagesConfigInputs => ({
    PAGES_WRAPPER_ORIGIN: WRAPPER,
    PAGES_VERIFIER_ORIGIN: "https://verifier.example",
    PAGES_CHAIN_PINS: JSON.stringify(pins),
    PAGES_RPC_ENDPOINTS: JSON.stringify({
      base: [
        { provider: "p1", url: "https://rpc1.example/base" },
        { provider: "p2", url: "https://rpc2.example/base" },
      ],
    }),
    PAGES_RPC_ORIGINS: "https://rpc1.example https://rpc2.example",
    PAGES_GAME_ORIGINS: "https://game.example",
    PAGES_OPERATOR_ORIGINS: "https://operator.example",
  });

  const issuesOf = (pins: Readonly<Record<string, unknown>>): string => {
    const result = buildPagesConfigs(inputs(pins));
    return result.ok ? "" : result.issues.join("\n");
  };

  /** Both documents, parsed, as the tool writes them, or a thrown refusal. */
  const documents = (
    pins: Readonly<Record<string, unknown>>,
  ): readonly (readonly [string, Record<string, unknown>])[] => {
    const result = buildPagesConfigs(inputs(pins));
    if (!result.ok) throw new Error(result.issues.join("; "));
    return [result.configs.wrapper, result.configs.verifier].map(text => [
      text,
      JSON.parse(text) as Record<string, unknown>,
    ]);
  };

  const withDraw = { ...PINS, drawRegistryDomain: DRAW };

  it("writes it to both documents, right after registryDomain", () => {
    for (const [, document] of documents(withDraw)) {
      const fields = Object.keys(document);
      expect(document["drawRegistryDomain"]).toEqual(DRAW);
      expect(fields[fields.indexOf("registryDomain") + 1]).toBe(
        "drawRegistryDomain",
      );
    }
  });

  it("changes nothing else: without it the documents are byte for byte the same", () => {
    const without = documents(PINS).map(([text]) => text);
    const stripped = documents(withDraw).map(
      ([, { drawRegistryDomain: _, ...rest }]) =>
        `${JSON.stringify(rest, undefined, 2)}\n`,
    );
    expect(stripped).toEqual(without);
  });

  it.each(MALFORMED)("refuses one %s, naming the field only", (_, value) => {
    expect(issuesOf({ ...PINS, drawRegistryDomain: value })).toBe(
      [
        "wrapper document: invalid-domain at drawRegistryDomain",
        "verifier document: invalid-domain at drawRegistryDomain",
      ].join("\n"),
    );
  });

  it("accepts earlier pairs with and without a draw domain", () => {
    expect(
      issuesOf({
        ...withDraw,
        earlierPins: [
          PAIR,
          { ...PAIR, drawRegistryDomain: DRAW },
          // The current pair under another draw domain, or none, is not it.
          { ...CURRENT, drawRegistryDomain: PAIR.registryDomain },
          {
            registryDomain: CURRENT.registryDomain,
            runtimeSigner: PINS.runtimeSigner,
          },
        ],
      }),
    ).toBe("");
  });

  it("does not report the current draw domain's issue against an entry", () => {
    expect(
      issuesOf({
        ...PINS,
        drawRegistryDomain: { chainId: 0 },
        earlierPins: [PAIR],
      }),
    ).not.toContain("earlierPins");
  });

  it.each<[string, Readonly<Record<string, unknown>>, unknown, string]>([
    [
      "the current pair, its draw domain included",
      withDraw,
      [CURRENT],
      "earlierPins entry 0 is the current pair",
    ],
    [
      "the current pair with its draw domain in another case",
      withDraw,
      [
        {
          ...CURRENT,
          drawRegistryDomain: {
            ...DRAW,
            verifyingContract: DRAW.verifyingContract.toLowerCase(),
          },
        },
      ],
      "earlierPins entry 0 is the current pair",
    ],
    [
      "a repeated pair with a draw domain",
      PINS,
      [
        { ...PAIR, drawRegistryDomain: DRAW },
        { ...PAIR, drawRegistryDomain: DRAW },
      ],
      "earlierPins entry 1 repeats another entry",
    ],
    [
      "a draw domain with another field",
      PINS,
      [{ ...PAIR, drawRegistryDomain: { ...DRAW, name: "SuperEngine" } }],
      "earlierPins entry 0 is not exactly",
    ],
    [
      "a draw domain that is not an object",
      PINS,
      [{ ...PAIR, drawRegistryDomain: null }],
      "earlierPins entry 0 is not exactly",
    ],
    [
      "the zero draw contract",
      PINS,
      [
        {
          ...PAIR,
          drawRegistryDomain: {
            ...DRAW,
            verifyingContract: `0x${"0".repeat(40)}`,
          },
        },
      ],
      "earlierPins entry 0: invalid-domain at drawRegistryDomain",
    ],
    [
      "a draw chain id above 2^53 - 1",
      PINS,
      [{ ...PAIR, drawRegistryDomain: { ...DRAW, chainId: MAX_SAFE + 1 } }],
      "earlierPins entry 0: invalid-domain at drawRegistryDomain",
    ],
  ])("refuses %s in earlierPins", (_, pins, earlierPins, expected) => {
    expect(issuesOf({ ...pins, earlierPins })).toContain(
      `PAGES_CHAIN_PINS: ${expected}`,
    );
  });
});
