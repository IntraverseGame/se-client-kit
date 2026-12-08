// T-5 and the snapshot package spec, version 2: the narrowing helpers read the
// commitment, start state, receipt, seed hash, and opening record that the
// vendored vectors carry; the dispatch and the bounds cover version 2.

import type {
  OpeningRecord,
  StartState,
} from "@intraverse/se-client-contracts";
import { snapshotV2Vectors } from "@intraverse/se-client-contracts/testing";
import { describe, expect, expectTypeOf, it } from "vitest";

import {
  acceptedReceipt,
  checkPlayProblemBounds,
  checkSnapshotBounds,
  commitmentOf,
  hasCommitment,
  isAcceptedStart,
  isNewDrawRound,
  isNewRound,
  isStepsPresentation,
  openingRecordOf,
  seedHashOf,
  type ValidSnapshotV2,
  validateAnyPlayProblem,
  validateSnapshotV2,
} from "./index.ts";
import { accepted, issuesOf } from "./test/results.ts";

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- test edits of vector JSON

const inputOf = (name: string): Json =>
  structuredClone(
    (snapshotV2Vectors.valid[name] as { readonly input: Json }).input,
  );

const snapshotOf = (name: string): ValidSnapshotV2 =>
  accepted(validateSnapshotV2(inputOf(name)));

const startOf = (snapshot: ValidSnapshotV2): StartState => {
  if (snapshot.start === undefined) throw new Error("no start state");
  return snapshot.start;
};

const recordOf = (name: string): OpeningRecord => {
  const record = openingRecordOf(snapshotOf(name));
  if (record === undefined) throw new Error("no opening record");
  return record;
};

/** What a renderer reads per status; the switch must cover all seven. */
const read = (snapshot: ValidSnapshotV2): string => {
  switch (snapshot.status) {
    case "idle": {
      expectTypeOf(snapshot.proofs).toEqualTypeOf<undefined>();
      expectTypeOf(snapshot.start).toEqualTypeOf<undefined>();
      return "idle";
    }
    case "starting": {
      return snapshot.roundId;
    }
    case "active":
    case "resolving": {
      expectTypeOf(snapshot.start.state).toEqualTypeOf<"accepted">();
      return snapshot.proofs.commitment.digest;
    }
    case "won":
    case "lost": {
      expectTypeOf(
        snapshot.proofs.randomnessProof.roundSecret,
      ).toEqualTypeOf<string>();
      return snapshot.proofs.randomnessProof.roundSecret;
    }
    case "canceled": {
      return snapshot.start.state;
    }
    default: {
      throw new Error("unreachable");
    }
  }
};

const problem = (snapshot: unknown): unknown => ({
  type: "https://errors.example.test/round-active",
  title: "Round active",
  status: 409,
  code: "ROUND_ACTIVE",
  retryable: false,
  snapshot,
});

describe("version 2 narrowing", () => {
  it("narrows by status to what each status carries", () => {
    expect(read(snapshotOf("config-lifecycle-active"))).toMatch(/^0x/u);
    expect(read(snapshotOf("config-lifecycle-won"))).toMatch(/^0x/u);
    expect(read(snapshotOf("config-lifecycle-idle"))).toBe("idle");
  });

  it("reads the commitment, start state, and receipt", () => {
    const waiting = snapshotOf("config-lifecycle-starting-waiting");
    expect(hasCommitment(waiting)).toBe(true);
    expect(isAcceptedStart(waiting)).toBe(false);
    expect(commitmentOf(waiting)?.recordHash).toMatch(/^0x[0-9a-f]{64}$/u);
    expect(waiting.start?.state).toBe("waiting");

    const accepted1 = snapshotOf("config-lifecycle-starting-accepted");
    expect(isAcceptedStart(accepted1)).toBe(true);
    expect(acceptedReceipt(startOf(accepted1))?.result).toBe(1);

    const noCommitment = snapshotOf("config-lifecycle-starting-no-commitment");
    expect(hasCommitment(noCommitment)).toBe(false);
    expect(commitmentOf(noCommitment)).toBeUndefined();

    // The receipt that stands is found among later refusals, wherever it sits.
    const late = startOf(snapshotOf("receipt-result-late"));
    expect(late.receipts).toHaveLength(2);
    expect(acceptedReceipt(late)?.result).toBe(1);
    const seedMismatch = startOf(snapshotOf("receipt-result-seed-mismatch"));
    expect(seedMismatch.receipts[0]?.result).toBe(3);
    expect(acceptedReceipt(seedMismatch)?.result).toBe(1);
    expect(
      acceptedReceipt({ state: "refused", deadline: "", receipts: [] }),
    ).toBeUndefined();
  });

  it("reads the seed hash of a config round once accepted, never of a book round", () => {
    expect(
      seedHashOf(snapshotOf("config-lifecycle-starting-accepted")),
    ).toMatch(/^0x[0-9a-f]{64}$/u);
    expect(seedHashOf(snapshotOf("config-lifecycle-starting-waiting"))).toBe(
      undefined,
    );
    expect(seedHashOf(snapshotOf("book-lifecycle-won"))).toBeUndefined();
  });

  it("tells a config opening record from a book one", () => {
    const config = recordOf("config-lifecycle-active");
    const book = recordOf("book-lifecycle-won");
    expect([isNewRound(config), isNewDrawRound(config)]).toEqual([true, false]);
    expect([isNewRound(book), isNewDrawRound(book)]).toEqual([false, true]);
  });

  it("narrows the presentation of a version 2 Snapshot", () => {
    expect(isStepsPresentation(snapshotOf("config-lifecycle-active"))).toBe(
      true,
    );
    expect(isStepsPresentation(snapshotOf("book-lifecycle-won"))).toBe(false);
  });
});

describe("version 2 bounds", () => {
  it("passes every valid vector", () => {
    for (const name of Object.keys(snapshotV2Vectors.valid)) {
      expect(issuesOf(checkSnapshotBounds(snapshotOf(name)))).toEqual([]);
    }
  });

  it("refuses an unsafe commitment deadline, receipt time, and URL userinfo", () => {
    const input = inputOf("config-lifecycle-starting-accepted");
    input["proofs"].commitment.startDeadline = 2 ** 53;
    input["start"].receipts[0].receivedAt = 2 ** 53;
    input["context"].links.lobby = "https://user@luckybet.example.com/";
    // The values pass the validator only where the schema allows them, so cast.
    const snapshot = input as unknown as ValidSnapshotV2;
    expect(
      issuesOf(checkSnapshotBounds(snapshot)).map(i => i.instancePath),
    ).toEqual([
      "/context/links/lobby",
      "/proofs/commitment/startDeadline",
      "/start/receipts/0/receivedAt",
    ]);
  });
});

describe("the Play API error of a version 2 round", () => {
  it("carries a version 2 Snapshot, validated by its schema", () => {
    const result = validateAnyPlayProblem(
      problem(inputOf("config-lifecycle-active")),
    );
    expect(result.ok).toBe(true);
    expect(
      issuesOf(
        validateAnyPlayProblem(
          problem({ ...inputOf("config-lifecycle-active"), roundId: 1 }),
        ),
      )[0]?.instancePath,
    ).toBe("/snapshot/roundId");
    const checked = accepted(result);
    expect(issuesOf(checkPlayProblemBounds(checked))).toEqual([]);
  });

  it("still validates a version 1 error, and one with no Snapshot", () => {
    expect(
      validateAnyPlayProblem({
        type: "https://errors.example.test/previous",
        title: "Previous round settling",
        status: 409,
        code: "PREVIOUS_ROUND_SETTLING",
        retryable: true,
      }).ok,
    ).toBe(true);
  });
});
