import { snapshotSchemaV2 } from "@intraverse/se-client-contracts";
import {
  snapshotV2Vectors,
  snapshotVectors,
} from "@intraverse/se-client-contracts/testing";
import { describe, expect, expectTypeOf, it } from "vitest";

import {
  isPlaybackPresentation,
  isStepsPresentation,
  type RetryableErrorCode,
  type ValidPlayProblemV2,
  type ValidSnapshotV2,
  validatePlayProblem,
  validateSnapshotV2,
} from "./index.ts";
import { accepted } from "./test/results.ts";

const snapshotOf = (name: string): ValidSnapshotV2 =>
  accepted(
    validateSnapshotV2(
      (snapshotV2Vectors.valid[name] as { readonly input: unknown }).input,
    ),
  );

// The version 1 problem vectors that carry no Snapshot are valid in version 2.
const problemOf = (name: string): ValidPlayProblemV2 =>
  accepted(
    validatePlayProblem(
      (snapshotVectors.valid[name] as { readonly input: unknown }).input,
    ),
  );

const retryableOf = (problem: ValidPlayProblemV2): boolean => {
  switch (problem.code) {
    case "ENTROPY_UNAVAILABLE": {
      expectTypeOf(problem.retryable).toEqualTypeOf<true>();
      return problem.retryable;
    }
    case "INSUFFICIENT_FUNDS":
    case "ROUND_ACTIVE": {
      expectTypeOf(problem.retryable).toEqualTypeOf<false>();
      return problem.retryable;
    }
    case "UNAVAILABLE": {
      expectTypeOf(problem.retryable).toEqualTypeOf<boolean>();
      return problem.retryable;
    }
    default: {
      return problem.retryable;
    }
  }
};

const stepCount = (snapshot: ValidSnapshotV2): number | undefined =>
  isStepsPresentation(snapshot) ? snapshot.config.steps.length : undefined;

const bookModel = (snapshot: ValidSnapshotV2): string | undefined => {
  if (!isPlaybackPresentation(snapshot)) return undefined;
  expectTypeOf(snapshot.model).toEqualTypeOf<"book">();
  // A book round has no cash-out, so no `cashOutValue`.
  expectTypeOf(snapshot.cashOutValue).toEqualTypeOf<undefined>();
  return snapshot.model;
};

describe("narrowing by presentation", () => {
  it("narrows a steps Snapshot to its StepConfig", () => {
    const snapshot = snapshotOf("config-lifecycle-active");
    expect(isStepsPresentation(snapshot)).toBe(true);
    expect(isPlaybackPresentation(snapshot)).toBe(false);
    expect(stepCount(snapshot)).toBe(1);
  });

  it.each([
    "book-lifecycle-idle",
    "book-lifecycle-starting-waiting",
    "book-lifecycle-won",
  ])("narrows %s to a book round", name => {
    const snapshot = snapshotOf(name);
    expect(isPlaybackPresentation(snapshot)).toBe(true);
    expect(isStepsPresentation(snapshot)).toBe(false);
    expect(bookModel(snapshot)).toBe("book");
  });
});

describe("narrowing the typed error", () => {
  it("types retryable from the code", () => {
    expect(retryableOf(problemOf("problem-entropy-unavailable"))).toBe(true);
    expect(retryableOf(problemOf("problem-insufficient-funds"))).toBe(false);
    expect(retryableOf(problemOf("problem-default-code-unavailable"))).toBe(
      true,
    );
    expect(retryableOf(problemOf("problem-redeem-unavailable"))).toBe(false);
  });
});

/** The retryable codes, spelled once more so the test can compare them. */
const RETRYABLE_CODES = [
  "ENTROPY_UNAVAILABLE",
  "FUNDING_UNCONFIRMED",
  "LANE_LIMIT",
  "PREPARATION_TIMEOUT",
  "PREVIOUS_ROUND_SETTLING",
  "RECORDS_BEHIND",
  "ROUND_VOIDED",
  "UNAVAILABLE",
] as const satisfies readonly RetryableErrorCode[];

/** Follows a path of object keys and array indexes through unknown data. */
const pathIn = (data: unknown, path: readonly (string | number)[]): unknown =>
  path.reduce<unknown>(
    (node, key) =>
      typeof node === "object" && node !== null
        ? (node as Record<string | number, unknown>)[key]
        : undefined,
    data,
  );

describe("RetryableErrorCode", () => {
  it("covers the whole union with the tuple", () => {
    expectTypeOf<RetryableErrorCode>().toEqualTypeOf<
      (typeof RETRYABLE_CODES)[number]
    >();
  });

  it("matches the schema's retryable codes", () => {
    const fromSchema = pathIn(snapshotSchemaV2, [
      "$defs",
      "PlayProblem",
      "allOf",
      0,
      "if",
      "properties",
      "code",
      "enum",
    ]);
    expect(Array.isArray(fromSchema)).toBe(true);
    expect([...(fromSchema as unknown[])].map(String).toSorted()).toEqual([
      ...RETRYABLE_CODES,
    ]);
  });
});
