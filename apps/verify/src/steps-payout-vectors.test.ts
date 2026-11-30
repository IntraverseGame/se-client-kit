// The kernel's `kernel/public/v1/steps-payout` set is vendored (the lock holds
// it under its set id) and has the shape its description gives: a Schedule
// input (terms, a path of node ids, a bet as base-10 text) and either a list
// of steps or an error. This does not replay the set: the page recomputes no
// multi-step payout yet (#290).

import { describe, expect, it } from "vitest";

import { vectorsOf } from "./fixtures/kernel-vectors.ts";

const vectors = vectorsOf("steps-payout");

describe("the vendored kernel/public/v1/steps-payout set", () => {
  it("holds vectors named under its set id", () => {
    expect(vectors.length).toBeGreaterThan(0);
    for (const vector of vectors) {
      expect(vector.id.startsWith("kernel/public/v1/steps-payout/")).toBe(true);
    }
    expect(new Set(vectors.map(v => v.id)).size).toBe(vectors.length);
  });

  it("gives each vector terms, a path, and and a base-10 bet", () => {
    for (const vector of vectors) {
      const { terms, path, bet } = vector.input;
      expect(Array.isArray((terms as { nodes?: unknown }).nodes)).toBe(true);
      expect(Array.isArray(path)).toBe(true);
      expect(typeof bet).toBe("string");
      expect(bet).toMatch(/^(0|[1-9][0-9]*)$/u);
    }
  });

  it("gives each vector without an error a list of steps", () => {
    const withoutError = vectors.filter(v => v.error === undefined);
    expect(withoutError.length).toBeGreaterThan(0);
    expect(withoutError.every(v => Array.isArray(v.expected["steps"]))).toBe(
      true,
    );
  });
});
