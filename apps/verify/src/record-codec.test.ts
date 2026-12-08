// VT-23: the registry record (V-39, D-11): the hand-written call and answer
// against recorded fixtures, and the hashes a record may hold.

import { configTranscriptRoot } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { SEED_ROUND_ID } from "./fixtures/player-seed-case.ts";
import { seedConfig } from "./fixtures/player-seed-config.ts";
import { seededConfigEvidence } from "./fixtures/player-seed-round.ts";
import {
  GET_ROUND_ANSWER,
  GET_ROUND_CALL,
  GET_ROUND_FIELDS,
  RECORD_ROUND,
} from "./fixtures/record-vectors.ts";
import { bytesFromHash, hashFromBytes } from "./hex.ts";
import { factsOf } from "./player-seed-facts.ts";
import {
  decodeRegistryRecord,
  expectedHashes,
  getRoundCalldata,
} from "./record-codec.ts";

const word = (n: bigint | number): string =>
  BigInt(n).toString(16).padStart(64, "0");

/** The draw registry's answer: status, deadline, evidence hash. */
const drawAnswer = (status: number, deadline: number, evidence: string) =>
  `0x${word(status)}${word(deadline)}${evidence.slice(2)}`;

const NONE = drawAnswer(0, 0, `0x${"00".repeat(32)}`);

describe("the call and the answer (D-11)", () => {
  it("encodes getRound(bytes32) as the recorded call", () => {
    expect(getRoundCalldata(RECORD_ROUND)).toBe(GET_ROUND_CALL);
  });

  it("decodes the recorded config answer", () => {
    expect(decodeRegistryRecord(GET_ROUND_ANSWER, "config")).toEqual({
      status: GET_ROUND_FIELDS.status,
      actionKey: GET_ROUND_FIELDS.actionKey,
      evidenceHash: GET_ROUND_FIELDS.evidenceHash,
    });
  });

  it("refuses an answer no registry gives", () => {
    const bytes = bytesFromHash(GET_ROUND_ANSWER) as Uint8Array;
    const edit = (index: number, value: number): string => {
      const copy = Uint8Array.from(bytes);
      copy[index] = value;
      return hashFromBytes(copy);
    };
    expect(decodeRegistryRecord(GET_ROUND_ANSWER.slice(0, -2), "config")).toBe(
      undefined,
    );
    expect(decodeRegistryRecord(`${GET_ROUND_ANSWER}00`, "config")).toBe(
      undefined,
    );
    // A status outside the enum, a flag that is not a bool, an address with
    // bytes above 20.
    expect(decodeRegistryRecord(edit(31, 5), "config")).toBe(undefined);
    expect(decodeRegistryRecord(edit(63, 2), "config")).toBe(undefined);
    expect(decodeRegistryRecord(edit(5 * 32, 1), "config")).toBe(undefined);
    expect(decodeRegistryRecord("0x", "config")).toBe(undefined);
    expect(decodeRegistryRecord("0xzz", "draw")).toBe(undefined);
  });

  it("decodes the draw registry's three words, and refuses a none with a deadline", () => {
    const hash = `0x${"ab".repeat(32)}`;
    expect(decodeRegistryRecord(drawAnswer(2, 0, hash), "draw")).toEqual({
      status: 2,
      evidenceHash: hash,
    });
    expect(decodeRegistryRecord(NONE, "draw")).toEqual({
      status: 0,
      evidenceHash: `0x${"00".repeat(32)}`,
    });
    expect(
      decodeRegistryRecord(drawAnswer(0, 1, `0x${"00".repeat(32)}`), "draw"),
    ).toBe(undefined);
    expect(decodeRegistryRecord(drawAnswer(4, 0, hash), "draw")).toBe(
      undefined,
    );
  });
});
describe("a config round's hashes", () => {
  it("builds ready from the opening record and the derived seed hash", () => {
    const evidence = seededConfigEvidence();
    const facts = factsOf(seedConfig(), evidence, SEED_ROUND_ID);
    const created = facts.record?.hash as `0x${string}`;
    const seedHash = evidence.fairnessProof?.seedHash as `0x${string}`;
    const want = expectedHashes(facts, created, seedHash);
    expect(want.created).toBe(created);
    expect(want.ready).toBe(configTranscriptRoot(created, seedHash));
    expect(want.closed).toBeUndefined();
  });
});
