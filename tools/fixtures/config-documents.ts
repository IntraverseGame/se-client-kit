// One shared set of environment configuration documents (V-3: the verify page
// and the Wrapper read the same document with the same schema). Each is run
// through both validators by `tools/config-parity.test.ts`. The hosts are
// reserved example names; the addresses are the signing vectors' public
// development values.

export const OWN_ORIGIN = "https://se.example";

/** The own origin of the local documents, a loopback host. */
export const LOCAL_ORIGIN = "http://localhost:8080";

/** The entropy source of `configDocument()`. */
export const SOURCE = "ethereum:block";

/** `count` endpoints, providers `p1` to `p<count>`. */
export const endpoints = (count: number): { provider: string; url: string }[] =>
  Array.from({ length: count }, (_, i) => ({
    provider: `p${i + 1}`,
    url: `https://rpc${i + 1}.example/eth`,
  }));

/** A valid production document, with `overrides` (`undefined` drops a field). */
export const configDocument = (
  overrides: Readonly<Record<string, unknown>> = {},
): Record<string, unknown> => {
  const document: Record<string, unknown> = {
    environment: "production",
    playApiBaseUrl: `${OWN_ORIGIN}/play/v1`,
    verifyBaseUrl: `${OWN_ORIGIN}/verify`,
    verifyApiBaseUrl: `${OWN_ORIGIN}/verify/v1`,
    runtimeSigner: "0x3c44cdddb6a900fa2b585dd299e03d12fa4293bc",
    registryDomain: {
      chainId: 31337,
      verifyingContract: "0x5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e5e",
    },
    rpcEndpoints: { [SOURCE]: endpoints(2) },
    entropyChainKind: { [SOURCE]: "evm" },
    entropyChainId: { [SOURCE]: 1 },
    minRpcQuorum: 2,
    tipLagMargin: { [SOURCE]: 2 },
    gameOrigins: ["https://game.example"],
    operatorOrigins: ["https://operator.example"],
    ...overrides,
  };
  for (const [key, value] of Object.entries(overrides)) {
    if (value === undefined) delete document[key];
  }
  return document;
};

/** An earlier pair of `configDocument()`'s, by its values and no other. */
export const EARLIER_PAIR = {
  registryDomain: {
    chainId: 127,
    verifyingContract: "0xd5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5d5",
  },
  runtimeSigner: "0x4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f",
};

export const CURRENT_PAIR = {
  registryDomain: configDocument()["registryDomain"],
  runtimeSigner: configDocument()["runtimeSigner"],
};

export const VALID_EARLIER_PINS: readonly unknown[] = [EARLIER_PAIR];

/**
 * `earlierPins` values for the verify page's validator and the Pages tool,
 * which spell the rule apart; a name starting "valid" is accepted by both.
 */
export const EARLIER_PINS_CASES: readonly {
  readonly name: string;
  readonly earlierPins: unknown;
}[] = [
  { name: "valid, empty", earlierPins: [] },
  { name: "valid, one pair", earlierPins: VALID_EARLIER_PINS },
  {
    name: "valid, a mixed-case address",
    earlierPins: [
      {
        ...EARLIER_PAIR,
        runtimeSigner: "0x4F4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4f4F",
      },
    ],
  },
  {
    name: "valid, the current domain with an earlier signer",
    earlierPins: [
      { ...CURRENT_PAIR, runtimeSigner: EARLIER_PAIR.runtimeSigner },
    ],
  },
  { name: "not a list", earlierPins: {} },
  { name: "null", earlierPins: null },
  { name: "an entry that is text", earlierPins: ["text"] },
  {
    name: "an entry with an end time",
    earlierPins: [{ ...EARLIER_PAIR, end: 1 }],
  },
  {
    name: "an entry without a signer",
    earlierPins: [{ registryDomain: EARLIER_PAIR.registryDomain }],
  },
  {
    name: "the zero signer",
    earlierPins: [{ ...EARLIER_PAIR, runtimeSigner: `0x${"0".repeat(40)}` }],
  },
  {
    name: "a chain id as text",
    earlierPins: [
      {
        ...EARLIER_PAIR,
        registryDomain: { ...EARLIER_PAIR.registryDomain, chainId: "127" },
      },
    ],
  },
  {
    name: "a domain with another field",
    earlierPins: [
      {
        ...EARLIER_PAIR,
        registryDomain: { ...EARLIER_PAIR.registryDomain, name: "x" },
      },
    ],
  },
  { name: "the current pair", earlierPins: [CURRENT_PAIR] },
  { name: "a repeated pair", earlierPins: [EARLIER_PAIR, EARLIER_PAIR] },
];

/** One shared case: a named document, for a page at `ownOrigin`. */
export type ConfigCase = {
  readonly name: string;
  readonly document: unknown;
  readonly ownOrigin: string;
};

/**
 * Named documents, valid and not, each for a page at its own origin when one is
 * given, else at `OWN_ORIGIN`.
 */
const DOCUMENTS: readonly (readonly [string, unknown, string?])[] = [
  ["valid production", configDocument()],
  [
    "valid local, one loopback node, quorum 1",
    configDocument({
      environment: "local",
      playApiBaseUrl: "http://localhost:8080/play/v1",
      verifyBaseUrl: "http://localhost:8080/verify",
      verifyApiBaseUrl: `${LOCAL_ORIGIN}/verify/v1`,
      rpcEndpoints: {
        [SOURCE]: [{ provider: "anvil", url: "http://127.0.0.1:8545" }],
      },
      minRpcQuorum: 1,
    }),
    LOCAL_ORIGIN,
  ],
  ["valid, minRpcQuorum absent", configDocument({ minRpcQuorum: undefined })],
  ["valid, no operator origins", configDocument({ operatorOrigins: [] })],
  ["not an object", "text"],
  ["null", null],
  ["an unknown field", configDocument({ extra: 1 })],
  ["environment unknown", configDocument({ environment: "staging" })],
  [
    "runtimeSigner the zero address",
    configDocument({ runtimeSigner: `0x${"0".repeat(40)}` }),
  ],
  [
    "registryDomain without a contract",
    configDocument({ registryDomain: { chainId: 31337 } }),
  ],
  ["minRpcQuorum 0", configDocument({ minRpcQuorum: 0 })],
  ["production with quorum 1", configDocument({ minRpcQuorum: 1 })],
  ["quorum above the endpoints", configDocument({ minRpcQuorum: 3 })],
  ["no endpoints", configDocument({ rpcEndpoints: {} })],
  [
    "endpoint over plain http on a public host",
    configDocument({
      rpcEndpoints: {
        [SOURCE]: [
          endpoints(1)[0],
          { provider: "p2", url: "http://rpc2.example/eth" },
        ],
      },
    }),
  ],
  [
    "two endpoints of one provider",
    configDocument({
      rpcEndpoints: {
        [SOURCE]: [
          { provider: "p1", url: "https://rpc1.example/eth" },
          { provider: "P1", url: "https://rpc2.example/eth" },
        ],
      },
    }),
  ],
  ["entropyChainId missing a source", configDocument({ entropyChainId: {} })],
  ["entropyChainId 0", configDocument({ entropyChainId: { [SOURCE]: 0 } })],
  [
    "tipLagMargin for an unknown source",
    configDocument({ tipLagMargin: { [SOURCE]: 2, other: 1 } }),
  ],
  [
    "playApiBaseUrl without /play/v1",
    configDocument({ playApiBaseUrl: `${OWN_ORIGIN}/api` }),
  ],
  [
    "playApiBaseUrl with a query",
    configDocument({ playApiBaseUrl: `${OWN_ORIGIN}/play/v1?a=1` }),
  ],
  ["verifyBaseUrl not a URL", configDocument({ verifyBaseUrl: "verify" })],
  ["verifyApiBaseUrl absent", configDocument({ verifyApiBaseUrl: undefined })],
  [
    "verifyApiBaseUrl with a trailing slash",
    configDocument({ verifyApiBaseUrl: `${OWN_ORIGIN}/verify/v1/` }),
  ],
  [
    "verifyApiBaseUrl over http on a public host",
    configDocument({ verifyApiBaseUrl: "http://se.example/verify/v1" }),
  ],
  [
    "verifyApiBaseUrl on another host",
    configDocument({
      verifyApiBaseUrl: "https://verify-api.example/verify/v1",
    }),
  ],
  [
    "verifyApiBaseUrl on another scheme",
    configDocument({ verifyApiBaseUrl: `${LOCAL_ORIGIN}/verify/v1` }),
    "https://localhost:8080",
  ],
  [
    "verifyApiBaseUrl on another port",
    configDocument({ verifyApiBaseUrl: "https://se.example:8443/verify/v1" }),
  ],
  ["no game origins", configDocument({ gameOrigins: [] })],
  [
    "a game origin with a path",
    configDocument({ gameOrigins: ["https://game.example/x"] }),
  ],
  ["the own origin as a game", configDocument({ gameOrigins: [OWN_ORIGIN] })],
  [
    "an origin both operator and game",
    configDocument({ operatorOrigins: ["https://game.example"] }),
  ],
  // RFC-005: the optional `autoplay` field, judged alike (V-3).
  [
    "valid, autoplay turned on",
    configDocument({
      autoplay: { counts: [10, 25, 50, 100], minIntervalMs: 2500 },
    }),
  ],
  [
    "valid, autoplay at its bounds",
    configDocument({
      autoplay: { counts: [1, 2, 3, 4, 5, 6, 7, 1000], minIntervalMs: 0 },
    }),
  ],
  ...(
    [
      ["not an object", [10]],
      ["no counts", { minIntervalMs: 2500 }],
      ["an extra field", { counts: [10], minIntervalMs: 2500, turbo: true }],
      ["no count", { counts: [], minIntervalMs: 2500 }],
      [
        "nine counts",
        { counts: [1, 2, 3, 4, 5, 6, 7, 8, 9], minIntervalMs: 0 },
      ],
      ["a count of 0", { counts: [0, 10], minIntervalMs: 2500 }],
      ["a count over 1000", { counts: [1001], minIntervalMs: 2500 }],
      ["a fractional count", { counts: [2.5], minIntervalMs: 2500 }],
      ["a count as text", { counts: ["10"], minIntervalMs: 2500 }],
      ["counts not ascending", { counts: [25, 10], minIntervalMs: 2500 }],
      ["a repeated count", { counts: [10, 10], minIntervalMs: 2500 }],
      ["a negative interval", { counts: [10], minIntervalMs: -1 }],
      ["an interval over 600 000", { counts: [10], minIntervalMs: 600_001 }],
      ["a fractional interval", { counts: [10], minIntervalMs: 2.5 }],
      ["a null value", null],
    ] as const
  ).map(([name, autoplay]): readonly [string, unknown] => [
    `autoplay with ${name}`,
    configDocument({ autoplay }),
  ]),
];

/** The shared cases that both validators must judge alike. */
export const CONFIG_DOCUMENTS: readonly ConfigCase[] = DOCUMENTS.map(
  ([name, document, ownOrigin = OWN_ORIGIN]) => ({ name, document, ownOrigin }),
);
