// VT-23: the contract record (V-39, D-11): the hand-written call and answer
// against recorded fixtures, and check 20's every outcome.

import { keccak256 } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { checkRecord } from "./contract-record.ts";
import {
  DRAW_REGISTRY,
  RECORD_URL,
  SEED_ROUND_ID,
} from "./fixtures/player-seed-case.ts";
import { seedConfig } from "./fixtures/player-seed-config.ts";
import { seededBookEvidence } from "./fixtures/player-seed-round.ts";
import {
  after,
  clock,
  drawAnswer,
  inside,
  NONE,
  RECEIVED,
  type Rpc,
  rpc,
  word,
} from "./fixtures/record-rpc.ts";
import { bytesFromHash, hashFromBytes } from "./hex.ts";
import { factsOf } from "./player-seed-facts.ts";
import { getRoundCalldata } from "./record-codec.ts";

const check = async (
  net: Rpc,
  now: number,
  options: {
    mutate?: Parameters<typeof seededBookEvidence>[0];
    config?: ReturnType<typeof seedConfig>;
  } = {},
) => {
  const evidence = await seededBookEvidence(options.mutate);
  const facts = factsOf(
    options.config ?? seedConfig(),
    evidence,
    SEED_ROUND_ID,
  );
  const result = await checkRecord(
    { fetch: net.fetch, clock, now: () => now },
    facts,
  );
  return { result, facts, evidence };
};

/**
 * What the closed record of the fixture round must hold, built by hand:
 * `keccak256(abi.encode(created, drawnIndex, payout, resultHash))`.
 */
const closedHash = async () => {
  const { facts, evidence } = await check(rpc(NONE), inside);
  const words = [
    facts.record?.hash as string,
    `0x${word(evidence.book?.drawn?.index ?? -1n)}`,
    `0x${word(evidence.payout?.value ?? -1n)}`,
    evidence.book?.resultHash as string,
  ];
  return hashFromBytes(
    keccak256(
      bytesFromHash(`0x${words.map(w => w.slice(2)).join("")}`) as Uint8Array,
    ),
  );
};

describe("check 20 (V-39)", () => {
  it("asks the registry the commitment's domain names, once, for the round", async () => {
    const net = rpc(NONE);
    const { facts } = await check(net, inside);
    expect(net.calls).toEqual([
      {
        url: RECORD_URL,
        body: {
          jsonrpc: "2.0",
          id: 1,
          method: "eth_call",
          params: [
            {
              to: DRAW_REGISTRY,
              data: getRoundCalldata(facts.commitment?.round as string),
            },
            "latest",
          ],
        },
      },
    ]);
  });

  it("passes when the closed record holds the hash built from the evidence", async () => {
    const hash = await closedHash();
    const { result } = await check(rpc(drawAnswer(2, 0, hash)), inside);
    expect(result.status).toBe("matches");
    expect(result.details).toEqual([
      { label: "record status", value: "Closed" },
    ]);
  });

  it("passes a created record against the opening record's hash", async () => {
    const { facts } = await check(rpc(NONE), inside);
    const created = facts.record?.hash as string;
    const { result } = await check(
      rpc(drawAnswer(1, 1_800_000_000, created)),
      inside,
    );
    expect(result.status).toBe("matches");
  });

  it("fails a record whose hash differs, with both values", async () => {
    const other = `0x${"ab".repeat(32)}`;
    const { result } = await check(rpc(drawAnswer(2, 0, other)), inside);
    expect(result.status).toBe("mismatch");
    expect(result.comparisons.find(c => !c.matches)?.evidence).toBe(other);
    expect(result.comparisons.find(c => !c.matches)?.recomputed).toBe(
      await closedHash(),
    );
  });

  it("says 'record not written yet' inside the 25 hours, which is no failure", async () => {
    const { result } = await check(rpc(NONE), inside);
    expect(result.status).toBe("not-checked");
    expect(result.note).toMatch(/^Record not written yet/u);
  });

  it("fails 'no record was written' after the 25 hours", async () => {
    const { result } = await check(rpc(NONE), after);
    expect(result.status).toBe("mismatch");
    expect(result.comparisons[0]?.evidence).toBe("no record was written");
  });

  it("counts the 25 hours from the receipt's receivedAt", async () => {
    const edge = (RECEIVED + 25 * 3600) * 1000;
    expect((await check(rpc(NONE), edge - 1)).result.note).toMatch(
      /not written yet/u,
    );
    expect((await check(rpc(NONE), edge)).result.status).toBe("mismatch");
  });

  it.each([
    ["no endpoint is configured", seedConfig({ recordEndpoint: undefined }), 0],
    [
      "the endpoint serves another chain",
      seedConfig({ recordEndpoint: { url: RECORD_URL, chainId: 1 } }),
      0,
    ],
  ])(
    "is 'record not checked' when %s, and sends nothing",
    async (_, config, sent) => {
      const net = rpc(NONE);
      const { result } = await check(net, inside, { config });
      expect(result.status).toBe("not-checked");
      expect(result.note).toMatch(/^Record not checked/u);
      expect(net.calls).toHaveLength(sent);
    },
  );

  it.each([
    ["a status other than 200", rpc(NONE, 500)],
    [
      "an error answer",
      {
        calls: [],
        fetch: (() =>
          Promise.resolve(
            new Response(JSON.stringify({ error: { code: -1 } }), {
              status: 200,
            }),
          )) as unknown as typeof fetch,
      },
    ],
    [
      "a network failure",
      {
        calls: [],
        fetch: (() =>
          Promise.reject(new Error("down"))) as unknown as typeof fetch,
      },
    ],
    ["a result that is not hex", rpc("not-hex")],
    ["a result that is not a string", rpc({ hash: 1 })],
    ["a result of the wrong length", rpc(`${NONE}00`)],
    [
      "a status outside the enum",
      rpc(drawAnswer(9, 0, `0x${"00".repeat(32)}`)),
    ],
  ])("is 'record not checked' for %s", async (_, net) => {
    const { result } = await check(net, inside);
    expect(result.status).toBe("not-checked");
    expect(result.note).toMatch(/^Record not checked/u);
  });

  it("ties a Canceled record to the engine's own cancelled status, and fails it against a paid round", async () => {
    const answer = drawAnswer(3, 0, `0x${"ab".repeat(32)}`);
    const paid = await check(rpc(answer), inside);
    expect(paid.result.status).toBe("mismatch");
    expect(paid.result.comparisons.map(c => c.name)).toEqual([
      "record status (Canceled)",
    ]);
    const cancelled = await check(rpc(answer), inside, {
      mutate: body => {
        body["status"] = "canceled";
      },
    });
    expect(cancelled.result.status).toBe("matches");
    expect(cancelled.result.comparisons).toHaveLength(1);
  });

  it("fails an opening record whose hash is not the commitment's, before any call", async () => {
    const net = rpc(NONE);
    const { result } = await check(net, inside, {
      mutate: body => {
        const seed = body["playerSeed"] as Record<string, unknown>;
        (seed["commitment"] as Record<string, unknown>)["recordHash"] =
          `0x${"11".repeat(32)}`;
      },
    });
    expect(result.status).toBe("mismatch");
    expect(net.calls).toHaveLength(0);
  });
});
