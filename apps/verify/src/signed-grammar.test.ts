// VT-17, item 5 of check 10 (V-23): the grammar of each action's text, over
// page-written lists on the terms of the vendored `kernel/public/v1/derive`
// vectors. A text outside the grammar leaves items 5 to 9 "not checked", never
// a mismatch (OQ-SA5); a text that is canonical for another kind, or a row that
// is not `len(path) - 1`, is a mismatch.

import { describe, expect, it } from "vitest";

import {
  action,
  mismatchOf,
  needsItems,
  picks,
  read,
} from "./fixtures/signed-lists.ts";
import { MESSAGES as M } from "./messages.ts";
import { isNotChecked } from "./signed-grammar.ts";

describe("item 5, the grammar (a text outside it is not checked, never a mismatch)", () => {
  it.each([
    "pick row 00 tile 1",
    "Pick row 0 tile 1",
    "pick  row 0 tile 1",
    "pick row 0 tile 01",
    "pick row 0 tile 1 ",
    "pick row 0 tile -1",
    "pick row 0 tile 1\n",
    "pick row 0 tile 1.0",
    "pick row 99999999999999999999 tile 1",
    "spin",
    "",
    "cash out ",
    "Cash out",
    "cancel!",
  ])("%j is outside the grammar: item 5 to 9 not checked", text => {
    const result = read([action(1, text, [0])]);
    expect(isNotChecked(result.grammar)).toBe(true);
    expect(result.grammar).toEqual({
      notChecked: `${M["actions.outsideGrammar"]} (action 1)`,
    });
    expect(result.path).toEqual(needsItems);
    expect(result.terms).toEqual(needsItems);
    expect(result.replay).toEqual(needsItems);
    expect(result.played).toBeUndefined();
  });

  it("an action outside the grammar among canonical ones names its sequence", () => {
    const list = [...picks([0], [1]), action(2, "spin", [0], "action")];
    expect(read(list).grammar).toEqual({
      notChecked: `${M["actions.outsideGrammar"]} (action 2)`,
    });
  });

  it("a mismatch outranks an action outside the grammar", () => {
    const list = [
      action(1, "spin", [], "action"),
      action(2, "cash out", [0], "action"),
    ];
    const c = mismatchOf(read(list).grammar);
    expect(c.name).toContain("action 2");
  });

  it.each([
    [
      "a cash-out whose text is a pick",
      action(1, "pick row 0 tile 1", [0], "cash_out"),
      "cash out",
    ],
    [
      "a move whose text is a cash-out",
      action(1, "cash out", [0], "action"),
      "pick row 0 tile <o>",
    ],
    [
      "a move whose text is a cancel",
      action(1, "cancel", [0], "action"),
      "pick row 0 tile <o>",
    ],
    [
      "a cancel whose text is a pick",
      action(1, "pick row 0 tile 0", [], "cancel"),
      "cancel",
    ],
    [
      "a cash-out with a tile in its text",
      action(1, "pick row 1 tile 0", [0, 1], "cash_out"),
      "cash out",
    ],
    [
      "a row that is not len(path) - 1",
      action(1, "pick row 1 tile 0", [0]),
      "pick row 0 tile 0",
    ],
    [
      "a row below len(path) - 1",
      action(1, "pick row 0 tile 0", [0, 1]),
      "pick row 1 tile 0",
    ],
    [
      "a move with no path",
      action(1, "pick row 0 tile 1", []),
      M["actions.emptyPath"],
    ],
  ])("%s is a mismatch of item 5", (_name, a, canonical) => {
    const result = read([a]);
    const c = mismatchOf(result.grammar);
    expect(c.name).toContain("action 1");
    expect(c.recomputed).toBe(canonical);
    expect(c.evidence).toBe(a.action);
    // The path is not read from a list whose texts do not match.
    expect(result.path).toEqual(needsItems);
    expect(result.played).toBeUndefined();
  });

  it("a node id outside 0 to 255 is a mismatch of item 5, not an exception", () => {
    const c = mismatchOf(
      read([action(1, "cash out", [256], "cash_out")]).grammar,
    );
    expect(c.recomputed).toBe(M["actions.invalidPath"]);
    expect(c.evidence).toBe("cash out");
  });

  it("a cancel with a path is a mismatch of item 5", () => {
    const c = mismatchOf(read([action(1, "cancel", [0], "cancel")]).grammar);
    expect(c.name).toContain("path");
    expect(c.recomputed).toBe("[]");
    expect(c.evidence).toBe("[0]");
  });
});
