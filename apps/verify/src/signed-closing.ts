// Check 10 (V-23), item 8: the closing rules the verify API document states for
// a steps round. A closed round accepts no action after a losing pick, a last
// pick (a surviving pick of a node with no `next`), or a cash-out, and a cancel
// is its only action. A list that stops at a surviving pick is no violation.
// The document states no more, so the page checks no more. A pick loses when
// its option is among its step's losers, which check 7 derived for the signed
// path; the cancel rule reads the list alone. Never run over the `closes`
// signing vectors: they fix signing bytes, not engine sequences. Pure.

import type { Comparison } from "./fairness-checks.ts";
import { MESSAGES as M } from "./messages.ts";
import type { RoundEvidence, SignedActionEvidence } from "./round-evidence.ts";
import { type Item, NONE } from "./signed-grammar.ts";
import type { PlayedMove } from "./signed-path.ts";

const violation = (
  a: SignedActionEvidence,
  recomputed: string,
  evidence: string,
): Comparison => ({
  name: `${M["actions.item8"]}, action ${String(a.sequence)}`,
  recomputed,
  evidence,
  matches: false,
});

/**
 * Item 8 over `evidence`'s actions (never empty here). `played` is the path
 * items 5 to 7 derived (`undefined` when they did not match) and `losers` the
 * losers check 7 derived for each of its steps (`undefined` when it derived
 * none).
 */
export const item8 = (
  evidence: RoundEvidence,
  played: readonly PlayedMove[] | undefined,
  losers: readonly (readonly number[])[] | undefined,
): Item => {
  const { actions, terms } = evidence;
  const cancel = actions.find(a => a.kind === "cancel");
  if (cancel !== undefined) {
    return {
      ...violation(cancel, M["actions.cancelAlone"], String(actions.length)),
      matches: actions.length === 1,
    };
  }
  if (played === undefined) return { notChecked: M["actions.needsItems"] };
  if (losers?.length !== played.length) {
    return { notChecked: M["actions.noLosers"] };
  }
  let closer: { readonly sequence: number; readonly why: string } | undefined;
  let picks = 0;
  for (const a of actions) {
    if (closer !== undefined) {
      return violation(
        a,
        `${closer.why} (action ${String(closer.sequence)})`,
        `action ${String(a.sequence)}: ${a.action}`,
      );
    }
    if (a.kind === "cash_out") {
      closer = { sequence: a.sequence, why: M["actions.afterCashOut"] };
      continue;
    }
    const move = played[picks];
    const lost = losers[picks]?.includes(move?.option ?? -1);
    picks += 1;
    if (lost === true) {
      closer = { sequence: a.sequence, why: M["actions.afterLosingPick"] };
    } else if (move !== undefined && terms[move.node]?.next.length === 0) {
      closer = { sequence: a.sequence, why: M["actions.afterLastPick"] };
    }
  }
  return { ...NONE, name: M["actions.item8"] };
};
