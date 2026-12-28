// VT-29: a config round the registry holds, against what the body says of it
// (V-39, V-46): the status first, then the hash.

import { describe, expect, it } from "vitest";

import { SETTLED_OFF_CHAIN } from "./contract-record.ts";
import {
  CANCELED,
  canceledRound,
  failedChecks,
  held,
  runBatched,
  winAuthorization,
  winClosed,
  winRecords,
  WON,
  wonRound,
} from "./fixtures/batched-plays.ts";
import { noRecords } from "./fixtures/batched-records.ts";
import {
  batchedConfigRound,
  configChain,
  configHashes,
} from "./fixtures/batched-rounds.ts";
import { check, failing } from "./fixtures/player-seed-run.ts";
import { asRecord } from "./fixtures/verify-body.ts";
import { RECORDS } from "./messages-records.ts";

const { ready, seedHash } = configHashes();

const saidOffChain = (more: Record<string, unknown>) =>
  wonRound({ ...noRecords("per_round"), seedHash }, body => {
    Object.assign(body, { settledOffChain: true, ...more });
  });

describe("a config round the registry holds (V-39, V-46)", () => {
  const perRound = { extra: { form: "per_round" } };

  it("builds no Closed hash from the served close, with or without its statement", async () => {
    const signed = winRecords(undefined, perRound);
    const unsigned = { ...signed, statements: [], proofs: [] };
    const net = held("Closed", winClosed(WON));
    const withStatement = await runBatched(wonRound(signed), net);
    expect(failedChecks(withStatement)).toEqual([20]);
    expect(check(withStatement, 20).note).toBe(RECORDS.closedUnbuilt);
    const withNone = await runBatched(wonRound(unsigned), net);
    expect(failedChecks(withNone)).toEqual([10, 20]);
    expect(check(withNone, 20).note).toBe(RECORDS.closedUnbuilt);
  });

  it("ignores the served close beside an authorization", async () => {
    const evidence = wonRound(winRecords("0", perRound), body => {
      Object.assign(body, { closeAuthorization: winAuthorization() });
    });
    const same = await runBatched(evidence, held("Closed", winClosed(WON)));
    expect(check(same, 20).status).toBe("matches");
    const other = await runBatched(evidence, held("Closed", winClosed("0")));
    expect(failing(other, 20)).toEqual(["evidence hash (Closed)"]);
  });

  it("matches a win with its authorization alone", async () => {
    const evidence = wonRound(undefined, body => {
      Object.assign(body, { closeAuthorization: winAuthorization() });
      Object.assign(asRecord(body["playerSeed"]), { records: undefined });
    });
    const report = await runBatched(evidence, held("Closed", winClosed(WON)));
    expect(check(report, 20).status).toBe("matches");
  });

  it("fails a published result with nothing to build the Closed record from", async () => {
    const evidence = wonRound(noRecords("per_round"));
    const report = await runBatched(evidence, held("Closed", winClosed("0")));
    expect(failedChecks(report)).toEqual([20]);
    expect(check(report, 20).note).toBe(RECORDS.closedUnbuilt);
  });

  it("fails a win the registry holds as Canceled, and a cancel it holds as Closed", async () => {
    const won = await runBatched(
      wonRound(noRecords("per_round")),
      held("Canceled", CANCELED),
    );
    expect(failing(won, 20)).toEqual(["record status (Canceled)"]);
    const canceled = await runBatched(
      canceledRound(noRecords("per_round")),
      held("Closed", winClosed(WON)),
    );
    expect(failing(canceled, 20)).toEqual(["record status (Closed)"]);
    const honest = await runBatched(
      canceledRound(noRecords("per_round")),
      held("Canceled", CANCELED),
    );
    expect(check(honest, 20).status).toBe("matches");
  });

  it.each([
    ["no close authorization", {}],
    ["a close authorization", { closeAuthorization: winAuthorization() }],
  ])(
    "fails a win said to be settled off chain that it holds as Canceled, with %s",
    async (_, more) => {
      const report = await runBatched(
        saidOffChain(more),
        held("Canceled", CANCELED),
      );
      expect(failedChecks(report)).toEqual([20]);
      expect(failing(report, 20)).toEqual(["record status (Canceled)"]);
    },
  );

  it("still passes a staff void settled off chain that it holds as Ready", async () => {
    const evidence = saidOffChain({
      status: "idle",
      voidReason: "STAFF_CANCELLED",
    });
    const result = check(await runBatched(evidence, held("Ready", ready)), 20);
    expect(result.status).toBe("matches");
    expect(result.note).toBe(SETTLED_OFF_CHAIN);
    const canceled = await runBatched(evidence, held("Canceled", CANCELED));
    expect(check(canceled, 20).status).not.toBe("mismatch");
  });

  it("does not check a voided or unfinished round held as Closed", async () => {
    for (const more of [
      { status: "idle", voidReason: "ROOT_LOST" },
      { status: "active" },
    ]) {
      const evidence = batchedConfigRound(noRecords("per_round"), body => {
        Object.assign(body, more);
      });
      // oxlint-disable-next-line no-await-in-loop -- two rounds, one after the other
      const report = await runBatched(evidence, held("Closed", winClosed(WON)));
      expect(check(report, 20).status).toBe("not-checked");
    }
  });

  it.each([
    ["voided", { status: "idle", voidReason: "ROOT_LOST" }],
    ["refused", { status: "idle", rejectCode: "LIMIT" }],
    ["unfinished", { status: "active" }],
  ])(
    "does not check a %s round held as Closed that serves a close",
    async (_, more) => {
      const records = {
        ...winRecords(undefined, perRound),
        statements: [],
        proofs: [],
      };
      const evidence = batchedConfigRound(records, body => {
        Object.assign(body, more);
      });
      const report = await runBatched(evidence, held("Closed", winClosed(WON)));
      expect(check(report, 20).status).toBe("not-checked");
    },
  );

  it("fails a batched round in any status, and not for want of an answer", async () => {
    for (const net of [
      held("Ready", ready),
      held("Closed", winClosed(WON)),
      held("Canceled", CANCELED),
    ]) {
      // oxlint-disable-next-line no-await-in-loop -- one status after the other
      const report = await runBatched(wonRound(), net);
      expect(failedChecks(report)).toEqual([20]);
      expect(failing(report, 20)).toEqual(["record status"]);
    }
    const silent = configChain({ getRound: undefined });
    const unread = await runBatched(wonRound(), silent);
    expect(check(unread, 20).status).toBe("not-checked");
  });
});
