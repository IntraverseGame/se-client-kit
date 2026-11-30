// VT-17, item 8 of check 10 (V-23): the closing rules the verify API document
// states, over page-written action lists on the `[3, 3, 4]` board of the
// vendored `kernel/public/v1/derive` vectors (nodes 0, 1, 2 in a chain, node 2
// the last), never over the `closes` signing vectors. Each pick's losers are
// given the way check 7 derives them: tile 2 loses in the lists below unless
// the list says otherwise.

import { describe, expect, it } from "vitest";

import {
  action,
  cashOut,
  picks,
  read,
  round,
} from "./fixtures/signed-lists.ts";
import { MESSAGES as M } from "./messages.ts";
import type { SignedActionEvidence } from "./round-evidence.ts";
import { item8 } from "./signed-closing.ts";
import { isNotChecked } from "./signed-grammar.ts";

const closing = (
  actions: readonly SignedActionEvidence[],
  losers?: readonly (readonly number[])[],
) => item8(round(actions), read(actions).played, losers);

const ran = (
  actions: readonly SignedActionEvidence[],
  losers?: readonly (readonly number[])[],
) => {
  const item = closing(actions, losers);
  if (isNotChecked(item)) throw new TypeError(item.notChecked);
  return item;
};

const violation = (
  actions: readonly SignedActionEvidence[],
  losers?: readonly (readonly number[])[],
) => {
  const item = ran(actions, losers);
  expect(item.matches).toBe(false);
  return item;
};

const cancel = (sequence: number) => action(sequence, "cancel", [], "cancel");
/** Check 7's losers for `count` picks that all survive: tile 2 loses. */
const survive = (count: number): number[][] =>
  Array.from({ length: count }, () => [2]);

describe("item 8, the closing rules", () => {
  it("holds for a list that stops at a surviving pick (a time limit closed it)", () => {
    expect(ran(picks([0, 1], [0, 0]), survive(2)).matches).toBe(true);
  });

  it("holds for picks and then a cash-out", () => {
    expect(
      ran([...picks([0, 1], [0, 0]), cashOut(3, [0, 1])], survive(2)).matches,
    ).toBe(true);
  });

  it("holds for a losing pick as the last action", () => {
    expect(ran(picks([0, 1], [0, 2]), survive(2)).matches).toBe(true);
  });

  it("holds for a last pick as the last action", () => {
    expect(ran(picks([0, 1, 2], [0, 0, 0]), survive(3)).matches).toBe(true);
  });

  it("holds for a cancel that is the only action, with no loser at all", () => {
    expect(ran([cancel(1)]).matches).toBe(true);
  });

  it("an action after a losing pick is a mismatch naming that action and the losing one", () => {
    const c = violation(
      [...picks([0, 1], [0, 2]), cashOut(3, [0, 1])],
      survive(2),
    );
    expect(c.name).toBe(`${M["actions.item8"]}, action 3`);
    expect(c.recomputed).toBe(`${M["actions.afterLosingPick"]} (action 2)`);
    expect(c.evidence).toBe("action 3: cash out");
  });

  it("a pick loses by the losers check 7 derived for its step, not by its tile", () => {
    // Tile 0 of the second pick is its step's loser here.
    const c = violation(
      [...picks([0, 1], [0, 0]), cashOut(3, [0, 1])],
      [[2], [0]],
    );
    expect(c.name).toContain("action 3");
  });

  it("a cash-out after a last pick is a mismatch", () => {
    const c = violation(
      [...picks([0, 1, 2], [0, 0, 0]), cashOut(4, [0, 1, 2])],
      survive(3),
    );
    expect(c.name).toBe(`${M["actions.item8"]}, action 4`);
    expect(c.recomputed).toBe(`${M["actions.afterLastPick"]} (action 3)`);
  });

  it("an action after a cash-out is a mismatch", () => {
    const c = violation(
      [...picks([0, 1], [0, 0]), cashOut(3, [0, 1]), cashOut(4, [0, 1])],
      survive(2),
    );
    expect(c.name).toBe(`${M["actions.item8"]}, action 4`);
    expect(c.recomputed).toBe(`${M["actions.afterCashOut"]} (action 3)`);
  });

  it("a cancel after another action is a mismatch naming the cancel", () => {
    const c = violation([...picks([0], [0]), cancel(2)], survive(1));
    expect(c.name).toBe(`${M["actions.item8"]}, action 2`);
    expect(c.recomputed).toBe(M["actions.cancelAlone"]);
    expect(c.evidence).toBe("2");
  });

  it("a cancel followed by another action is a mismatch, whatever the losers are", () => {
    const [pick] = picks([0], [0]);
    const c = violation([
      cancel(1),
      { ...(pick as SignedActionEvidence), sequence: 2 },
    ]);
    expect(c.name).toBe(`${M["actions.item8"]}, action 1`);
  });

  it("is not checked without losers, or with losers that do not cover the picks", () => {
    const list = picks([0, 1], [0, 0]);
    const reason = { notChecked: M["actions.noLosers"] };
    expect(closing(list)).toEqual(reason);
    expect(closing(list, [[2]])).toEqual(reason);
  });

  it("is not checked when items 5 to 7 did not match (no played path)", () => {
    // The second pick's path does not extend the first's: item 6 mismatches.
    const list = [
      action(1, "pick row 0 tile 0", [0]),
      action(2, "pick row 1 tile 0", [2, 1]),
    ];
    expect(closing(list, survive(2))).toEqual({
      notChecked: M["actions.needsItems"],
    });
  });
});
