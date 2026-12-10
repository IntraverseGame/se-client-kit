// The snapshot package spec, "The start's result" (W-86, T-65):
// `validateStartResult` takes a book start's answer as `unknown` and validates
// its `draw` (`BookDraw`) and `payout` (`Amount`) against the vendored schema,
// both present, never throwing.

import { snapshotV2Vectors } from "@intraverse/se-client-contracts/testing";
import { describe, expect, it } from "vitest";

import { validateStartResult } from "./index.ts";

type Json = Record<string, unknown>;

const won = (): Json => {
  const vector = snapshotV2Vectors.valid["book-lifecycle-won"] as Json;
  return structuredClone(vector["input"]) as Json;
};

/** A start answer as the engine sends it: a receipt, the draw, the payout. */
const answer = (): Json => {
  const snapshot = won();
  const config = snapshot["config"] as Json;
  return {
    receipt: { result: 1 },
    draw: config["draw"],
    payout: snapshot["payout"],
  };
};

const keywordsOf = (body: unknown): string[] => {
  const result = validateStartResult(body);
  return result.ok ? [] : result.issues.map(issue => issue.keyword);
};

const pathsOf = (body: unknown): string[] => {
  const result = validateStartResult(body);
  return result.ok ? [] : result.issues.map(issue => issue.instancePath);
};

describe("validateStartResult (W-86)", () => {
  it("accepts a valid draw and payout and gives them typed", () => {
    const body = answer();
    expect(validateStartResult(body)).toEqual({
      ok: true,
      value: { draw: body["draw"], payout: body["payout"] },
    });
  });

  it("does not read the answer's other members", () => {
    const body = { ...answer(), receipt: "not a receipt", other: 1 };
    expect(validateStartResult(body).ok).toBe(true);
  });

  it("refuses an invalid draw", () => {
    const body = answer();
    (body["draw"] as Json)["index"] = -1;
    expect(keywordsOf(body)).toEqual(["minimum"]);
    expect(pathsOf(body)).toEqual(["/draw/index"]);
    const extra = answer();
    (extra["draw"] as Json)["extra"] = true;
    expect(keywordsOf(extra)).toEqual(["additionalProperties"]);
  });

  it("refuses an invalid payout", () => {
    const body = answer();
    (body["payout"] as Json)["value"] = 200;
    expect(keywordsOf(body)).toEqual(["type"]);
    expect(pathsOf(body)).toEqual(["/payout/value"]);
    const leading = answer();
    (leading["payout"] as Json)["value"] = "0200";
    expect(keywordsOf(leading)).toEqual(["pattern"]);
  });

  it.each(["draw", "payout"])("refuses an answer without its %s", member => {
    const body = answer();
    delete body[member];
    expect(keywordsOf(body)).toEqual(["required"]);
    expect(pathsOf(body)).toEqual([`/${member}`]);
  });

  it("refuses an answer with neither, and a body that is no object", () => {
    expect(keywordsOf({ receipt: {} })).toEqual(["required", "required"]);
    for (const body of [undefined, null, 1, "x", []]) {
      expect(validateStartResult(body).ok).toBe(false);
    }
  });

  it("never throws on a body that is not JSON", () => {
    const getter = Object.defineProperty({}, "draw", {
      enumerable: true,
      get: () => {
        throw new Error("getter");
      },
    });
    expect(keywordsOf(getter)).toEqual(["evaluation"]);
    const proxy = new Proxy(
      {},
      {
        getOwnPropertyDescriptor: () => {
          throw new Error("trap");
        },
      },
    );
    expect(keywordsOf(proxy)).toEqual(["evaluation"]);
    const nested = answer();
    nested["payout"] = Object.defineProperty({}, "value", {
      enumerable: true,
      get: () => {
        throw new Error("getter");
      },
    });
    expect(() => validateStartResult(nested)).not.toThrow();
    expect(validateStartResult(nested).ok).toBe(false);
  });

  // Above V8's limit on spread arguments (about 125 000 here): an issue list
  // appended with a spread throws `RangeError`. Validated once; a slow runner
  // gets the time it needs.
  it(
    "never throws on a draw with very many invalid events, and keeps their order",
    { timeout: 30_000 },
    () => {
      const body = answer();
      const count = 150_000;
      (body["draw"] as Json)["events"] = Array.from({ length: count }, () => 1);
      const paths = pathsOf(body);
      expect(paths.length).toBeGreaterThanOrEqual(count);
      expect(paths[0]).toBe("/draw/events/0");
      expect(paths.at(-1)).toBe(`/draw/events/${count - 1}`);
    },
  );
});
