// VT-29: a batched record that is not on chain yet (V-47): late inside 25
// hours, a failure after them, and what bounds the served end time.

import { describe, expect, it } from "vitest";

import {
  NO_ROOT,
  noRecords,
  recordsOf,
  rootAnswer,
} from "./fixtures/batched-records.ts";
import {
  batchedConfigRound,
  check20,
  configChain,
  configHashes,
  configRecords,
  setStatus,
} from "./fixtures/batched-rounds.ts";
import { seedCase } from "./fixtures/player-seed-case.ts";
import { after, RECEIVED } from "./fixtures/record-rpc.ts";
import { asRecord } from "./fixtures/verify-body.ts";
import { RECORDS } from "./messages-records.ts";

const START_DEADLINE = Number(seedCase("config").commitment["startDeadline"]);
const DAY = 86_400;
const WINDOW = 25 * 3600;
const at = (seconds: number): string => new Date(seconds * 1000).toISOString();
const missing = noRecords("batched");
const PENDING_THEN_FAILED = ["not-checked", "mismatch"];

/** The status just before and at 25 hours after `seconds`. */
const edgeOf = async (
  records: Record<string, unknown>,
  seconds: number,
): Promise<readonly string[]> => {
  const run = async (now: number): Promise<string> =>
    (await check20(batchedConfigRound(records), configChain(), { now })).status;
  return [
    await run((seconds + WINDOW) * 1000 - 1),
    await run((seconds + WINDOW) * 1000),
  ];
};

const withoutStart = (now: number) =>
  check20(
    batchedConfigRound(missing, body => {
      Object.assign(asRecord(body["playerSeed"]), { starts: [] });
    }),
    configChain(),
    { now },
  );

describe("a record that is not on chain yet (V-47)", () => {
  const { created, ready } = configHashes();
  const input = {
    domain: seedCase("config").domain,
    round: configHashes().round,
    extra: { endedAt: at(RECEIVED + 600) },
  };
  it.each([
    [
      "no statement of the last record",
      recordsOf({ ...input, hashes: { created, ready } }),
      {},
      RECORDS.notWritten,
    ],
    [
      "a statement and no proof",
      configRecords({ proven: ["ready"], extra: input.extra }),
      {},
      RECORDS.notInBatch,
    ],
    [
      "a proof whose root is unknown",
      configRecords({ extra: input.extra }),
      { rootOf: NO_ROOT },
      RECORDS.notOnChain,
    ],
  ])("is late, then fails: %s", async (_, records, answers, note) => {
    const run = (now: number) =>
      check20(batchedConfigRound(records), configChain(answers), { now });
    const edge = (RECEIVED + 600 + WINDOW) * 1000;
    const early = await run(edge - 1);
    expect(early.status).toBe("not-checked");
    expect(early.note).toBe(note);
    const late = await run(edge);
    expect(late.status).toBe("mismatch");
    expect(late.note).toBe(RECORDS.late);
  });

  it("gives no records at all the start's window, whatever end time is served", async () => {
    const records = { ...missing, endedAt: at(RECEIVED + 600) };
    expect(await edgeOf(records, RECEIVED)).toEqual(PENDING_THEN_FAILED);
  });

  it("bounds an end time later than a game can last, from the receipt", async () => {
    const cap = RECEIVED + DAY;
    const opened = recordsOf({ ...input, hashes: { created, ready } });
    for (const endedAt of [at(cap + 1), at(cap + 400 * DAY)]) {
      // oxlint-disable-next-line no-await-in-loop -- two end times, one after the other
      expect(await edgeOf({ ...opened, endedAt }, cap)).toEqual(
        PENDING_THEN_FAILED,
      );
    }
  });

  it("does not let a far start deadline hold back the failure", async () => {
    const opened = recordsOf({
      ...input,
      hashes: { created, ready },
      extra: { endedAt: at(START_DEADLINE + 3650 * DAY) },
    });
    const evidence = batchedConfigRound(opened, body => {
      Object.assign(asRecord(asRecord(body["playerSeed"])["commitment"]), {
        startDeadline: START_DEADLINE + 3650 * DAY,
      });
    });
    const run = async (now: number) =>
      (await check20(evidence, configChain(), { now })).status;
    const edge = (RECEIVED + DAY + WINDOW) * 1000;
    expect([await run(edge - 1), await run(edge)]).toEqual(PENDING_THEN_FAILED);
  });

  it("uses the start's window for an ended round with no end time", async () => {
    expect(await edgeOf(missing, RECEIVED)).toEqual(PENDING_THEN_FAILED);
  });

  it("gives created and ready the start's window, whatever end time is served", async () => {
    const evidence = batchedConfigRound(
      { ...missing, endedAt: at(RECEIVED + 40_000) },
      setStatus("active"),
    );
    expect(
      (await check20(evidence, configChain(), { now: after })).status,
    ).toBe("mismatch");
  });

  it("passes a root posted after the window, and says that it was late", async () => {
    const records = configRecords({ extra: input.extra });
    const edge = RECEIVED + 600 + WINDOW;
    const posted = (postedAt: number) =>
      check20(
        batchedConfigRound(records),
        configChain({ rootOf: rootAnswer(12, 2, false, postedAt) }),
        { now: after * 2 },
      );
    const inTime = await posted(edge - 1);
    expect(inTime.status).toBe("matches");
    expect(inTime.caveats).toBeUndefined();
    const late = await posted(edge);
    expect(late.status).toBe("matches");
    expect(late.caveats).toEqual([RECORDS.postedLate]);
  });

  it("counts from the start deadline when there is no receipt", async () => {
    const edge = (START_DEADLINE + WINDOW) * 1000;
    expect((await withoutStart(edge - 1)).status).toBe("not-checked");
    expect((await withoutStart(edge)).status).toBe("mismatch");
  });
});
