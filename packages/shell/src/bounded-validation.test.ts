// A Snapshot or a Play API error received from the Play API is accepted only
// within the snapshot package's consumer-side bounds (W-28, W-42): one the
// schema allows but a bound refuses is a malformed response, on the same paths
// as a schema refusal.

import { ProblemError } from "@intraverse/se-client-play-client";
import { PROBLEM_LIMITS } from "@intraverse/se-client-snapshot";
import { describe, expect, it } from "vitest";

import { ShellError } from "./errors.ts";
import { vectorInput } from "./fixtures/vectors.ts";
import { snapshotOf } from "./round-request.ts";
import { snapshotReadOf, snapshotReadOfError } from "./snapshot-read.ts";

const REQUEST = { method: "GET", path: "/play/v1/snapshot" } as const;

/** A schema-valid active Snapshot whose `version` is not a safe integer. */
const unsafeVersion = (): Record<string, unknown> => ({
  ...vectorInput("valid", "coinflip-active"),
  version: 2 ** 60,
});

const longTitle = (): Record<string, unknown> => ({
  ...vectorInput("valid", "problem-insufficient-funds"),
  title: "t".repeat(PROBLEM_LIMITS.title + 1),
});

describe("a Snapshot over a bound", () => {
  it("is rejected by the UI's reader", () => {
    expect(snapshotReadOf(unsafeVersion())).toEqual({ kind: "rejected" });
  });

  it("is `snapshot-rejected` for a round flow", () => {
    expect(() => snapshotOf(unsafeVersion())).toThrow(ShellError);
    expect(() => snapshotOf(unsafeVersion())).toThrow(
      "the response is not a valid Snapshot",
    );
  });

  it("is accepted unchanged when it is within them", () => {
    const body = vectorInput("valid", "coinflip-active");
    expect(snapshotReadOf(body)).toEqual({ kind: "snapshot", snapshot: body });
  });
});

describe("a Play API error over a bound", () => {
  it("is rejected, not typed", () => {
    const error = new ProblemError(
      REQUEST,
      { status: 422, code: "INSUFFICIENT_FUNDS", retryable: false },
      longTitle(),
    );
    expect(snapshotReadOfError(error)).toEqual({ kind: "rejected" });
  });
});
