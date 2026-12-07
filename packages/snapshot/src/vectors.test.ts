// T-5 (specs/wrapper.md): every `valid/` vector validates and every `invalid/`
// vector fails at its `failsAt` pointer. Every `signature/` vector is a valid
// Snapshot; its verdict belongs to the shell's W-26 checks, not to this
// package. The vectors come from the contracts package's test-only entry, as
// copied from the backend; they are never regenerated from this code.

import {
  snapshotV2Vectors,
  snapshotVectors,
} from "@intraverse/se-client-contracts/testing";
import { describe, expect, it } from "vitest";

import {
  type ValidationResult,
  validateAmountRequest,
  validateAnySnapshot,
  validatePlayProblem,
  validateSnapshot,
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
  Snapshot: validateSnapshot,
  PlayProblem: validatePlayProblem,
  AmountRequest: validateAmountRequest,
};

const run = (vector: Vector): ValidationResult<unknown> =>
  validators[vector.definition](vector.input);

/** Whether a JSON Pointer is `pointer` itself or a location inside it. */
const isAtOrBelow = (path: string, pointer: string | undefined): boolean =>
  pointer !== undefined && (path === pointer || path.startsWith(`${pointer}/`));

const valid = Object.entries(snapshotVectors.valid).map(([name, file]) => ({
  name,
  vector: readVector(name, file),
}));
const invalid = Object.entries(snapshotVectors.invalid).map(([name, file]) => ({
  name,
  vector: readVector(name, file),
}));

const signature = Object.entries(snapshotVectors.signature).map(
  ([name, file]) => ({ name, vector: readVector(name, file) }),
);

describe("Snapshot vectors", () => {
  it("has vectors in every set", () => {
    expect(valid.length).toBeGreaterThan(0);
    expect(invalid.length).toBeGreaterThan(0);
    expect(signature.length).toBeGreaterThan(0);
  });

  it("files every vector under the set its expectation names", () => {
    expect(valid.every(v => v.vector.expected === "valid")).toBe(true);
    expect(invalid.every(v => v.vector.expected === "invalid")).toBe(true);
    expect(invalid.every(v => typeof v.vector.failsAt === "string")).toBe(true);
    expect(signature.every(v => v.vector.expected === "valid")).toBe(true);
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

  it.each(signature)("accepts signature/$name as a Snapshot", ({ vector }) => {
    expect(vector.definition).toBe("Snapshot");
    const result = run(vector);
    expect(issuesOf(result)).toEqual([]);
    expect(valueOf(result)).toBe(vector.input);
  });

  it("includes the pattern-trailing-newline case", () => {
    expect(invalid.map(v => v.name)).toContain("pattern-trailing-newline");
  });
});

// T-5, version 2: the `snapshot-v2/` vectors, each through the version 2
// evaluator (`schema-v1-value` is a version 2 file whose `schema` member is
// the version 1 value, so only that evaluator can fail it at `/schema`).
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
    // The dispatch picks version 2 from `schema`, and version 1 refuses it.
    expect(valueOf(validateAnySnapshot(vector.input))).toBe(vector.input);
    expect(issuesOf(validateSnapshot(vector.input))[0]?.instancePath).toBe(
      "/schema",
    );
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

  it.each(invalid2.filter(v => v.name !== "schema-v1-value"))(
    "also rejects snapshot-v2/invalid/$name through the dispatch",
    ({ vector }) => {
      expect(validateAnySnapshot(vector.input).ok).toBe(false);
    },
  );

  it("dispatches schema-v1-value as version 1, whose schema refuses the v2 members", () => {
    const vector = invalid2.find(v => v.name === "schema-v1-value")?.vector;
    const issues = issuesOf(validateAnySnapshot(vector?.input));
    // Not at the vector's `/schema`: version 1's schema fails it at `/start`.
    expect(issues[0]?.instancePath).toBe("/start");
    expect(issues.map(issue => issue.keyword)).not.toContain("unsupported");
  });

  it("refuses an unknown schema version at /schema, as version 1 always did", () => {
    const input = {
      ...(valid2[0]?.vector.input as object),
      schema: "se.snapshot/3",
    };
    expect(issuesOf(validateAnySnapshot(input))[0]?.instancePath).toBe(
      "/schema",
    );
    expect(validateAnySnapshot({}).ok).toBe(false);
  });
});
