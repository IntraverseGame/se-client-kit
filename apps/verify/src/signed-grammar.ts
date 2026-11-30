// Check 10 (V-23), item 5: the grammar of each signed action's text. A text is
// the canonical text of its kind and path: the page reads `r` and `o` with a
// fixed pattern and rebuilds the text with `actionGrammar`, byte for byte. A
// text outside the grammar leaves items 5 to 9 "not checked", never a mismatch
// (OQ-SA5). Pure: no signature is read here, no clock, no fetch.

import { actionGrammar, SigningError } from "@intraverse/se-client-signing";

import type { Comparison } from "./fairness-checks.ts";
import { MESSAGES as M } from "./messages.ts";
import type { SignedActionEvidence } from "./round-evidence.ts";

/** An item that did not run, with why. */
export type NotChecked = { readonly notChecked: string };

/** An item's result: its comparison (the first that fails, else the last). */
export type Item = Comparison | NotChecked;

export const isNotChecked = (item: Item): item is NotChecked =>
  "notChecked" in item;

const PICK = /^pick row (0|[1-9]\d*) tile (0|[1-9]\d*)$/u;

type Read = {
  readonly kind: SignedActionEvidence["kind"];
  readonly tile?: number;
};

/** What a text says, or `undefined` outside the grammar. */
export const readText = (text: string): Read | undefined => {
  if (text === "cash out") return { kind: "cash_out" };
  if (text === "cancel") return { kind: "cancel" };
  const found = PICK.exec(text);
  if (found === null) return undefined;
  const tile = Number(found[2]);
  return Number.isSafeInteger(tile) && Number.isSafeInteger(Number(found[1]))
    ? { kind: "action", tile }
    : undefined;
};

export const pathText = (path: readonly number[]): string =>
  `[${path.join(", ")}]`;

/** The first comparison that fails, or the last one when every one matches. */
export const firstFailing = (
  comparisons: readonly Comparison[],
): Comparison | undefined =>
  comparisons.find(c => !c.matches) ?? comparisons.at(-1);

/** The canonical text of `a`'s kind and path, with `tile` for a pick. */
const canonical = (
  a: SignedActionEvidence,
  tile: number | undefined,
): string => {
  if (a.kind === "action" && a.path.length === 0) {
    return M["actions.emptyPath"];
  }
  try {
    if (a.kind === "cash_out") return actionGrammar.cashOut(a.path).action;
    if (a.kind === "cancel") return actionGrammar.cancel().action;
    return tile === undefined
      ? `pick row ${String(a.path.length - 1)} tile <o>`
      : actionGrammar.pick(a.path, tile).action;
  } catch (error) {
    // A node id outside `uint8` is the only input `actionGrammar` refuses here.
    if (error instanceof SigningError) return M["actions.invalidPath"];
    throw error;
  }
};

export const NONE: Comparison = {
  name: "",
  recomputed: "none",
  evidence: "none",
  matches: true,
};

export const item5 = (actions: readonly SignedActionEvidence[]): Item => {
  const comparisons: Comparison[] = [];
  let outside: number | undefined;
  for (const a of actions) {
    const name = `${M["actions.item5"]}, action ${String(a.sequence)}`;
    const text = readText(a.action);
    if (text === undefined) {
      outside ??= a.sequence;
      continue;
    }
    const recomputed = canonical(a, text.tile);
    comparisons.push({
      name,
      recomputed,
      evidence: a.action,
      matches: recomputed === a.action,
      labels: {
        recomputed: M["actions.canonicalText"],
        evidence: M["actions.signedText"],
      },
    });
    if (a.kind === "cancel") {
      comparisons.push({
        name: `${name}, path`,
        recomputed: pathText([]),
        evidence: pathText(a.path),
        matches: a.path.length === 0,
        labels: {
          recomputed: M["actions.canonicalPath"],
          evidence: M["actions.signedPath"],
        },
      });
    }
  }
  const failing = comparisons.find(c => !c.matches);
  if (failing !== undefined) return failing;
  if (outside !== undefined) {
    return {
      notChecked: `${M["actions.outsideGrammar"]} (action ${String(outside)})`,
    };
  }
  return comparisons.at(-1) ?? { ...NONE, name: M["actions.item5"] };
};
