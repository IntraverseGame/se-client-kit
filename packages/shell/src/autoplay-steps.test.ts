// The strategy of a run of config rounds (RFC-010 section D, ADR-027): read
// and frozen only when it is closed and whole; the random option drawn
// uniformly from the step's options with the injected source, never biased
// toward low options; the cash-out at the strategy's step, compared with the
// Snapshot's `step`.

import { describe, expect, it } from "vitest";

import { readStrategy, stepAction, uniformIndex } from "./autoplay-steps.ts";
import type { AutoplayStrategy } from "./autoplay-types.ts";
import { steps } from "./fixtures/autoplay.ts";
import { scriptedRandom } from "./fixtures/seeded.ts";
import { validated } from "./fixtures/vectors.ts";

const FIXED: AutoplayStrategy = {
  option: { kind: "fixed", option: 1 },
  cashOutStep: 2,
};
const RANDOM: AutoplayStrategy = { option: { kind: "random" }, cashOutStep: 3 };

/** Four big-endian bytes of `value`, one draw of the source. */
const draw = (value: number): Uint8Array => {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value);
  return bytes;
};

describe("the strategy, read (ADR-027)", () => {
  it("takes a fixed or random option and a whole cash-out step, frozen", () => {
    const read = readStrategy(FIXED);
    expect(read).toEqual(FIXED);
    expect(Object.isFrozen(read)).toBe(true);
    expect(Object.isFrozen(read?.option)).toBe(true);
    expect(readStrategy(RANDOM)).toEqual(RANDOM);
    expect(
      readStrategy({ option: { kind: "fixed", option: 0 }, cashOutStep: 1 }),
    ).toBeDefined();
  });

  it.each([
    ["a negative option", { kind: "fixed", option: -1 }, 2],
    ["a fractional option", { kind: "fixed", option: 1.5 }, 2],
    [
      "an option that is not a number",
      { kind: "fixed", option: Number.NaN },
      2,
    ],
    ["an unknown kind", { kind: "multiplier" }, 2],
    ["a cash-out step of 0", { kind: "random" }, 0],
    ["a fractional cash-out step", { kind: "random" }, 1.5],
  ])("refuses %s", (_name, option, cashOutStep) => {
    expect(
      readStrategy({ option, cashOutStep } as AutoplayStrategy),
    ).toBeUndefined();
  });
});

describe("the random option (W-83's injected source)", () => {
  it("is the source's draw modulo the count", () => {
    expect(uniformIndex(scriptedRandom(draw(7)), 4)).toBe(3);
    expect(uniformIndex(scriptedRandom(draw(5)), 3)).toBe(2);
  });

  it("draws again in the range's biased tail, so no option is likelier", () => {
    // 2^32 is 1 more than a multiple of 3: its last value would favour 0.
    const random = scriptedRandom(draw(0xff_ff_ff_ff), draw(4));
    expect(uniformIndex(random, 3)).toBe(1);
    expect(random.draws()).toHaveLength(2);
  });

  it("fails on a source that gives only biased values", () => {
    const tail = Array.from({ length: 64 }, () => draw(0xff_ff_ff_ff));
    expect(() => uniformIndex(scriptedRandom(...tail), 3)).toThrow(RangeError);
  });
});

describe("the action at a step (W-23, W-24 amended for the run)", () => {
  it("moves with the fixed option before the cash-out step, then cashes out", () => {
    const random = scriptedRandom();
    expect(stepAction(steps("active", 2, 1), FIXED, random)).toEqual({
      kind: "move",
      pick: { step: 1, option: 1 },
    });
    expect(stepAction(steps("active", 3, 2), FIXED, random)).toEqual({
      kind: "cash-out",
    });
    expect(random.draws()).toEqual([]);
  });

  it("draws the random option over the step's own option count", () => {
    // Step 2 has four options.
    const random = scriptedRandom(draw(6));
    expect(stepAction(steps("active", 3, 2), RANDOM, random)).toEqual({
      kind: "move",
      pick: { step: 2, option: 2 },
    });
  });

  it("finds the step by its node id, as the bridge's pre-check does", () => {
    // Step 0's node is listed last: its three options, not the four of the
    // node listed first, bound the draw.
    const active = steps("active", 2, 0) as unknown as {
      readonly config: { readonly steps: readonly unknown[] };
    };
    const reordered = validated({
      ...active,
      config: { ...active.config, steps: active.config.steps.toReversed() },
    });
    expect(stepAction(reordered, RANDOM, scriptedRandom(draw(6)))).toEqual({
      kind: "move",
      pick: { step: 0, option: 0 },
    });
  });

  it("takes no action on a round that is not active", () => {
    for (const status of ["idle", "starting", "won", "lost"] as const) {
      expect(
        stepAction(steps(status, 3), FIXED, scriptedRandom()),
      ).toBeUndefined();
    }
  });
});
