// VT-29: the served records and incidents as the page reads them (V-46, V-48,
// V-49): closed, bounded, and refused as a whole when one field is not right.

import { describe, expect, it } from "vitest";

import { proofWith, statementWith } from "./fixtures/batched-records.ts";
import { configRecords } from "./fixtures/batched-rounds.ts";
import { seededConfigBody } from "./fixtures/player-seed-round.ts";
import { asRecord } from "./fixtures/verify-body.ts";
import { parseEvidence } from "./verify-body.ts";
import { Bad } from "./verify-readers.ts";
import { MAX_PATH, recordIncident, records } from "./verify-records.ts";

const HASH = `0x${"5b".repeat(32)}`;
const served = configRecords({
  extra: { seedHash: HASH, endedAt: "2026-01-02T03:04:05Z" },
});
const [proof] = Array.isArray(served["proofs"]) ? served["proofs"] : [];
const [statement] = Array.isArray(served["statements"])
  ? served["statements"]
  : [];
const headWith = (change: Record<string, unknown>) =>
  proofWith(served, {
    head: { ...asRecord(asRecord(proof)["head"]), ...change },
  });
const pathOf = (length: number) =>
  proofWith(served, { path: Array.from({ length }, () => HASH) });
const five = (value: unknown) => Array.from({ length: 5 }, () => value);
const bodyWith = (value: unknown) =>
  parseEvidence(
    seededConfigBody(body => {
      Object.assign(asRecord(body["playerSeed"]), { records: value });
    }),
  );

describe("playerSeed.records", () => {
  it("is read whole", () => {
    expect(records(served)).toMatchObject({
      form: "batched",
      statements: [{ kind: "created" }, { kind: "ready" }, { kind: "closed" }],
      proofs: [{ kind: "closed", seq: 12 }],
      close: { payout: { value: 0n } },
      seedHash: HASH,
      endedAt: new Date("2026-01-02T03:04:05Z"),
    });
  });

  it("has no statement and no proof when its lists are empty", () => {
    const none = { form: "per_round", statements: [], proofs: [] };
    expect(records(none)).toEqual(none);
  });

  it("reads a book round's close, which has no flag and no last action", () => {
    const { expired, lastActionHash, ...close } = asRecord(served["close"]);
    expect([expired, lastActionHash]).not.toContain(undefined);
    expect(records({ ...served, close })).toMatchObject({
      close: { payout: { value: 0n }, resultHash: close["resultHash"] },
    });
    for (const key of ["payout", "resultHash"]) {
      expect(records({ ...served, close: { ...close, [key]: null } })).toBe(
        Bad,
      );
    }
  });

  it("reads a path of 14 hashes and no longer one", () => {
    expect(records(pathOf(MAX_PATH))).not.toBe(Bad);
    expect(records(pathOf(MAX_PATH + 1))).toBe(Bad);
  });

  it.each([
    ["no form", { statements: [], proofs: [] }],
    ["no statements", { form: "batched", proofs: [] }],
    ["no proofs", { form: "batched", statements: [] }],
    ["an unknown form", { ...served, form: "rolled_up" }],
    ["a field the document does not name", { ...served, verified: true }],
    ["a proof statement, kind 5", statementWith(served, { kind: "proof" })],
    ["a kind by its number", statementWith(served, { kind: 1 })],
    ["a proof of kind 5", proofWith(served, { kind: "proof" })],
    ["five statements", { ...served, statements: five(statement) }],
    ["five proofs", { ...served, proofs: five(proof) }],
    ["seq 0", proofWith(served, { seq: 0 })],
    ["a seq as text", proofWith(served, { seq: "12" })],
    ["a seq past the safe integers", headWith({ seq: 2 ** 53 })],
    ["a head of no leaf", headWith({ leafCount: 0 })],
    ["a leaf count past uint32", headWith({ leafCount: 2 ** 32 })],
    ["a head with another field", headWith({ void: false })],
    ["an uppercase hash", proofWith(served, { root: HASH.toUpperCase() })],
    [
      "an end time that is no date",
      { ...served, endedAt: "2026-02-30T00:00:00Z" },
    ],
    [
      "a payout as a number",
      {
        ...served,
        close: {
          ...asRecord(served["close"]),
          payout: { amount: 0, currency: "USD", decimals: 6 },
        },
      },
    ],
  ])("refuses %s", (_, value) => {
    expect(records(value)).toBe(Bad);
  });

  it("fails the whole body when it is not right", () => {
    expect(bodyWith(served)?.playerSeed?.records?.form).toBe("batched");
    expect(bodyWith({ ...served, form: "other" })).toBeUndefined();
  });
});

describe("recordIncident", () => {
  const incident = {
    kind: "pipeline",
    declaredAt: "2026-01-02T03:00:00Z",
    endsAt: "2026-01-02T05:00:00Z",
  };

  it("is read from the body", () => {
    const evidence = parseEvidence(
      seededConfigBody(body => {
        Object.assign(body, { recordIncident: incident });
      }),
    );
    expect(evidence?.recordIncident).toEqual({
      kind: "pipeline",
      declaredAt: new Date(incident.declaredAt),
      endsAt: new Date(incident.endsAt),
    });
  });

  it.each([
    ["an unknown kind", { ...incident, kind: "other" }],
    [
      "an end before its start",
      { ...incident, endsAt: "2026-01-01T00:00:00Z" },
    ],
    ["another field", { ...incident, note: "text" }],
    ["no end", { kind: "chain", declaredAt: incident.declaredAt }],
  ])("refuses %s", (_, value) => {
    expect(recordIncident(value)).toBe(Bad);
  });
});
