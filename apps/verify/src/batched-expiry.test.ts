// VT-29: check 20 of a config round that ended before its first move, and of one
// that never started (V-39, V-47).

import { describe, expect, it } from "vitest";

import {
  BET,
  type Close,
  expiredAuthorization,
  expiredClosed,
  expiredRecords,
  expiredRound,
} from "./fixtures/batched-expiry.ts";
import {
  CANCELED,
  canceledRound,
  cancelRecords,
  failedChecks,
  held,
  runBatched,
} from "./fixtures/batched-plays.ts";
import { noRecords } from "./fixtures/batched-records.ts";
import {
  batchedConfigRound,
  configHashes,
  setStatus,
  setUnstarted,
} from "./fixtures/batched-rounds.ts";
import { check, failing } from "./fixtures/player-seed-run.ts";
import { inside } from "./fixtures/record-rpc.ts";
import { RECORDS } from "./messages-records.ts";

const perRoundRecords = {
  ...noRecords("per_round"),
  seedHash: configHashes().seedHash,
};

const registered = (
  change: Partial<Close> = {},
  more: Record<string, unknown> = {},
) =>
  runBatched(
    expiredRound(perRoundRecords, body => {
      Object.assign(body, {
        closeAuthorization: expiredAuthorization(change),
        ...more,
      });
    }),
    held("Closed", expiredClosed(change)),
  );

describe("a round its time limit ended before the first move (V-39, V-47)", () => {
  it("matches a close that pays the bet back, in both forms", async () => {
    const perRound = await registered();
    expect(failedChecks(perRound)).toEqual([]);
    expect(check(perRound, 20).status).toBe("matches");
    const batched = await runBatched(expiredRound());
    expect(failedChecks(batched)).toEqual([]);
    expect(check(batched, 20).status).toBe("matches");
  });

  it.each([
    ["payout", { payout: String(BigInt(BET) - 1n) }, "close, payout"],
    ["kind of close", { expired: false }, "close, expired"],
    [
      "last action",
      { last: `0x${"5a".repeat(32)}` as const },
      "close, last action",
    ],
  ])(
    "fails a signed close of another %s, in both forms",
    async (_, change, name) => {
      const batched = await runBatched(expiredRound(expiredRecords(change)));
      for (const report of [await registered(change), batched]) {
        expect(failedChecks(report)).toContain(20);
        expect(failing(report, 20).join()).toContain(name);
      }
    },
  );

  it("fails a round with an action, and one with no signed close", async () => {
    const acted = await runBatched(
      canceledRound(perRoundRecords, body => {
        Object.assign(body, { closeReason: "expired" });
      }),
      held("Closed", expiredClosed()),
    );
    expect(failing(acted, 20)).toEqual(["record status (Closed)"]);
    const unsigned = await registered({}, { closeAuthorization: undefined });
    expect(check(unsigned, 20).status).toBe("mismatch");
    expect(check(unsigned, 20).note).toBe(RECORDS.closedUnbuilt);
  });

  it("fails a canceled record or statement of it", async () => {
    const record = await runBatched(
      expiredRound(perRoundRecords),
      held("Canceled", CANCELED),
    );
    expect(failing(record, 20)).toEqual(["record status (Canceled)"]);
    const statement = await runBatched(expiredRound(cancelRecords()));
    expect(failing(statement, 20)).toContain("record kind");
  });
});

describe("a voided config round the registry does not hold (V-39)", () => {
  const voided = { voidReason: "PREPARATION_DEADLINE" };

  it("neither passes nor fails when its start was never accepted", async () => {
    const evidence = batchedConfigRound(
      noRecords("per_round"),
      setUnstarted(voided),
    );
    for (const now of [inside, undefined]) {
      // oxlint-disable-next-line no-await-in-loop -- two clocks, one after the other
      const result = check(await runBatched(evidence, undefined, now), 20);
      expect(result.status).toBe("not-checked");
      expect(result.note).toBe(RECORDS.nothing);
    }
  });

  it("fails when its start was accepted, once late", async () => {
    const evidence = batchedConfigRound(
      noRecords("per_round"),
      setStatus("idle", voided),
    );
    const result = check(await runBatched(evidence), 20);
    expect(result.status).toBe("mismatch");
    expect(result.note).toBe(RECORDS.late);
  });
});
