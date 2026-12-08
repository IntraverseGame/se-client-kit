// T-5 (specs/wrapper.md): every `valid/` vector validates and every `invalid/`
// vector fails at its `failsAt` pointer. The vectors come from the contracts
// package's test-only entry, as copied from the backend; they are never
// regenerated from this code. Of the version 1 set only the request-side
// amount and the typed errors that carry no Snapshot still apply: the
// package validates `se.snapshot/2` alone.

import {
  snapshotV2Vectors,
  snapshotVectors,
} from "@intraverse/se-client-contracts/testing";
import { describe, expect, it } from "vitest";

import {
  type ValidationResult,
  validateAmountRequest,
  validatePlayProblem,
  validateSnapshotV2,
} from "./index.ts";
import { issuesOf, valueOf } from "./test/results.ts";

type Vector = {
  readonly vector: string;
  readonly definition: "Snapshot" | "PlayProblem" | "AmountRequest";
  readonly expected: "valid" | "invalid";
  readonly failsAt?: string;
  readonly input: unknown;
};

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Reads a vector file, failing loudly on a shape this runner does not know. */
const readVector = (name: string, file: unknown): Vector => {
  if (
    !isRecord(file) ||
    typeof file["vector"] !== "string" ||
    !["Snapshot", "PlayProblem", "AmountRequest"].includes(
      String(file["definition"]),
    ) ||
    !["valid", "invalid"].includes(String(file["expected"])) ||
    !Object.hasOwn(file, "input") ||
    (file["failsAt"] !== undefined && typeof file["failsAt"] !== "string")
  ) {
    throw new Error(`vector ${name}: unknown vector file shape`);
  }
  return file as Vector;
};

const validators: Record<
  Vector["definition"],
  (input: unknown) => ValidationResult<unknown>
> = {
  Snapshot: validateSnapshotV2,
  PlayProblem: validatePlayProblem,
  AmountRequest: validateAmountRequest,
};

const run = (vector: Vector): ValidationResult<unknown> =>
  validators[vector.definition](vector.input);

/** Whether a JSON Pointer is `pointer` itself or a location inside it. */
const isAtOrBelow = (path: string, pointer: string | undefined): boolean =>
  pointer !== undefined && (path === pointer || path.startsWith(`${pointer}/`));

// A version 1 vector applies when it is not a Snapshot and carries none.
const appliesToV2 = (vector: Vector): boolean =>
  vector.definition === "AmountRequest" ||
  (vector.definition === "PlayProblem" &&
    !(isRecord(vector.input) && "snapshot" in vector.input));

const entries = (
  set: Readonly<Record<string, unknown>>,
): { name: string; vector: Vector }[] =>
  Object.entries(set)
    .map(([name, file]) => ({ name, vector: readVector(name, file) }))
    .filter(({ vector }) => appliesToV2(vector));

const valid = entries(snapshotVectors.valid);
const invalid = entries(snapshotVectors.invalid);

describe("Version 1 request and error vectors", () => {
  it("has vectors in every set", () => {
    expect(valid.length).toBeGreaterThan(0);
    expect(invalid.length).toBeGreaterThan(0);
  });

  it("files every vector under the set its expectation names", () => {
    expect(valid.every(v => v.vector.expected === "valid")).toBe(true);
    expect(invalid.every(v => v.vector.expected === "invalid")).toBe(true);
    expect(invalid.every(v => typeof v.vector.failsAt === "string")).toBe(true);
  });

  it.each(valid)("accepts valid/$name", ({ vector }) => {
    const result = run(vector);
    expect(issuesOf(result)).toEqual([]);
    expect(valueOf(result)).toBe(vector.input);
  });

  it.each(invalid)("rejects invalid/$name at its failsAt", ({ vector }) => {
    const issues = issuesOf(run(vector));
    // The first failure, which the Wrapper logs (W-28), is the vector's.
    expect(issues[0]?.instancePath).toBe(vector.failsAt);
    expect(issues.map(issue => issue.keyword)).not.toContain("unsupported");
  });

  it.each(invalid)(
    "reports every issue of invalid/$name at or below its failsAt",
    ({ vector }) => {
      // Each invalid vector breaks only its own rule: no issue the validator
      // reports falls outside the vector's failsAt.
      const outside = issuesOf(run(vector))
        .map(issue => issue.instancePath)
        .filter(path => !isAtOrBelow(path, vector.failsAt));
      expect(outside).toEqual([]);
    },
  );
});

// T-5, version 2: the `snapshot-v2/` vectors (`schema-v1-value` is a file whose
// `schema` member is the version 1 value: it fails at `/schema`).
const valid2 = Object.entries(snapshotV2Vectors.valid).map(([name, file]) => ({
  name,
  vector: readVector(name, file),
}));
const invalid2 = Object.entries(snapshotV2Vectors.invalid).map(
  ([name, file]) => ({ name, vector: readVector(name, file) }),
);

describe("Snapshot version 2 vectors", () => {
  it("has vectors in both sets", () => {
    expect(valid2.length).toBeGreaterThan(0);
    expect(invalid2.length).toBeGreaterThan(0);
  });

  it.each(valid2)("accepts snapshot-v2/valid/$name", ({ vector }) => {
    const result = validateSnapshotV2(vector.input);
    expect(issuesOf(result)).toEqual([]);
    expect(valueOf(result)).toBe(vector.input);
  });

  it.each(invalid2)(
    "rejects snapshot-v2/invalid/$name at its failsAt",
    ({ vector }) => {
      const issues = issuesOf(validateSnapshotV2(vector.input));
      expect(issues[0]?.instancePath).toBe(vector.failsAt);
      expect(issues.map(issue => issue.keyword)).not.toContain("unsupported");
      expect(
        issues
          .map(issue => issue.instancePath)
          .filter(path => !isAtOrBelow(path, vector.failsAt)),
      ).toEqual([]);
    },
  );

  it("refuses an unknown schema version at /schema", () => {
    const input = {
      ...(valid2[0]?.vector.input as object),
      schema: "se.snapshot/3",
    };
    expect(issuesOf(validateSnapshotV2(input))[0]?.instancePath).toBe(
      "/schema",
    );
    expect(validateSnapshotV2({}).ok).toBe(false);
  });
});
