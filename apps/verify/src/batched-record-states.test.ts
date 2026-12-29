// VT-29: which record each state of a round calls for (V-47, item 4), and a
// declared incident beside the result (V-48).

import { describe, expect, it } from "vitest";

import {
  chain,
  NO_ROOT,
  recordsOf,
  rootAnswer,
  noRecords,
} from "./fixtures/batched-records.ts";
import {
  batchedBookRound,
  batchedConfigRound,
  bookHashes,
  bookRecords,
  check20,
  configChain,
  configHashes,
  configRecords,
  setStatus,
  setUnstarted,
} from "./fixtures/batched-rounds.ts";
import { seedCase } from "./fixtures/player-seed-case.ts";
import { after, inside, RECEIVED, word } from "./fixtures/record-rpc.ts";
import { RECORDS } from "./messages-records.ts";

const at = (seconds: number): string => new Date(seconds * 1000).toISOString();

describe("the last record of each state (V-47, item 4)", () => {
  const { created, ready, round } = configHashes();
  const { domain } = seedCase("config");
  const config = (hashes: Record<string, `0x${string}`>, more = {}) =>
    recordsOf({ domain, round, hashes, ...more });

  it("needs ready for a round in play, and created before its start", async () => {
    const active = await check20(
      batchedConfigRound(config({ created, ready }), setStatus("active")),
    );
    expect(active.status).toBe("matches");
    expect(active.details?.[0]?.value).toBe("ready, in batch 12");
    const starting = await check20(
      batchedConfigRound(config({ created }), setStatus("starting")),
    );
    expect(starting.status).toBe("matches");
    const onlyCreated = await check20(
      batchedConfigRound(config({ created }), setStatus("active")),
    );
    expect(onlyCreated.note).toBe(RECORDS.notWritten);
  });

  it("wants the ready record of a cancelled config round too", async () => {
    const result = await check20(
      batchedConfigRound(
        config({ created, canceled: created }),
        setStatus("canceled"),
      ),
      configChain(),
      { now: after },
    );
    expect(result.status).toBe("mismatch");
    expect(result.note).toBe(RECORDS.late);
  });

  it("does not check a cancel whose hash it cannot build", async () => {
    const result = await check20(
      batchedConfigRound(
        config({ created, ready, canceled: created }),
        setStatus("canceled"),
      ),
    );
    expect(result.status).toBe("not-checked");
    expect(result.note).toContain(RECORDS.notBuilt);
  });

  it("stops at ready for a round settled off chain, and says so without a contract time limit", async () => {
    const result = await check20(
      batchedConfigRound(
        config({ created, ready }),
        setStatus("idle", {
          voidReason: "STAFF_CANCELLED",
          settledOffChain: true,
        }),
      ),
    );
    expect(result.status).toBe("matches");
    expect(result.note).toBe(RECORDS.offChain);
    expect(result.note).not.toMatch(/time limit/u);
  });

  it.each([
    ["never started", setUnstarted({ voidReason: "PREPARATION_DEADLINE" })],
    ["refused", setUnstarted({ rejectCode: "LIMIT" })],
    [
      "started and staff-voided",
      setStatus("idle", { voidReason: "STAFF_CANCELLED" }),
    ],
  ])(
    "neither passes nor fails a %s round that never had a record",
    async (_, mutate) => {
      for (const now of [inside, after]) {
        // oxlint-disable-next-line no-await-in-loop -- two clocks, one after the other
        const result = await check20(
          batchedConfigRound(noRecords("batched"), mutate),
          configChain(),
          { now },
        );
        expect(result.status).toBe("not-checked");
        expect(result.note).toBe(RECORDS.nothing);
      }
    },
  );

  it.each([
    ["voided", { voidReason: "PREPARATION_DEADLINE" }],
    ["refused", { rejectCode: "LIMIT" }],
  ])(
    "fails a %s round with an accepted start and no record, once late",
    async (_, more) => {
      const evidence = batchedConfigRound(
        noRecords("batched"),
        setStatus("idle", more),
      );
      const early = await check20(evidence, configChain(), { now: inside });
      expect(early.note).toBe(RECORDS.notWritten);
      const late = await check20(evidence, configChain(), { now: after });
      expect(late.status).toBe("mismatch");
      expect(late.note).toBe(RECORDS.late);
    },
  );

  it("still wants the canceled record of a voided round that has a statement", async () => {
    const voided = setStatus("idle", { voidReason: "expired" });
    for (const hashes of [{ created }, { created, ready }]) {
      // oxlint-disable-next-line no-await-in-loop -- two rounds, one after the other
      const late = await check20(
        batchedConfigRound(config(hashes), voided),
        configChain(),
        { now: after },
      );
      expect(late.status).toBe("mismatch");
    }
  });

  it.each([
    ["a voided", { voidReason: "STAFF_CANCELLED" }],
    ["a refused", { rejectCode: "LIMIT" }],
  ])(
    "wants the created and canceled records of %s book round",
    async (_, more) => {
      const evidence = await batchedBookRound(
        noRecords("batched"),
        setStatus("idle", more),
      );
      const early = await check20(evidence, chain(), { now: inside });
      expect(early.status).toBe("not-checked");
      expect(early.note).toBe(RECORDS.notWritten);
      const late = await check20(evidence, chain(), { now: after });
      expect(late.status).toBe("mismatch");
    },
  );

  it("wants the ready record of a round settled off chain with no statement", async () => {
    const evidence = batchedConfigRound(
      noRecords("batched"),
      setStatus("idle", { voidReason: "ROOT_LOST", settledOffChain: true }),
    );
    const early = await check20(evidence);
    expect(early.note).toBe(RECORDS.notWritten);
    const late = await check20(evidence, configChain(), { now: after });
    expect(late.status).toBe("mismatch");
  });

  it("wants every earlier statement the end state implies", async () => {
    const { closed } = configHashes();
    for (const hashes of [{ closed }, { created, closed }, { ready, closed }]) {
      // oxlint-disable-next-line no-await-in-loop -- three rounds, one after the other
      const early = await check20(
        batchedConfigRound(configRecords({ hashes })),
      );
      expect(early.note).toBe(RECORDS.notWritten);
      // oxlint-disable-next-line no-await-in-loop -- three rounds, one after the other
      const late = await check20(
        batchedConfigRound(configRecords({ hashes })),
        configChain(),
        { now: after },
      );
      expect(late.status).toBe("mismatch");
    }
    const book = await bookHashes();
    const drawn = await check20(
      await batchedBookRound(
        await bookRecords({ hashes: { closed: book.closed } }),
      ),
      chain(),
      { now: after },
    );
    expect(drawn.status).toBe("mismatch");
  });

  it("reads the canceled record of a voided book round as created, and fails a cancelled one", async () => {
    const hashes = await bookHashes();
    const records = recordsOf({
      domain: seedCase("book").domain,
      round: hashes.round,
      hashes: { created: hashes.created, canceled: hashes.created },
    });
    const voided = setStatus("idle", { voidReason: "STAFF_CANCELLED" });
    const result = await check20(
      await batchedBookRound(records, voided),
      chain(),
    );
    expect(result.status).toBe("matches");
    for (const served of [records, noRecords("batched")]) {
      // oxlint-disable-next-line no-await-in-loop -- two rounds, one after the other
      const canceled = await check20(
        // oxlint-disable-next-line no-await-in-loop -- two rounds, one after the other
        await batchedBookRound(served, setStatus("canceled")),
        chain(),
      );
      expect(canceled.status).toBe("mismatch");
    }
  });
});

describe("a declared incident (V-48)", () => {
  const recordIncident = {
    kind: "chain",
    declaredAt: at(RECEIVED),
    endsAt: at(RECEIVED + 3600),
  };
  it("is shown beside the result and changes none of it", async () => {
    const cases = [
      [configChain(), inside],
      [configChain({ rootOf: NO_ROOT }), inside],
      [configChain({ rootOf: NO_ROOT }), after],
      [configChain({ rootOf: rootAnswer(12, 2, true) }), inside],
      [configChain({ getRound: `0x${word(9)}` }), inside],
    ] as const;
    for (const [net, now] of cases) {
      // oxlint-disable-next-line no-await-in-loop -- each case, one after the other
      const plain = await check20(batchedConfigRound(), net, { now });
      // oxlint-disable-next-line no-await-in-loop -- each case, one after the other
      const declared = await check20(
        batchedConfigRound(configRecords(), body => {
          Object.assign(body, { recordIncident });
        }),
        net,
        { now },
      );
      const { caveats, ...rest } = declared;
      expect(rest).toEqual(plain);
      expect(caveats).toHaveLength(1);
      expect(caveats?.[0]).toContain(RECORDS.incident);
    }
  });
});
