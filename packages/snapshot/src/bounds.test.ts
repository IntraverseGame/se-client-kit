// The consumer-side sanity bounds (bounds.ts): every vendored valid Snapshot
// stays within them, and each bound refuses the value the schema alone lets
// through. The inputs are the backend's vectors with one member changed.

import { snapshotVectors } from "@intraverse/se-client-contracts/testing";
import { describe, expect, it } from "vitest";

import {
  checkPlayProblemBounds,
  checkSnapshotBounds,
  EVENT_DATA_MAX_DEPTH,
  EVENT_DATA_MAX_VALUES,
  MAX_OPTION_COUNT,
  PROBLEM_LIMITS,
  validatePlayProblem,
  validateSnapshot,
  type ValidPlayProblem,
  type ValidSnapshot,
} from "./index.ts";
import { accepted, issuesOf, valueOf } from "./test/results.ts";

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- test edits of vector JSON

const vectorInput = (set: "valid" | "invalid", name: string): Json => {
  const file = snapshotVectors[set][name] as { input: Json } | undefined;
  if (file === undefined) throw new Error(`no ${set} vector ${name}`);
  return structuredClone(file.input);
};

/** A schema-valid Snapshot, edited by `change`, as the validator types it. */
const snapshotWith = (name: string, change: (input: Json) => void) => {
  const input = vectorInput("valid", name);
  change(input);
  return accepted(validateSnapshot(input));
};

const paths = (snapshot: ValidSnapshot): string[] =>
  issuesOf(checkSnapshotBounds(snapshot)).map(issue => issue.instancePath);

const withProblem = (fields: Json): ValidPlayProblem =>
  accepted(
    validatePlayProblem({
      type: "https://errors.example.test/unavailable",
      title: "Unavailable",
      status: 503,
      code: "UNAVAILABLE",
      retryable: true,
      ...fields,
    }),
  );

type VectorFile = { readonly definition: string; readonly input: unknown };

const vectorsOf = (definition: string): [string, unknown][] =>
  Object.entries(snapshotVectors.valid)
    .map(([name, file]) => [name, file as VectorFile] as const)
    .filter(([, file]) => file.definition === definition)
    .map(([name, file]) => [name, file.input]);

const STEPS = "cashorcrash-active-row2";
const BOOK = "book-lifecycle-won";
const BOUND = "book-lifecycle-starting-bound";

describe("checkSnapshotBounds", () => {
  it.each(vectorsOf("Snapshot"))(
    "accepts valid/%s, and returns the same value",
    (_name, input) => {
      const snapshot = accepted(validateSnapshot(input));
      const result = checkSnapshotBounds(snapshot);
      expect(issuesOf(result)).toEqual([]);
      expect(valueOf(result)).toBe(snapshot);
    },
  );

  it("refuses an integer beyond 2^53 - 1 and an option count over the cap", () => {
    const snapshot = snapshotWith(STEPS, input => {
      input["version"] = 1e300;
      input["config"].steps[0].index = 2 ** 53;
      input["config"].steps[1].optionCount = MAX_OPTION_COUNT + 1;
      input["config"].steps[2].selectedIndex = 1e21;
    });
    expect(paths(snapshot)).toEqual([
      "/version",
      "/config/steps/0/index",
      "/config/steps/1/optionCount",
      "/config/steps/2/selectedIndex",
    ]);
  });

  it("accepts an option count at the cap", () => {
    const snapshot = snapshotWith(STEPS, input => {
      input["config"].steps[0].optionCount = MAX_OPTION_COUNT;
    });
    expect(paths(snapshot)).toEqual([]);
  });

  it("refuses a block number beyond the safe range", () => {
    const snapshot = snapshotWith(BOUND, input => {
      input["proofs"].randomnessProof.blockNumber = 1e30;
    });
    expect(paths(snapshot)).toEqual(["/proofs/randomnessProof/blockNumber"]);
  });

  it("refuses a URL with userinfo, wherever the schema has one", () => {
    const snapshot = snapshotWith(BOUND, input => {
      input["proofs"].randomnessProof.blockExplorerUrl =
        "https://user:pass@explorer.example.test/block/1";
      input["context"].links = {
        lobby: "https://@lobby.example.test/",
        deposit: "https://deposit.example.test/?next=https://a@b.test",
      };
    });
    expect(paths(snapshot)).toEqual([
      "/context/links/lobby",
      "/proofs/randomnessProof/blockExplorerUrl",
    ]);
  });

  it("refuses a draw and an event index beyond the safe range", () => {
    const snapshot = snapshotWith(BOOK, input => {
      input["config"].draw.index = 2 ** 60;
      input["config"].draw.events[0].index = 2 ** 60;
    });
    expect(paths(snapshot)).toEqual([
      "/config/draw/index",
      "/config/draw/events/0/index",
    ]);
  });

  it("refuses event data nested too deep, and one of too many values", () => {
    let nested: unknown = 1;
    for (let level = 1; level < EVENT_DATA_MAX_DEPTH + 1; level += 1) {
      nested = { a: nested };
    }
    const deep = snapshotWith(BOOK, input => {
      input["config"].draw.events[0].data = nested;
    });
    expect(paths(deep)).toEqual(["/config/draw/events/0/data"]);

    const wide = snapshotWith(BOOK, input => {
      input["config"].draw.events[0].data = {
        list: Array.from({ length: EVENT_DATA_MAX_VALUES }, () => 0),
      };
    });
    // The values are counted over every event, so a later event fails too.
    expect(paths(wide)[0]).toBe("/config/draw/events/0/data");
  });

  it("accepts event data at the depth bound", () => {
    let nested: unknown = 1;
    for (let level = 2; level < EVENT_DATA_MAX_DEPTH + 1; level += 1) {
      nested = { a: nested };
    }
    const snapshot = snapshotWith(BOOK, input => {
      input["config"].draw.events[0].data = nested;
    });
    expect(paths(snapshot)).toEqual([]);
  });

  it("names the keyword `bounds` and holds no value", () => {
    const snapshot = snapshotWith(STEPS, input => {
      input["version"] = 1e300;
    });
    const [issue] = issuesOf(checkSnapshotBounds(snapshot));
    expect(issue).toEqual({
      instancePath: "/version",
      schemaPath: "",
      keyword: "bounds",
    });
  });
});

describe("checkPlayProblemBounds", () => {
  it.each(vectorsOf("PlayProblem"))("accepts valid/%s", (_name, input) => {
    expect(
      issuesOf(checkPlayProblemBounds(accepted(validatePlayProblem(input)))),
    ).toEqual([]);
  });

  it("accepts a problem within the caps", () => {
    const problem = withProblem({
      detail: "x".repeat(PROBLEM_LIMITS.detail),
    });
    const result = checkPlayProblemBounds(problem);
    expect(issuesOf(result)).toEqual([]);
    expect(valueOf(result)).toBe(problem);
  });

  it("refuses a type, title, and detail over their caps", () => {
    const problem = withProblem({
      type: `https://e.example.test/${"x".repeat(PROBLEM_LIMITS.type)}`,
      title: "t".repeat(PROBLEM_LIMITS.title + 1),
      detail: "d".repeat(PROBLEM_LIMITS.detail + 1),
    });
    expect(
      issuesOf(checkPlayProblemBounds(problem)).map(i => i.instancePath),
    ).toEqual(["/type", "/title", "/detail"]);
  });

  it("checks the Snapshot a ROUND_ACTIVE error carries", () => {
    const snapshot = vectorInput("valid", STEPS);
    snapshot["version"] = 1e300;
    const problem = withProblem({
      status: 409,
      code: "ROUND_ACTIVE",
      retryable: false,
      snapshot,
    });
    expect(
      issuesOf(checkPlayProblemBounds(problem)).map(i => i.instancePath),
    ).toEqual(["/snapshot/version"]);
  });
});
