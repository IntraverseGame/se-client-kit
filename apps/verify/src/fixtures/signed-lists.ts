// Test-only: page-written lists of signed actions on the terms of the vendored
// `kernel/public/v1/derive` vectors (the `[3, 3, 4]` board and the branching
// board), for the tests of items 5 to 7 and 9 of check 10 (V-23) and of check
// 7's path source: canonical picks and cash-outs, the API's replay of them, and
// the evidence of a round that plays them.

import { expect } from "vitest";

import type { Comparison } from "../fairness-checks.ts";
import { MESSAGES as M } from "../messages.ts";
import type {
  RoundEvidence,
  SignedActionEvidence,
  TermsNodeEvidence,
} from "../round-evidence.ts";
import { isNotChecked, type Item } from "../signed-grammar.ts";
import {
  type PlayedMove,
  readSignedPath,
  type SignedPath,
} from "../signed-path.ts";
import { termsNodes } from "./kernel-vectors.ts";
import { evidence } from "./page.ts";
import { vector } from "./reference-reveals.ts";

export const BOARD = termsNodes(vector("derive", "derive/board-3-3-4"));
export const BRANCH = termsNodes(vector("derive", "derive/branch-0-2-3"));
const HASH = `0x${"ab".repeat(32)}`;

export const action = (
  sequence: number,
  text: string,
  path: readonly number[],
  kind: SignedActionEvidence["kind"] = "action",
): SignedActionEvidence => ({
  sequence,
  kind,
  action: text,
  path,
  previous: HASH,
  signature: "0x",
});

/** The picks of `path` (node ids) with `tiles`, canonical, from sequence 1. */
export const picks = (
  path: readonly number[],
  tiles: readonly number[],
): SignedActionEvidence[] =>
  path.map((_, row) =>
    action(
      row + 1,
      `pick row ${String(row)} tile ${String(tiles[row])}`,
      path.slice(0, row + 1),
    ),
  );

export const cashOut = (sequence: number, path: readonly number[]) =>
  action(sequence, "cash out", path, "cash_out");

/** The API's replay of `moves` over `terms`. */
export const replayOf = (
  moves: readonly PlayedMove[],
  terms: readonly TermsNodeEvidence[],
): RoundEvidence["steps"] =>
  moves.map(({ node, option }) => ({
    node,
    optionCount: terms[node]?.options ?? 0,
    selectedIndex: option,
    losers: [0],
  }));

type Over = {
  readonly terms?: readonly TermsNodeEvidence[];
  readonly steps?: RoundEvidence["steps"];
  readonly hasReplay?: boolean;
};

/** A round whose signed actions are `actions`, with a replay that agrees. */
export const round = (
  actions: readonly SignedActionEvidence[],
  over: Over = {},
): RoundEvidence => {
  const terms = over.terms ?? BOARD;
  const moves = actions.flatMap(a => {
    const tile = /^pick row \d+ tile (\d+)$/u.exec(a.action)?.[1];
    return a.kind === "action" && tile !== undefined && a.path.length > 0
      ? [{ node: a.path.at(-1) as number, option: Number(tile) }]
      : [];
  });
  return evidence({
    terms,
    actions,
    steps: over.steps ?? replayOf(moves, terms),
    hasReplay: over.hasReplay ?? true,
  });
};

export const read = (
  actions: readonly SignedActionEvidence[],
  over: Over = {},
) => readSignedPath(round(actions, over));

const comparisonOf = (item: Item): Comparison => {
  if (isNotChecked(item))
    throw new TypeError(`not checked: ${item.notChecked}`);
  return item;
};
export const mismatchOf = (item: Item): Comparison => {
  const c = comparisonOf(item);
  expect(c.matches).toBe(false);
  return c;
};
const itemsOf = (result: SignedPath): readonly Item[] => [
  result.grammar,
  result.path,
  result.terms,
  result.replay,
];
/** Whether every item ran and matched. */
export const matchesAll = (result: SignedPath): boolean =>
  itemsOf(result).every(item => !isNotChecked(item) && item.matches);
export const needsItems = { notChecked: M["actions.needsItems"] };

const PICK = /^pick row \d+ tile (\d+)$/u;

/**
 * The terms the picks of `actions` play on, a chain of nodes of three options
 * (each node's `next` is the one after it), and the replay that played them; a
 * list with no pick keeps the caller's terms and has an empty replay.
 */
export const playedBy = (
  actions: readonly SignedActionEvidence[],
): Pick<RoundEvidence, "steps"> & Partial<Pick<RoundEvidence, "terms">> => {
  const moves = actions.flatMap(a => {
    const tile = PICK.exec(a.action)?.[1];
    const node = a.path.at(-1);
    return a.kind === "action" && tile !== undefined && node !== undefined
      ? [{ node, tile: Number(tile) }]
      : [];
  });
  const depth = Math.max(0, ...actions.map(a => a.path.length));
  return {
    ...(moves.length === 0
      ? {}
      : {
          terms: Array.from({ length: depth }, (_, node) => ({
            options: 3,
            losers: 1,
            next: node + 1 < depth ? [node + 1] : [],
          })),
        }),
    steps: moves.map(({ node, tile }) => ({
      node,
      optionCount: 3,
      selectedIndex: tile,
      losers: [0],
    })),
  };
};
