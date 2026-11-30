// VT-17, item 9 of check 10 (V-23) and what the actions end with: the verify
// API's replay compared with the path the signed actions play, over page-written
// lists on the terms of the vendored `kernel/public/v1/derive` vectors. The end
// of the actions is information, never a claim that the ending was legal.

import { describe, expect, it } from "vitest";

import {
  action,
  BOARD,
  cashOut,
  matchesAll,
  mismatchOf,
  needsItems,
  picks,
  read,
  replayOf,
  round,
} from "./fixtures/signed-lists.ts";
import { MESSAGES as M } from "./messages.ts";
import type { SignedActionEvidence } from "./round-evidence.ts";
import { endOf, readSignedPath } from "./signed-path.ts";

describe("item 9, the replay agrees", () => {
  const moves = [
    { node: 0, option: 2 },
    { node: 1, option: 0 },
  ];
  const list = picks([0, 1], [2, 0]);

  it("matches when the replay has the same steps", () => {
    expect(matchesAll(read(list))).toBe(true);
  });

  it("a replay with another count of steps is a mismatch", () => {
    const c = mismatchOf(
      read(list, { steps: replayOf(moves.slice(0, 1), BOARD) }).replay,
    );
    expect(c.name).toContain(M["actions.stepCount"]);
    expect(c.recomputed).toBe("2");
    expect(c.evidence).toBe("1");
  });

  it("a replay with another node is a mismatch naming the step", () => {
    const steps = replayOf(
      [
        { node: 0, option: 2 },
        { node: 2, option: 0 },
      ],
      BOARD,
    );
    const c = mismatchOf(read(list, { steps }).replay);
    expect(c.name).toContain("step 2");
    expect(c.name).toContain("node");
    expect(c.recomputed).toBe("1");
    expect(c.evidence).toBe("2");
  });

  it("a replay with another option is a mismatch naming the step", () => {
    const steps = replayOf(
      [
        { node: 0, option: 1 },
        { node: 1, option: 0 },
      ],
      BOARD,
    );
    const c = mismatchOf(read(list, { steps }).replay);
    expect(c.name).toContain("step 1");
    expect(c.name).toContain("tile");
    expect(c.recomputed).toBe("2");
    expect(c.evidence).toBe("1");
  });

  it("a replay with a step more than the signed path is a mismatch", () => {
    const steps = replayOf([...moves, { node: 2, option: 0 }], BOARD);
    expect(mismatchOf(read(list, { steps }).replay).recomputed).toBe("2");
  });

  it("a cancel signed over a replay that played a step is a mismatch", () => {
    const steps = replayOf([{ node: 0, option: 0 }], BOARD);
    const c = mismatchOf(
      read([action(1, "cancel", [], "cancel")], { steps }).replay,
    );
    expect(c.recomputed).toBe("0");
    expect(c.evidence).toBe("1");
  });

  it("a body with no replay: not checked, while the path is still read", () => {
    const result = read(list, { hasReplay: false });
    expect(result.replay).toEqual({ notChecked: M["actions.noReplay"] });
    expect(result.played).toEqual(moves);
  });

  it("is not compared when items 5 to 7 did not match", () => {
    const result = read(picks([1], [0]));
    expect(result.replay).toEqual(needsItems);
  });
});

const play = (list: readonly SignedActionEvidence[]) => {
  const e = round(list);
  return { e, played: readSignedPath(e).played };
};

describe("what the actions end with (information, never legality)", () => {
  it("a cancel", () => {
    const { e, played } = play([action(1, "cancel", [], "cancel")]);
    expect(endOf(e, played)).toBe(M["actions.endCancel"]);
  });

  it("a cash-out after j steps, without needing the losers", () => {
    const { e, played } = play([...picks([0, 1], [0, 0]), cashOut(3, [0, 1])]);
    expect(endOf(e, played)).toBe(`${M["actions.endCashOut"]} 2`);
  });

  it("a last move that lost step j", () => {
    const { e, played } = play(picks([0, 1], [0, 1]));
    expect(endOf(e, played, [[2], [1]])).toBe(`${M["actions.endLost"]} 2`);
  });

  it("a last step that was survived, at a node with no `next`", () => {
    const { e, played } = play(picks([0, 1, 2], [0, 0, 0]));
    expect(endOf(e, played, [[2], [2], [3]])).toBe(M["actions.endSurvived"]);
  });

  it("the actions stop with the round open, when the last pick survived a node with a `next`", () => {
    const { e, played } = play(picks([0, 1], [0, 0]));
    expect(endOf(e, played, [[2], [2]])).toBe(M["actions.endOpen"]);
  });

  it("says nothing of a last pick whose losers were not derived", () => {
    const { e, played } = play(picks([0], [0]));
    expect(endOf(e, played)).toBeUndefined();
    expect(endOf(e, played, [])).toBeUndefined();
  });

  it("says nothing when no path was read, or with no action", () => {
    expect(endOf(round(picks([0], [0])), undefined, [[0]])).toBeUndefined();
    expect(endOf(round([]), [], [])).toBeUndefined();
  });
});
