// VT-30's harness: the config round of `verify-player-seed-round.ts` recorded in
// a batch (V-46, V-47), and an endpoint that answers by the function called.
// The statements and the head were recorded once with the verify app's own unit
// fixtures (`apps/verify/src/fixtures/batched-rounds.ts`), which e2e cannot
// import: the engine's public development key signed them.

import type { BrowserContext } from "@playwright/test";

import {
  CONFIG_REGISTRY,
  type Json,
  playerSeedBody,
  rec,
  recordAnswer,
  serveRecordEndpoint,
} from "./verify-player-seed-round.ts";

export const ROOT_REGISTRY = "0x3333333333333333333333333333333333333333";

const ROOT =
  "0xd80010229b5f8a0bebcc71918fb4ce9784ddcce6719385e43cc890ec247d9253";
const SEQ = 12;
const LEAF_COUNT = 2;
const POSTED_AT = 1_795_780_000;

const STATEMENTS: readonly Json[] = [
  {
    kind: "created",
    evidence:
      "0xba743acf1c1c44700672475cf0a1ef2442693362061942c441209b23d3d1be7c",
    signature:
      "0x4038d58de66501d2af0fa4888839cfa765c78f4337012020cee2f72315d6a7e921a43be2bcfd9143ba409789382b0bf30f0b599c749c722844bb4c5956593e501b",
  },
  {
    kind: "ready",
    evidence:
      "0x56c20bc46fcfc55f2ab163e19ada299237aedf7ac501635b1b4557b774940909",
    signature:
      "0xdec099f8002186302e3ccd7d8dc42e5f7f43f59b57f6e7bb8fae673f8f1859313bbd2c74c69a555ce3570748598b8cdc5b950964b03bbfae5b512e7a1ed8e4f21b",
  },
  {
    kind: "closed",
    evidence:
      "0x51950da13c5dc22d3e8eb6aae860482975724b1b1bdc63c3cf40178036bc6074",
    signature:
      "0x0ab379347c0d98608a418c74d6a6454aa53b2d549e8cde1c96f717798150e4c06325cb8ae4e9a15098e8d25063a1878e62e0ce9cc0bdabff83f16797f1250f0a1c",
  },
];

const PROOF: Json = {
  kind: "closed",
  log: { chainId: 31_337, verifyingContract: CONFIG_REGISTRY },
  seq: SEQ,
  root: ROOT,
  leafIndex: 0,
  path: [`0x${"5b".repeat(32)}`],
  head: {
    seq: SEQ,
    root: ROOT,
    leafCount: LEAF_COUNT,
    prevHead: `0x${"07".repeat(32)}`,
    closedAt: 1_795_779_000,
    signature:
      "0x950e9a034c59f9c1e5dceab5a0b098ceec7234c2adcd23647a1c1f6e42bd4cee5a73a17497eecfebcf549d363a4a34e29a902ad32bd2281629a37e639bd61a5b1b",
  },
};

const RECORDS: Json = {
  form: "batched",
  statements: STATEMENTS,
  proofs: [PROOF],
  close: {
    payout: { amount: "0", currency: "USD", decimals: 6 },
    expired: false,
    resultHash: `0x${"4e".repeat(32)}`,
    lastActionHash: `0x${"00".repeat(32)}`,
  },
};

/** The round's body with its records, changed by `records`, and `more` fields. */
export const batchedBody = (records: Json = {}, more: Json = {}): Json =>
  playerSeedBody(body => {
    Object.assign(rec(body["playerSeed"]), {
      records: { ...RECORDS, ...records },
    });
    Object.assign(body, more);
  });

/** The statements with the last one carrying the signature of the one before. */
export const FORGED_STATEMENTS: readonly Json[] = [
  ...STATEMENTS.slice(0, 2),
  { ...STATEMENTS[2], signature: STATEMENTS[1]?.["signature"] },
];

const uint = (value: number): string => value.toString(16).padStart(64, "0");
const NO_RECORD = recordAnswer(
  0,
  `0x${"00".repeat(32)}`,
  `0x${"00".repeat(20)}`,
);
const SELECTORS = {
  getRound: "0xdd2be61d",
  rootOf: "0xb7d225a6",
  gameTerms: "0xb24f5dd7",
} as const;

/** Serves an endpoint whose registry holds no round and whose root is posted. */
export const serveBatchedChain = (
  context: BrowserContext,
): ReturnType<typeof serveRecordEndpoint> => {
  const answers: Readonly<Record<string, string>> = {
    [SELECTORS.getRound]: NO_RECORD,
    [SELECTORS.rootOf]: `0x${[SEQ, POSTED_AT, LEAF_COUNT, 0].map(n => uint(n)).join("")}`,
    [SELECTORS.gameTerms]: `0x${"61".repeat(32)}`,
  };
  return serveRecordEndpoint(
    context,
    data => answers[data.slice(0, 10)] ?? "0x",
  );
};
