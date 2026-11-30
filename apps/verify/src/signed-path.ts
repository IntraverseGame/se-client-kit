// Check 10 (V-23), items 6, 7, and 9, and the path the signed actions play.
// Item 6: the played path, a pick's path being the previous pick's node ids and
// then the node picked now (the backend's reading: a path entry is a node id,
// the tile only in the text). Item 7: each node is in the terms, the first is
// `nodes[0]`, each next is in the `next` of the node before, and each tile is
// below its node's `options`. Item 9: the verify API's replay plays the same
// steps. Item 5, the grammar, is `signed-grammar.ts`; items 1 to 4 authenticate
// the list (`signed-actions-check.ts`). Item 8, the closing rules, is not built
// (the TODO(#292) in the spec). Pure: no clock, no fetch.

import type { Comparison } from "./fairness-checks.ts";
import { MESSAGES as M } from "./messages.ts";
import type { RoundEvidence, SignedActionEvidence } from "./round-evidence.ts";
import {
  firstFailing,
  isNotChecked,
  type Item,
  item5,
  NONE,
  pathText,
  readText,
} from "./signed-grammar.ts";

/** The most actions the page authenticates: each costs a signature recovery. */
export const MAX_ACTIONS = 1000;

/** One step the signed actions played: a node and the tile picked in it. */
export type PlayedMove = { readonly node: number; readonly option: number };

export type SignedPath = {
  readonly grammar: Item;
  readonly path: Item;
  readonly terms: Item;
  readonly replay: Item;
  /** The played steps, when items 5 to 7 matched; check 7 reads them (OQ-SA10). */
  readonly played: readonly PlayedMove[] | undefined;
};

type Pick = {
  readonly sequence: number;
  readonly path: readonly number[];
  readonly option: number;
};

const PATH_LABELS = {
  recomputed: M["actions.expectedPath"],
  evidence: M["actions.signedPath"],
} as const;

/** Item 6 over actions whose texts matched: the picks, and the item. */
const item6 = (
  actions: readonly SignedActionEvidence[],
): { readonly item: Item; readonly picks: readonly Pick[] } => {
  const comparisons: Comparison[] = [];
  const picks: Pick[] = [];
  let survived: readonly number[] = [];
  const compare = (
    name: string,
    expected: readonly number[],
    given: readonly number[],
  ): void => {
    comparisons.push({
      name: `${M["actions.item6"]}, action ${name}`,
      recomputed: pathText(expected),
      evidence: pathText(given),
      matches: pathText(expected) === pathText(given),
      labels: PATH_LABELS,
    });
  };
  for (const a of actions) {
    const text = readText(a.action);
    if (a.kind === "action" && text?.tile !== undefined) {
      compare(String(a.sequence), survived, a.path.slice(0, -1));
      picks.push({ sequence: a.sequence, path: a.path, option: text.tile });
      survived = a.path;
    } else if (a.kind === "cash_out") {
      compare(String(a.sequence), survived, a.path);
    }
  }
  const item = firstFailing(comparisons) ?? {
    name: M["actions.item6"],
    recomputed: pathText([]),
    evidence: pathText([]),
    matches: true,
    labels: PATH_LABELS,
  };
  return { item, picks };
};

const item7 = (picks: readonly Pick[], terms: RoundEvidence["terms"]): Item => {
  const comparisons: Comparison[] = [];
  const labels = {
    recomputed: M["actions.allowed"],
    evidence: M["actions.signedValue"],
  };
  let before: number | undefined;
  for (const pick of picks) {
    const node = pick.path.at(-1) ?? -1;
    const name = `${M["actions.item7"]}, action ${String(pick.sequence)}`;
    const next = before === undefined ? undefined : terms[before]?.next;
    const reachable =
      before === undefined ? node === 0 : (next?.includes(node) ?? false);
    const options = terms[node]?.options;
    comparisons.push(
      {
        name: `${name}, node`,
        recomputed:
          next === undefined
            ? "0"
            : `${M["actions.oneOf"]} ${next.length === 0 ? M["actions.noNext"] : next.join(", ")}`,
        evidence: String(node),
        matches: reachable && options !== undefined,
        labels,
      },
      {
        name: `${name}, tile`,
        recomputed:
          options === undefined
            ? M["actions.noNode"]
            : `${M["actions.below"]} ${String(options)}`,
        evidence: String(pick.option),
        matches: options !== undefined && pick.option < options,
        labels,
      },
    );
    before = node;
  }
  return (
    firstFailing(comparisons) ?? { ...NONE, name: M["actions.item7"], labels }
  );
};

const item9 = (
  played: readonly PlayedMove[],
  replay: RoundEvidence["steps"],
): Item => {
  const labels = {
    recomputed: M["actions.signedPath"],
    evidence: M["actions.replayPath"],
  };
  const comparisons: Comparison[] = [
    {
      name: `${M["actions.item9"]}, ${M["actions.stepCount"]}`,
      recomputed: String(played.length),
      evidence: String(replay.length),
      matches: played.length === replay.length,
      labels,
    },
  ];
  for (let j = 0; j < Math.max(played.length, replay.length); j += 1) {
    const [signed, api] = [played[j], replay[j]];
    const name = `${M["actions.item9"]}, step ${String(j + 1)}`;
    comparisons.push(
      {
        name: `${name}, node`,
        recomputed: signed === undefined ? undefined : String(signed.node),
        evidence: api === undefined ? undefined : String(api.node),
        matches: signed !== undefined && signed.node === api?.node,
        labels,
      },
      {
        name: `${name}, tile`,
        recomputed: signed === undefined ? undefined : String(signed.option),
        evidence:
          api?.selectedIndex === undefined
            ? undefined
            : String(api.selectedIndex),
        matches: signed !== undefined && signed.option === api?.selectedIndex,
        labels,
      },
    );
  }
  return firstFailing(comparisons) ?? { ...NONE, name: M["actions.item9"] };
};

const ran = (item: Item): item is Comparison =>
  !isNotChecked(item) && item.matches;

/**
 * Items 5 to 7 and 9 over `evidence`'s actions (never empty here: the caller
 * handles an empty list and one over the limit). Items 6 and 7 read the path,
 * so they run only once item 5 matched; item 9 compares the replay with the
 * path, so it runs only once items 5 to 7 matched. The path is derived when
 * items 5 to 7 matched.
 */
export const readSignedPath = (evidence: RoundEvidence): SignedPath => {
  const { actions, terms, steps, hasReplay } = evidence;
  const grammar = item5(actions);
  const unread: Item = { notChecked: M["actions.needsItems"] };
  if (!ran(grammar)) {
    return {
      grammar,
      path: unread,
      terms: unread,
      replay: unread,
      played: undefined,
    };
  }
  const { item: path, picks } = item6(actions);
  const inTerms = item7(picks, terms);
  if (!ran(path) || !ran(inTerms)) {
    return { grammar, path, terms: inTerms, replay: unread, played: undefined };
  }
  const played = picks.map((pick): PlayedMove => ({
    node: pick.path.at(-1) ?? -1,
    option: pick.option,
  }));
  return {
    grammar,
    path,
    terms: inTerms,
    replay: hasReplay
      ? item9(played, steps)
      : { notChecked: M["actions.noReplay"] },
    played,
  };
};

/**
 * What the actions end with, as information and never as a claim that the
 * ending was legal (item 8): from the last action, the played path, and the
 * losers check 7 derived for it (`undefined` when it derived none). A pick as
 * the last action needs the losers of its step. `undefined` with no action or
 * no path read.
 */
export const endOf = (
  evidence: RoundEvidence,
  played: readonly PlayedMove[] | undefined,
  losers?: readonly (readonly number[])[],
): string | undefined => {
  const last = evidence.actions.at(-1);
  if (last === undefined || played === undefined) return undefined;
  if (last.kind === "cancel") return M["actions.endCancel"];
  if (last.kind === "cash_out") {
    return `${M["actions.endCashOut"]} ${String(played.length)}`;
  }
  const move = played.at(-1);
  const lost = losers?.[played.length - 1];
  if (move === undefined || lost === undefined) return undefined;
  if (lost.includes(move.option)) {
    return `${M["actions.endLost"]} ${String(played.length)}`;
  }
  return evidence.terms[move.node]?.next.length === 0
    ? M["actions.endSurvived"]
    : M["actions.endOpen"];
};

/**
 * The path the signed actions play, for check 7 (OQ-SA10): defined when the
 * list is within the limit and items 5 to 7 matched.
 */
export const playedPathOf = (
  evidence: RoundEvidence,
): readonly PlayedMove[] | undefined =>
  evidence.actions.length === 0 || evidence.actions.length > MAX_ACTIONS
    ? undefined
    : readSignedPath(evidence).played;
