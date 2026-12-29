// VT-23 and VT-29: a book round whose opening record is not served fails check 20
// (V-39), whatever its records say; a round with no commitment has none to
// serve.

import { describe, expect, it } from "vitest";

import { failedChecks, runBatched } from "./fixtures/batched-plays.ts";
import { chain, noRecords, statementWith } from "./fixtures/batched-records.ts";
import {
  batchedBookRound,
  bookRecords,
  setStatus,
} from "./fixtures/batched-rounds.ts";
import { check, failing, seeded } from "./fixtures/player-seed-run.ts";

type Json = Record<string, unknown>;

const withheld = (body: Json): void => {
  delete seeded(body)["openingRecord"];
};
const forged = async (): Promise<Json> => {
  const records = await bookRecords();
  const { statements } = statementWith(records, {
    kind: "closed",
    evidence: `0x${"5b".repeat(32)}`,
  });
  const [created] = Array.isArray(records["statements"])
    ? records["statements"]
    : [];
  const [closed] = Array.isArray(statements) ? statements : [];
  return { ...records, statements: [created, closed] };
};

describe("a book round whose opening record is withheld", () => {
  it.each([
    ["its records as signed", bookRecords],
    ["a forged closed statement", forged],
    ["empty statements", () => noRecords("batched")],
    ["the records of a round on the registry", () => noRecords("per_round")],
  ] as const)("fails check 20 with %s", async (_, records) => {
    const net = chain();
    const report = await runBatched(
      await batchedBookRound(await records(), withheld),
      net,
    );
    expect(failedChecks(report)).toEqual([20]);
    expect(failing(report, 20)).toEqual(["newRound (the opening record)"]);
    expect(net.asked).toEqual([]);
  });

  it("fails check 20 with no records at all", async () => {
    const evidence = await batchedBookRound(undefined, body => {
      withheld(body);
      delete seeded(body)["records"];
    });
    expect(failedChecks(await runBatched(evidence))).toEqual([20]);
  });

  it("fails check 20 for a record that is not well formed", async () => {
    const evidence = await batchedBookRound(undefined, body => {
      seeded(body)["openingRecord"] = "0x0102";
    });
    expect(failedChecks(await runBatched(evidence))).toEqual([20]);
  });

  it("matches when the record is served", async () => {
    const report = await runBatched(await batchedBookRound(), chain());
    expect(report.verdict).toEqual({ kind: "matches", unrun: [14, 19] });
  });
});

describe("a book round with no opening record to serve", () => {
  it("is not checked when it was refused before its commitment", async () => {
    const refused = setStatus("idle", { rejectCode: "INSUFFICIENT_FUNDS" });
    const evidence = await batchedBookRound(undefined, body => {
      refused(body);
      body["playerSeed"] = {};
    });
    expect(check(await runBatched(evidence), 20).status).toBe("not-checked");
  });

  it("is not checked for a demo round, which is never recorded", async () => {
    const evidence = await batchedBookRound(undefined, body => {
      withheld(body);
      body["demo"] = true;
    });
    expect(check(await runBatched(evidence), 20).status).toBe("not-checked");
  });
});
