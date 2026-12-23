// VT-29: what an engine that serves false records can and cannot do (V-46,
// V-47): each forgery fails, with the chain or without it.

import { createSigner } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import {
  chain,
  proofOf,
  recordsOf,
  statementOf,
} from "./fixtures/batched-records.ts";
import {
  batchedBookRound,
  batchedConfig,
  batchedConfigRound,
  bookHashes,
  bookRecords,
  check20,
  CLOSE,
  configChain,
  configHashes,
  configRecords,
  failed,
} from "./fixtures/batched-rounds.ts";
import {
  CONFIG_REGISTRY,
  DRAW_REGISTRY,
  seedCase,
} from "./fixtures/player-seed-case.ts";
import { asRecord } from "./fixtures/verify-body.ts";

const { created, ready, closed, round } = configHashes();
const { domain } = seedCase("config");
const input = { domain, round, hashes: { created, ready, closed } };
const OTHER_KEY = createSigner({
  random: length => new Uint8Array(length).fill(9),
});
const WRONG = `0x${"ee".repeat(32)}` as const;

const proof = (
  change: Record<string, unknown> = {},
  signedHead: Record<string, unknown> = {},
): Record<string, unknown> => ({
  ...proofOf(input, "closed", closed, signedHead),
  ...change,
});
const withProof = (served: unknown): Record<string, unknown> =>
  configRecords({ extra: { proofs: [served] } });
const statement = (kind: string, evidence: `0x${string}`) =>
  statementOf(input, kind, evidence);
const withStatements = (...statements: unknown[]): Record<string, unknown> =>
  configRecords({ extra: { statements } });

const forgeries: readonly (readonly [string, unknown, readonly string[]])[] = [
  [
    "a statement signed by another key",
    configRecords({ key: OTHER_KEY }),
    [
      "created statement signature",
      "ready statement signature",
      "closed statement signature",
    ],
  ],
  [
    "a statement of another format version",
    configRecords({ version: 2 }),
    [
      "created statement signature",
      "ready statement signature",
      "closed statement signature",
    ],
  ],
  [
    "a statement of another round",
    withStatements(
      statement("created", created),
      statement("ready", ready),
      statementOf({ ...input, round: WRONG }, "closed", closed),
    ),
    ["closed statement signature"],
  ],
  [
    "a signed statement over another hash",
    configRecords({ hashes: { created, ready, closed: WRONG } }),
    ["closed evidence hash"],
  ],
  [
    "an earlier statement over another hash",
    withStatements(
      statement("created", WRONG),
      statement("ready", ready),
      statement("closed", closed),
    ),
    ["created evidence hash"],
  ],
  [
    "a close of another payout",
    configRecords({
      extra: {
        close: {
          ...CLOSE,
          payout: { amount: "1", currency: "USD", decimals: 6 },
        },
      },
    }),
    ["closed evidence hash"],
  ],
  [
    "a head signed by another key",
    configRecords({ headKey: OTHER_KEY }),
    ["closed batch head signature"],
  ],
  [
    "a head changed after it was signed",
    withProof(
      proof({ head: Object.assign({}, proof()["head"], { closedAt: 5 }) }),
    ),
    ["closed batch head signature"],
  ],
  [
    "a proof of another position than its head's",
    withProof(proof({ seq: 13 })),
    ["closed proof, seq"],
  ],
  [
    "a path that leads to another root",
    withProof(proof({ path: [WRONG] })),
    ["closed proof, path"],
  ],
  [
    "a leaf index outside the batch",
    withProof(proof({ leafIndex: 2 })),
    ["closed proof, leafIndex"],
  ],
  [
    "a path in a batch of one record",
    withProof(proof({}, { leafCount: 1 })),
    ["closed proof, path length"],
  ],
  ["no path", withProof(proof({ path: [] })), ["closed proof, path"]],
  [
    "a root that is not the head's",
    withProof(proof({ root: WRONG })),
    ["closed proof, root", "closed proof, path"],
  ],
  [
    "a proof of another registry's log",
    withProof(
      proof({ log: { chainId: 31337, verifyingContract: DRAW_REGISTRY } }),
    ),
    ["closed proof, log"],
  ],
  [
    "a proof of another chain's log",
    withProof(
      proof({ log: { chainId: 1, verifyingContract: CONFIG_REGISTRY } }),
    ),
    ["closed proof, log"],
  ],
  [
    "a proof with no statement",
    configRecords({
      extra: {
        statements: [statement("created", created), statement("ready", ready)],
      },
    }),
    ["closed proof, path"],
  ],
  [
    "two statements of one kind",
    withStatements(
      statement("created", created),
      statement("closed", closed),
      statement("closed", closed),
    ),
    ["records"],
  ],
  [
    "a cancel beside a lost round",
    withStatements(
      statement("created", created),
      statement("ready", ready),
      statement("closed", closed),
      statement("canceled", created),
    ),
    ["record kind"],
  ],
  [
    "a closed statement without its values",
    configRecords({ extra: { close: undefined } }),
    ["records.close"],
  ],
  [
    "a closed statement whose values are a book round's",
    configRecords({
      extra: {
        close: { payout: CLOSE["payout"], resultHash: CLOSE["resultHash"] },
      },
    }),
    ["records.close"],
  ],
];

describe("a false record fails (V-47, items 1 to 3)", () => {
  it.each(forgeries)("%s", async (_, records, names) => {
    const net = configChain();
    const result = await check20(batchedConfigRound(records), net);
    expect(failed(result)).toEqual(names);
    expect(result.status).toBe("mismatch");
    expect(net.asked.map(({ name }) => name)).toEqual(["getRound"]);
  });

  it.each(forgeries)(
    "%s, with no answer of the chain",
    async (_, records, names) => {
      const silent = await check20(
        batchedConfigRound(records),
        configChain({ getRound: undefined }),
      );
      expect(failed(silent)).toEqual(names);
      const unset = await check20(batchedConfigRound(records), configChain(), {
        config: batchedConfig({ recordEndpoint: undefined }),
      });
      expect(failed(unset)).toEqual(names);
    },
  );

  it("a ready statement of a book round", async () => {
    const book = await bookHashes();
    const records = recordsOf({
      domain: seedCase("book").domain,
      round: book.round,
      hashes: { created: book.created, ready, closed: book.closed },
    });
    const result = await check20(await batchedBookRound(records), chain());
    expect(failed(result)).toEqual(["record kind"]);
  });

  it.each([
    [
      "payout",
      { payout: { amount: "1", currency: "USD", decimals: 6 } },
      ["records.close, payout"],
    ],
    ["result hash", { resultHash: WRONG }, ["records.close, resultHash"]],
  ])("a book round's served close of another %s", async (_, change, names) => {
    const records = await bookRecords();
    const close = { ...asRecord(records["close"]), ...change };
    const result = await check20(
      await batchedBookRound({ ...records, close }),
      chain(),
    );
    expect(failed(result)).toEqual(names);
  });

  it("a closed statement of a cancelled round", async () => {
    const result = await check20(
      batchedConfigRound(configRecords(), body => {
        Object.assign(body, { status: "canceled" });
      }),
    );
    expect(failed(result)).toContain("record kind");
  });
});
