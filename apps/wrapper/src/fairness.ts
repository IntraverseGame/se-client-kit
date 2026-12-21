// The round receipt (W-59, RFC-005 section 3): what the shell has checked for
// the round the bar shows, in plain words. It reads the shell's verdicts only
// and claims nothing the shell did not check: never "Verified". A failure wins
// and stays: a round whose verdict failed reads "Not verified" from then on,
// after it ends too. An ended round reads "Checked" only when its seed checks
// have all passed (`revealChecked`).

import {
  endedUnread,
  roundIsOver,
  type SeededFailure,
  type SeededState,
} from "./round-input.ts";
import type { RoundVerdict } from "./round-verdict.ts";
import { rtpPercent } from "./rtp.ts";
import type { OverlapResult } from "./view-options.ts";
import { isFinal, type WrapperState } from "./wrapper-state.ts";

export type ChipKind =
  /** No round yet, or one the shell does not hold: how rounds are checked. */
  | "how"
  /** A round being checked (W-84). */
  | "checking"
  /** A round whose seed checks all passed. */
  | "checked"
  /** A round that failed verification. */
  | "not-verified";

export type ChipPlan = {
  readonly kind: ChipKind;
  /** The round the chip speaks of, once it has ended (W-39's id and link). */
  readonly endedRoundId?: string;
  /** A round's seed state: both seed parts once it is over (W-83). */
  readonly seeded?: SeededState;
  /** When `not-verified`: which check refused it (W-88). */
  readonly seededFailure?: SeededFailure;
  /** A book game's return to player, as a percent, beside the label (W-104). */
  readonly rtp?: string;
};

/**
 * `plan` with the session's book game's return to player, if it has one and the
 * chip draws it (`drawn`: the pills and the vertical controller, not the split
 * controller; W-57, W-104); a chip that does not draw it does not name it
 * either (WCAG 2.5.3).
 */
export const withRtp = (
  plan: ChipPlan | undefined,
  { snapshot }: WrapperState,
  drawn: boolean,
): ChipPlan | undefined => {
  if (!drawn) return plan;
  const decimal =
    snapshot?.presentation === "playback"
      ? snapshot.config.rtp?.decimal
      : undefined;
  const rtp = decimal === undefined ? undefined : rtpPercent(decimal);
  return plan === undefined || rtp === undefined ? plan : { ...plan, rtp };
};

const failed = (verdict: RoundVerdict): boolean =>
  verdict.verdict === "verification-failed";

/**
 * The round the chip speaks of: the ended round's while it is kept (W-40), else
 * the shown round's.
 */
const roundOf = (
  state: WrapperState,
):
  | {
      readonly verdict: RoundVerdict | undefined;
      readonly endedRoundId?: string;
    }
  | undefined => {
  const { snapshot, check, endedRound } = state;
  // The ended round's receipt stays until the round the player started from
  // it shows (W-40): no other Snapshot replaces it before that.
  if (endedRound !== undefined) {
    const own = snapshot?.roundId === endedRound.roundId ? check : undefined;
    // A result from the start's answer (W-86): the round id and the verify
    // link wait for a read of the round that shows it over (W-39), also once
    // the shell holds the next round and the ended one has no check here.
    const early =
      own === undefined ? endedRound.early === true : own.early === true;
    return {
      verdict: own ?? endedRound.verdict,
      ...(early ? {} : { endedRoundId: endedRound.roundId }),
    };
  }
  if (snapshot?.roundId === undefined) return undefined;
  return {
    verdict: check,
    ...(roundIsOver(snapshot) && check?.early !== true
      ? { endedRoundId: snapshot.roundId }
      : {}),
  };
};

/** The chip for the state, or `undefined` where the bar shows none. */
export const chipOf = (state: WrapperState): ChipPlan | undefined => {
  const { snapshot } = state;
  if (snapshot === undefined || isFinal(state)) return undefined;
  if (state.blocking === "loading") return undefined;
  // Ended for the page with no result (RFC-011 decision 21): its own round id
  // and verify link, and no reveal awaited here.
  if (
    state.endedRound === undefined &&
    state.check !== undefined &&
    endedUnread(snapshot, state.check) &&
    snapshot.roundId !== undefined
  ) {
    return endedAtReceiptChip(snapshot.roundId, state.check);
  }
  const round = roundOf(state);
  const ended =
    round?.endedRoundId === undefined
      ? {}
      : { endedRoundId: round.endedRoundId };
  const verdict = round?.verdict;
  // A round the shell does not hold: no claim, but its receipt (W-39).
  if (verdict === undefined) return { kind: "how", ...ended };
  const start = verdict.seeded === undefined ? {} : { seeded: verdict.seeded };
  if (failed(verdict)) {
    return {
      kind: "not-verified",
      ...ended,
      ...start,
      ...(verdict.seededFailure === undefined
        ? {}
        : { seededFailure: verdict.seededFailure }),
    };
  }
  // A refused round, or one over with no reveal, is not being checked: no
  // reveal will come (W-87 leaves an ended round with no `s` to the verify page).
  const settled =
    verdict.seeded?.stage === "refused" || verdict.seeded?.seed !== undefined;
  return {
    kind:
      verdict.seeded?.revealChecked === true
        ? "checked"
        : settled
          ? "how"
          : "checking",
    ...ended,
    ...start,
  };
};

/**
 * The chip of a released round that ended at its receipt with no result (W-100,
 * RFC-011 section D): no reveal is awaited for it on this page, so it is not
 * being checked; its receipt gives its round id and verify link. A failure
 * still wins.
 */
export const endedAtReceiptChip = (
  roundId: string,
  verdict: RoundVerdict,
): ChipPlan => {
  const start = verdict.seeded === undefined ? {} : { seeded: verdict.seeded };
  return failed(verdict)
    ? {
        kind: "not-verified",
        endedRoundId: roundId,
        ...start,
        ...(verdict.seededFailure === undefined
          ? {}
          : { seededFailure: verdict.seededFailure }),
      }
    : { kind: "how", endedRoundId: roundId, ...start };
};

/**
 * The chip of a released result of an overlapping round (W-100, RFC-011 section
 * H): its own round id and verify link as soon as the result shows, not once a
 * read shows the round over (W-39's wait, which a game without `overlap`
 * keeps). The kept ended round of the session is not the released one's, so it
 * is left out.
 */
export const releasedChipOf = (
  state: WrapperState,
  released: OverlapResult,
): ChipPlan | undefined => {
  if (released.endedAtReceipt === true) {
    return endedAtReceiptChip(released.roundId, released.check);
  }
  const { endedRound: _kept, ...rest } = state;
  const plan = chipOf({
    ...rest,
    snapshot: released.snapshot,
    check: released.check,
  });
  return plan === undefined
    ? undefined
    : { ...plan, endedRoundId: released.roundId };
};
