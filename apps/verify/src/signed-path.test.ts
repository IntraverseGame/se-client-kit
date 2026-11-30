// VT-17, items 6 and 7 of check 10 (V-23) and the path check 7 reads (OQ-SA10),
// over page-written action lists on the terms of the vendored
// `kernel/public/v1/derive` vectors (the `[3, 3, 4]` board and the branching
// board). The backend's path reading: a path entry is a node id, a pick's last
// entry is the node picked now, and the tile is only in the text. Item 8 is not
// built and is not here.

import { describe, expect, it } from "vitest";

import {
  action,
  BOARD,
  BRANCH,
  cashOut,
  matchesAll,
  mismatchOf,
  picks,
  read,
  replayOf,
  round,
} from "./fixtures/signed-lists.ts";
import { MESSAGES as M } from "./messages.ts";
import { MAX_ACTIONS, playedPathOf } from "./signed-path.ts";

describe("a canonical list of picks on the [3, 3, 4] board", () => {
  it("matches every item, and derives the played path (node and tile of each pick)", () => {
    const result = read(picks([0, 1, 2], [2, 0, 3]));
    expect(matchesAll(result)).toBe(true);
    expect(result.played).toEqual([
      { node: 0, option: 2 },
      { node: 1, option: 0 },
      { node: 2, option: 3 },
    ]);
  });

  it("a cash-out's path is the survived node ids of the last pick", () => {
    const list = [...picks([0, 1], [1, 1]), cashOut(3, [0, 1])];
    const result = read(list);
    expect(matchesAll(result)).toBe(true);
    expect(result.played).toEqual([
      { node: 0, option: 1 },
      { node: 1, option: 1 },
    ]);
  });

  it("a cancel alone plays no step, and every item matches", () => {
    const result = read([action(1, "cancel", [], "cancel")]);
    expect(matchesAll(result)).toBe(true);
    expect(result.played).toEqual([]);
  });

  it("a cash-out with no pick before it has an empty path (item 8 judges it, not these)", () => {
    expect(matchesAll(read([cashOut(1, [])]))).toBe(true);
  });

  it("the branching board: a path that skips a node is inside the terms", () => {
    const result = read(picks([0, 2, 3], [0, 1, 4]), { terms: BRANCH });
    expect(matchesAll(result)).toBe(true);
    expect(result.played?.map(m => m.node)).toEqual([0, 2, 3]);
  });
});

describe("item 6, the played path", () => {
  it("a pick whose path does not extend the previous pick's is a mismatch", () => {
    const list = [...picks([0], [0]), action(2, "pick row 1 tile 0", [3, 1])];
    const c = mismatchOf(read(list).path);
    expect(c.name).toContain("action 2");
    expect(c.recomputed).toBe("[0]");
    expect(c.evidence).toBe("[3]");
  });

  it("a second pick that restarts at row 0 is a mismatch (r is counted from 0, in order)", () => {
    const list = [...picks([0], [0]), action(2, "pick row 0 tile 1", [0])];
    expect(mismatchOf(read(list).path).name).toContain("action 2");
  });

  it("a first pick whose path is not one node long is a mismatch", () => {
    const c = mismatchOf(read([action(1, "pick row 1 tile 0", [0, 1])]).path);
    expect(c.recomputed).toBe("[]");
    expect(c.evidence).toBe("[0]");
  });

  it.each([
    ["an extra entry", [0, 1, 2]],
    ["a missing entry", [0]],
    ["another node", [0, 2]],
    ["an empty path", []],
  ])("a cash-out path with %s is not the last pick's path", (_name, path) => {
    const list = [...picks([0, 1], [0, 0]), cashOut(3, path)];
    const c = mismatchOf(read(list).path);
    expect(c.name).toContain("action 3");
    expect(c.recomputed).toBe("[0, 1]");
  });

  it("a cash-out after a cash-out keeps the last pick's path", () => {
    const list = [...picks([0], [0]), cashOut(2, [0]), cashOut(3, [0])];
    expect(matchesAll(read(list))).toBe(true);
  });
});

describe("item 7, a pick inside the terms", () => {
  it("the first node is nodes[0]", () => {
    const result = read([action(1, "pick row 0 tile 0", [1])]);
    const c = mismatchOf(result.terms);
    expect(c.name).toContain("action 1");
    expect(c.recomputed).toBe("0");
    expect(c.evidence).toBe("1");
    expect(result.played).toBeUndefined();
  });

  it("a node that is not in the `next` of the node before", () => {
    // Node 3 exists on the branching board, but node 0's `next` is [1, 2].
    const list = picks([0, 3], [0, 0]);
    const c = mismatchOf(read(list, { terms: BRANCH }).terms);
    expect(c.name).toContain("action 2");
    expect(c.recomputed).toBe(`${M["actions.oneOf"]} 1, 2`);
    expect(c.evidence).toBe("3");
  });

  it("a node after a last node (no `next`) is not reachable", () => {
    const list = picks([0, 1], [0, 0]);
    const c = mismatchOf(
      read(list, { terms: [{ options: 3, losers: 1, next: [] }] }).terms,
    );
    expect(c.recomputed).toBe(`${M["actions.oneOf"]} ${M["actions.noNext"]}`);
  });

  it("a node the terms lack", () => {
    const c = mismatchOf(read(picks([0], [0]), { terms: [] }).terms);
    expect(c.matches).toBe(false);
  });

  it("a tile at the node's options is a mismatch, below it matches", () => {
    // Node 0 has three options: tile 2 is the last one, tile 3 is outside.
    expect(matchesAll(read(picks([0], [2])))).toBe(true);
    const c = mismatchOf(read(picks([0], [3])).terms);
    expect(c.name).toContain("tile");
    expect(c.recomputed).toBe(`${M["actions.below"]} 3`);
    expect(c.evidence).toBe("3");
  });

  it("names the first failing pick, whatever the later ones are", () => {
    const list = picks([0, 1, 2], [0, 9, 9]);
    expect(mismatchOf(read(list).terms).name).toContain("action 2");
  });
});

describe("playedPathOf, the path check 7 reads (OQ-SA10)", () => {
  it("is the signed path when items 5 to 7 matched, even if the replay differs", () => {
    const list = picks([0, 1], [2, 0]);
    const lying = replayOf([{ node: 0, option: 0 }], BOARD);
    expect(playedPathOf(round(list, { steps: lying }))).toEqual([
      { node: 0, option: 2 },
      { node: 1, option: 0 },
    ]);
  });

  it.each([
    ["an empty list", []],
    ["a text outside the grammar", [action(1, "spin", [0])]],
    ["a node outside the terms", picks([2], [0])],
    ["a tile outside the node", picks([0], [3])],
    [
      "a path that does not extend",
      [...picks([0], [0]), action(2, "pick row 1 tile 0", [1, 1])],
    ],
  ])("is the replay's (undefined) for %s", (_name, list) => {
    expect(playedPathOf(round(list))).toBeUndefined();
  });

  it("is undefined over the action limit: the list is not read", () => {
    const list = Array.from({ length: MAX_ACTIONS + 1 }, (_, i) =>
      action(i + 1, "cancel", [], "cancel"),
    );
    expect(playedPathOf(round(list))).toBeUndefined();
  });
});
