// V-3: the environment configuration document, validated by the page with the
// Wrapper's rules (the same document, the same schema) before anything else is
// read. One refusal per issue code; an issue names a field, never a value.

import { describe, expect, it } from "vitest";

import { CONFIG_FIELDS, type ConfigIssue } from "./environment-config.ts";
import {
  accepted,
  codes,
  environmentDocument,
  issues,
  OWN_ORIGIN,
} from "./fixtures/environment.ts";

describe("a valid document", () => {
  it("is accepted, typed, and frozen", () => {
    const config = accepted(environmentDocument());
    expect(config).toEqual({
      environment: "production",
      runtimeSigner: "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc",
      registryDomain: {
        chainId: 31337n,
        verifyingContract: "0x5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e",
      },
      earlierPins: [],
      verifyBaseUrl: "https://se.example/verify",
      verifyApiBaseUrl: "https://se.example/verify/v1",
    });
    expect(Object.isFrozen(config)).toBe(true);
  });

  it("knows the Wrapper's fields and earlierPins, and only them", () => {
    // `autoplay` (RFC-005) and the wallet delegation's two fields (W-62,
    // W-63) are validated by the Wrapper's rules, and not used; nor, yet, is
    // the optional `drawRegistryDomain` (W-75); `recordEndpoint` (V-40)
    // is read.
    const fields = [...Object.keys(environmentDocument()), "earlierPins"];
    expect(new Set(CONFIG_FIELDS)).toEqual(
      new Set([
        ...fields,
        "drawRegistryDomain",
        "recordEndpoint",
        "autoplay",
        "signingPageOrigin",
        "acceptPendingNotices",
      ]),
    );
  });

  it.each([
    "rpcEndpoints",
    "entropyChainKind",
    "entropyChainId",
    "minRpcQuorum",
    "tipLagMargin",
  ])("refuses the removed entropy field %s as an unknown field", field => {
    expect(issues(environmentDocument({ [field]: {} }))).toEqual([
      { code: "unknown-field", field },
    ]);
  });
});

describe("one refusal per issue code", () => {
  it.each<[string, Record<string, unknown>, ConfigIssue]>([
    [
      "an unknown field",
      { telemetryUrl: "https://collector.example" },
      { code: "unknown-field", field: "telemetryUrl" },
    ],
    [
      "an unknown environment",
      { environment: "staging" },
      { code: "invalid-environment", field: "environment" },
    ],
    [
      "the zero signer",
      { runtimeSigner: `0x${"0".repeat(40)}` },
      { code: "invalid-signer", field: "runtimeSigner" },
    ],
    [
      "a domain without a chain id",
      {
        registryDomain: {
          verifyingContract: "0x5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e",
        },
      },
      { code: "invalid-domain", field: "registryDomain" },
    ],
    [
      "a play API base without /play/v1",
      { playApiBaseUrl: "https://se.example/play" },
      { code: "invalid-play-api-base", field: "playApiBaseUrl" },
    ],
    [
      "a verify base with a query",
      { verifyBaseUrl: "https://se.example/verify?x=1" },
      { code: "invalid-verify-base", field: "verifyBaseUrl" },
    ],
    [
      "a verify API base without /verify/v1",
      { verifyApiBaseUrl: "https://se.example/verify" },
      { code: "invalid-verify-api-base", field: "verifyApiBaseUrl" },
    ],
    [
      "no game origin",
      { gameOrigins: [] },
      { code: "invalid-game-origins", field: "gameOrigins" },
    ],
    [
      "an operator origin with a path",
      { operatorOrigins: ["https://operator.example/lobby"] },
      { code: "invalid-operator-origins", field: "operatorOrigins" },
    ],
    [
      "an operator origin that is a game origin",
      { operatorOrigins: ["https://game.example"] },
      { code: "overlapping-origins", field: "operatorOrigins" },
    ],
    [
      "the page's own origin as a game origin",
      { gameOrigins: [OWN_ORIGIN] },
      { code: "overlapping-origins", field: "gameOrigins" },
    ],
  ])("refuses %s", (_, overrides, issue) => {
    expect(issues(environmentDocument(overrides))).toEqual([issue]);
  });
});

describe("the verify API base (D-4)", () => {
  it("is required, never derived or defaulted", () => {
    const document = environmentDocument();
    delete document["verifyApiBaseUrl"];
    expect(codes(document)).toEqual(["invalid-verify-api-base"]);
  });

  it.each([
    ["a trailing slash", "https://se.example/verify/v1/"],
    ["credentials", "https://user:pw@se.example/verify/v1"],
    ["a fragment", "https://se.example/verify/v1#x"],
    ["plain http on a public host", "http://se.example/verify/v1"],
    ["not written as the parser writes it", "HTTPS://se.example/verify/v1"],
  ])("refuses %s", (_, value) => {
    expect(codes(environmentDocument({ verifyApiBaseUrl: value }))).toEqual([
      "invalid-verify-api-base",
    ]);
  });

  it.each([
    ["https://se.example/verify/v1", OWN_ORIGIN],
    ["https://se.example/api/verify/v1", OWN_ORIGIN],
  ])("accepts %s on the page's own origin %s (V-3a)", (value, ownOrigin) => {
    expect(
      accepted(environmentDocument({ verifyApiBaseUrl: value }), ownOrigin)
        .verifyApiBaseUrl,
    ).toBe(value);
  });

  it.each([
    ["another host", "https://verify-api.example/verify/v1", OWN_ORIGIN],
    ["a subdomain", "https://api.se.example/verify/v1", OWN_ORIGIN],
    [
      "another scheme",
      "http://localhost:8080/verify/v1",
      "https://localhost:8080",
    ],
    ["another port", "https://se.example:8443/verify/v1", OWN_ORIGIN],
  ])("refuses %s than the page's own origin (V-3a)", (_, value, ownOrigin) => {
    expect(
      issues(environmentDocument({ verifyApiBaseUrl: value }), ownOrigin),
    ).toEqual([{ code: "invalid-verify-api-base", field: "verifyApiBaseUrl" }]);
  });
});

describe("a document that is not an object", () => {
  it.each([null, [], "text", 1])("reports every required field: %j", value => {
    expect(codes(value)).toEqual(
      expect.arrayContaining([
        "invalid-environment",
        "invalid-signer",
        "invalid-domain",
        "invalid-play-api-base",
        "invalid-verify-base",
        "invalid-verify-api-base",
        "invalid-game-origins",
        "invalid-operator-origins",
      ]),
    );
  });
});

describe("issues", () => {
  it("name a field, never a value", () => {
    const withCredentials = "https://user:pw-text@se.example/verify/v1";
    const found = issues(
      environmentDocument({ verifyApiBaseUrl: withCredentials }),
    );
    expect(JSON.stringify(found)).not.toContain("pw-text");
  });
});

describe("the Wrapper's autoplay, validated and not used (V-3, W-61)", () => {
  const rule = { counts: [10], minIntervalMs: 2500 };

  it("accepts a rule per listed operator, and a required loss limit", () => {
    const config = accepted(
      environmentDocument({
        autoplay: {
          ...rule,
          requireLossLimit: true,
          operators: {
            "https://operator.example": { ...rule, requireLossLimit: false },
          },
        },
      }),
    );
    expect(config).not.toHaveProperty("autoplay");
    expect(
      issues(
        environmentDocument({
          autoplay: {
            ...rule,
            operators: { "https://operator.example": false },
          },
        }),
      ),
    ).toEqual([]);
  });

  it.each<[string, Record<string, unknown>]>([
    ["an unlisted operator", { "https://other.example": false }],
    ["a key not in serialized form", { "https://OPERATOR.example": false }],
    ["an operator set to true", { "https://operator.example": true }],
    [
      "an operator's rule out of bounds",
      { "https://operator.example": { counts: [10], minIntervalMs: -1 } },
    ],
  ])("refuses %s, naming the field only", (_, operators) => {
    expect(
      issues(environmentDocument({ autoplay: { ...rule, operators } })),
    ).toEqual([{ code: "invalid-autoplay", field: "autoplay" }]);
  });

  it("refuses a requireLossLimit that is not a boolean", () => {
    expect(
      codes(
        environmentDocument({ autoplay: { ...rule, requireLossLimit: 1 } }),
      ),
    ).toEqual(["invalid-autoplay"]);
  });
});
