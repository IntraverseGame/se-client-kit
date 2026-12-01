// VT-19 (specs/verify-page.md, V-12 item 7, #290): how the signed actions end a
// round of more than one step, as a pure function of the last action, the
// derived losers, `closeReason`, and the terms: the ends the vendored steps
// payout vectors and the verify API document cover, and each they do not.

import { describe, expect, it } from "vitest";

import { endOfSteps, type StepsRound } from "./steps-end.ts";

// The `[3, 3, 4]` board: node 0 -> 1 -> 2, whose last node has no `next`.
const terms = [
  { options: 3, losers: 1, next: [1] },
  { options: 3, losers: 1, next: [2] },
  { options: 4, losers: 1, next: [] },
];
// Each step's loser: a pick of this option loses.
const losers = [[2], [0], [1]];

const round = (
  options: readonly number[],
  last: StepsRound["last"] = "action",
  expired = false,
): StepsRound => ({
  picks: options.map((option, node) => ({ node, option })),
  last,
  terms,
  expired,
});

describe("the ends the sources cover", () => {
  it("a cancel is canceled, with no payout", () => {
    expect(endOfSteps(round([], "cancel"), [])).toEqual({ kind: "canceled" });
  });

  it("a pick whose option is among its step's losers is lost", () => {
    expect(endOfSteps(round([0, 0]), losers)).toEqual({ kind: "lost" });
    expect(endOfSteps(round([2]), losers)).toEqual({ kind: "lost" });
  });

  it("a surviving pick of a node with no next is paid over every pick", () => {
    expect(endOfSteps(round([0, 1, 0]), losers)).toEqual({
      kind: "paid",
      survived: 3,
      byTime: false,
    });
  });

  it("a cash-out is paid over the picks before it", () => {
    expect(endOfSteps(round([0, 1], "cash_out"), losers)).toEqual({
      kind: "paid",
      survived: 2,
      byTime: false,
    });
  });

  it("a time limit after a surviving pick of a node with a next is paid, by time", () => {
    expect(endOfSteps(round([0, 1], "action", true), losers)).toEqual({
      kind: "paid",
      survived: 2,
      byTime: true,
    });
  });
});

describe("the ends the sources do not cover are not read", () => {
  it.each([
    ["a cash-out with no survived pick", round([], "cash_out")],
    ["a cash-out at a time limit", round([0, 1], "cash_out", true)],
    ["a cancel at a time limit", round([], "cancel", true)],
    ["a losing pick at a time limit", round([0, 0], "action", true)],
    ["a last pick at a time limit", round([0, 1, 0], "action", true)],
    ["a surviving pick of a node with a next and no time limit", round([0, 1])],
  ])("%s", (_, ended) => {
    expect(endOfSteps(ended, losers)).toBeUndefined();
  });

  it("reads nothing when the losers do not cover the last pick, or the terms lack its node", () => {
    expect(endOfSteps(round([0, 1]), [[2]])).toBeUndefined();
    expect(
      endOfSteps({ ...round([0, 1]), terms: terms.slice(0, 1) }, losers),
    ).toBeUndefined();
  });
});
