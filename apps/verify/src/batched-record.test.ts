// VT-29: check 20 of a batched record (V-46, V-47): a pass, which contract calls
// it makes, and that the chain decides which form is read.

import { describe, expect, it } from "vitest";

import {
  chain,
  POSTED_AT,
  proofWith,
  ROOT_REGISTRY,
  rootAnswer,
} from "./fixtures/batched-records.ts";
import {
  batchedBookRound,
  batchedConfig,
  batchedConfigRound,
  bookHashes,
  bookRecords,
  check20,
  configChain,
  configRecords,
  failed,
} from "./fixtures/batched-rounds.ts";
import { CONFIG_REGISTRY, DRAW_REGISTRY } from "./fixtures/player-seed-case.ts";
import { after, drawAnswer, inside, NONE } from "./fixtures/record-rpc.ts";
import { RECORDS } from "./messages-records.ts";
import { formatTime } from "./status-format.ts";

describe("a batched record whose root is on chain (V-47)", () => {
  it("passes a closed config round, with three calls", async () => {
    const net = configChain();
    const result = await check20(batchedConfigRound(), net);
    expect(failed(result)).toEqual([]);
    expect(result.status).toBe("matches");
    expect(net.asked.map(({ name, to }) => [name, to])).toEqual([
      ["getRound", CONFIG_REGISTRY],
      ["rootOf", ROOT_REGISTRY],
      ["gameTerms", CONFIG_REGISTRY],
    ]);
    expect(result.details).toEqual([
      { label: "record", value: "closed, in batch 12" },
      { label: RECORDS.leafIndex, value: "0 of 2" },
      {
        label: "batch on chain since",
        value: formatTime(new Date(POSTED_AT * 1000)),
      },
    ]);
  });

  it("passes a closed book round, with two calls", async () => {
    const net = chain();
    const result = await check20(await batchedBookRound(), net);
    expect(result.status).toBe("matches");
    expect(net.asked.map(({ name }) => name)).toEqual(["getRound", "rootOf"]);
    expect(net.asked[1]?.data.slice(10, 74)).toBe(
      DRAW_REGISTRY.slice(2).padStart(64, "0"),
    );
  });

  it("passes late too: the window is for a record that is missing", async () => {
    const result = await check20(batchedConfigRound(), configChain(), {
      now: after + 1e10,
    });
    expect(result.status).toBe("matches");
  });

  it("shows the leaf's index and the root's transaction, and proves neither", async () => {
    const rootTransaction = `0x${"cd".repeat(32)}`;
    const result = await check20(
      batchedConfigRound(
        proofWith(configRecords(), { leafIndex: 1, rootTransaction }),
      ),
    );
    expect(result.status).toBe("matches");
    expect(result.details).toContainEqual({
      label: "root transaction",
      value: rootTransaction,
    });
    expect(result.details).toContainEqual({
      label: RECORDS.leafIndex,
      value: "1 of 2",
    });
  });
});

describe("the chain decides the form (V-46)", () => {
  it("fails a batched round the registry holds, in any status and with the right hash", async () => {
    const { created, closed } = await bookHashes();
    const evidence = await batchedBookRound();
    const answers = [
      drawAnswer(1, 1_800_000_000, created),
      drawAnswer(2, 0, closed),
      drawAnswer(3, 0, created),
    ];
    for (const getRound of answers) {
      const net = chain({ getRound });
      // oxlint-disable-next-line no-await-in-loop -- one status after the other
      const result = await check20(evidence, net);
      expect(failed(result)).toEqual(["record status"]);
      expect(net.asked).toHaveLength(1);
    }
  });

  it("reads a per_round body as before, whatever statements it serves", async () => {
    const { closed } = await bookHashes();
    const evidence = await batchedBookRound({
      ...(await bookRecords()),
      form: "per_round",
      proofs: [],
    });
    const held = chain({ getRound: drawAnswer(2, 0, closed) });
    expect((await check20(evidence, held)).status).toBe("matches");
    const other = chain({ getRound: drawAnswer(2, 0, `0x${"ab".repeat(32)}`) });
    expect((await check20(evidence, other)).status).toBe("mismatch");
  });

  it("fails a round served as per_round that the registry never got", async () => {
    const evidence = await batchedBookRound({
      ...(await bookRecords()),
      form: "per_round",
    });
    const net = chain();
    expect((await check20(evidence, net, { now: after })).status).toBe(
      "mismatch",
    );
    expect((await check20(evidence, net)).note).toMatch(
      /^Record not written yet/u,
    );
    expect(net.asked.map(({ name }) => name)).toEqual(["getRound", "getRound"]);
  });

  it.each([
    ["getRound", { getRound: undefined }],
    ["rootOf", { rootOf: undefined }],
    ["gameTerms", { gameTerms: undefined }],
    ["a rootOf answer of another shape", { rootOf: NONE }],
    ["a rootOf answer of zero seq and other fields", { rootOf: rootAnswer(0) }],
    ["a gameTerms answer of another shape", { gameTerms: "0x" }],
  ])(
    "is not checked, never a pass, with no answer to %s",
    async (_, answers) => {
      for (const now of [inside, after]) {
        // oxlint-disable-next-line no-await-in-loop -- two clocks, one after the other
        const result = await check20(
          batchedConfigRound(),
          configChain(answers),
          {
            now,
          },
        );
        expect(result.status).toBe("not-checked");
        expect(result.note).toMatch(/^Record not checked/u);
      }
    },
  );

  it("is not checked without the root registry's address, and does not guess one", async () => {
    const net = configChain();
    const result = await check20(batchedConfigRound(), net, {
      config: batchedConfig({ recordRootRegistry: undefined }),
      now: after,
    });
    expect(result.status).toBe("not-checked");
    expect(result.note).toContain(RECORDS.noRegistry);
    expect(net.asked.map(({ name }) => name)).toEqual(["getRound"]);
  });

  it("is not checked with no record endpoint or one on another chain", async () => {
    for (const recordEndpoint of [
      undefined,
      { url: "https://record.example/rpc", chainId: 1 },
    ]) {
      const net = configChain();
      // oxlint-disable-next-line no-await-in-loop -- two configurations, one after the other
      const result = await check20(batchedConfigRound(), net, {
        config: batchedConfig({ recordEndpoint }),
      });
      expect(result.status).toBe("not-checked");
      expect(net.asked).toEqual([]);
    }
  });
});
