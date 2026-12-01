// How the signed actions end a round of more than one step (specs/verify-page.md,
// V-12 check 7, #290): from the last signed action, the losers check 7 derived
// for its step, `closeReason`, and the terms. Only the ends the vendored
// `kernel/public/v1/steps-payout` set and the verify API document cover are
// read; any other is `undefined`, never a guess. Pure.

import type {
  SignedActionEvidence,
  TermsNodeEvidence,
} from "./round-evidence.ts";
import type { PlayedMove } from "./signed-path.ts";

/** What the signed actions play, for the end they give. */
export type StepsRound = {
  /** The signed picks, in order (check 10's item 6). */
  readonly picks: readonly PlayedMove[];
  /** The kind of the last signed action. */
  readonly last: SignedActionEvidence["kind"] | undefined;
  /** `game.terms.nodes`. */
  readonly terms: readonly TermsNodeEvidence[];
  /** `closeReason` is `expired`: the time limit closed the round. */
  readonly expired: boolean;
};

export type StepsEnd =
  /** A cancel: no payout. */
  | { readonly kind: "canceled" }
  /** A losing pick: `lost`, paying 0 (OQ-SP1). */
  | { readonly kind: "lost" }
  /**
   * A cash-out, a surviving last pick, or a time limit after a surviving pick:
   * the schedule's payout after `survived` nodes; at a time limit the status
   * follows the payout against the bet (OQ-SP2).
   */
  | {
      readonly kind: "paid";
      readonly survived: number;
      readonly byTime: boolean;
    };

/**
 * The end of `round`, or `undefined` when the sources do not cover it (OQ-SP2,
 * OQ-SP3): a cash-out with no survived pick, `closeReason: expired` with a
 * closing action, and a list that stops at a surviving pick of a node with a
 * `next` with no time limit. `losers` are check 7's, one list per signed pick.
 */
export const endOfSteps = (
  round: StepsRound,
  losers: readonly (readonly number[])[],
): StepsEnd | undefined => {
  const { picks, last, terms, expired } = round;
  if (last === "cancel") return expired ? undefined : { kind: "canceled" };
  if (last === "cash_out") {
    return expired || picks.length === 0
      ? undefined
      : { kind: "paid", survived: picks.length, byTime: false };
  }
  const pick = picks.at(-1);
  const lost = losers[picks.length - 1]?.includes(pick?.option ?? -1);
  const next = terms[pick?.node ?? -1]?.next;
  if (lost === undefined || next === undefined) return undefined;
  if (lost) return expired ? undefined : { kind: "lost" };
  // A last pick closes the round by itself; any other surviving pick needs the
  // time limit to have closed it.
  return (next.length === 0) === expired
    ? undefined
    : { kind: "paid", survived: picks.length, byTime: expired };
};
