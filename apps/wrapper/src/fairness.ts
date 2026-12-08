// The round receipt (W-59, RFC-005 section 3): what the shell has checked for
// the round the bar shows, in plain words. It reads the shell's verdicts only
// and claims nothing the shell did not check: never "Verified". It keys on
// the round's kind, not on the verdict alone, since a book round's verdict is
// `ready` too and must never read as a config round's. A failure wins and
// stays: a round whose verdict failed (any W-26 check, a re-issue, the tip
// check, W-26a's "could not verify the chain") or a changed book round (W-52)
// reads "Not verified" from then on, after it ends too and through the
// required cancel. An ended config round reads "Checked before play" only when
// its last verdict was `ready`.

import {
  type RoundFailure,
  type RoundTipFailure,
  roundEnded,
  type SeededFailure,
  type SeededState,
  type SignedStartState,
  type StartFailure,
} from "./round-input.ts";
import type { RoundVerdict } from "./round-verdict.ts";
import { isFinal, type WrapperState } from "./wrapper-state.ts";

export type ChipKind =
  /** No round yet, or one the shell does not hold: how rounds are checked. */
  | "how"
  /** A config round being checked (W-26). */
  | "checking"
  /** A config round that passed W-26, and its last verdict was `ready`. */
  | "checked"
  /** As `checked`, under W-26a's degraded chain check (development). */
  | "dev"
  /** A round that failed verification, or a changed book round. */
  | "not-verified"
  /** A book round whose record stayed the same (W-52). */
  | "recorded";

export type ChipPlan = {
  readonly kind: ChipKind;
  /** The session's kind of round: a config round or a book round (W-53). */
  readonly game: "config" | "book";
  /** The round the chip speaks of, once it has ended (W-39's id and link). */
  readonly endedRoundId?: string;
  /** When `not-verified`: which check refused it, and why (W-48 labels). */
  readonly failure?: RoundFailure;
  readonly tipFailure?: RoundTipFailure;
  readonly startFailure?: StartFailure;
  /** A player-seed round's state: both seed parts once it is over (W-83). */
  readonly seeded?: SeededState;
  readonly seededFailure?: SeededFailure;
  /** A signed-start book round's start, for its details (W-77). */
  readonly signedStart?: SignedStartState;
  /** When `not-verified`: W-26a's "could not verify the chain". */
  readonly chainUnverified?: boolean;
};

const failed = (verdict: RoundVerdict): boolean =>
  verdict.verdict === "verification-failed" ||
  verdict.verdict === "chain-unverified" ||
  verdict.failure !== undefined;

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
    return {
      verdict: own ?? endedRound.verdict,
      endedRoundId: endedRound.roundId,
    };
  }
  if (snapshot?.roundId === undefined) return undefined;
  return {
    verdict: check,
    ...(roundEnded(snapshot, check?.cancel)
      ? { endedRoundId: snapshot.roundId }
      : {}),
  };
};

/** The chip for the state, or `undefined` where the bar shows none. */
export const chipOf = (state: WrapperState): ChipPlan | undefined => {
  const { snapshot } = state;
  if (snapshot === undefined || isFinal(state)) return undefined;
  if (state.blocking === "loading") return undefined;
  const game = snapshot.presentation === "playback" ? "book" : "config";
  const round = roundOf(state);
  const ended =
    round?.endedRoundId === undefined
      ? {}
      : { endedRoundId: round.endedRoundId };
  const verdict = round?.verdict;
  // A round the shell does not hold: no claim, but its receipt (W-39).
  if (verdict === undefined) return { kind: "how", game, ...ended };
  const start = {
    ...(verdict.signedStart === undefined
      ? {}
      : { signedStart: verdict.signedStart }),
    ...(verdict.seeded === undefined ? {} : { seeded: verdict.seeded }),
  };
  if (failed(verdict)) {
    return {
      kind: "not-verified",
      game,
      ...ended,
      ...start,
      ...(verdict.failure === undefined ? {} : { failure: verdict.failure }),
      ...(verdict.seededFailure === undefined
        ? {}
        : { seededFailure: verdict.seededFailure }),
      ...(verdict.tipFailure === undefined
        ? {}
        : { tipFailure: verdict.tipFailure }),
      ...(verdict.startFailure === undefined
        ? {}
        : { startFailure: verdict.startFailure }),
      ...(verdict.verdict === "chain-unverified"
        ? { chainUnverified: true }
        : {}),
    };
  }
  // A player-seed round is judged by its own checks, never the chain's.
  if (verdict.seeded !== undefined) {
    const { seeded } = verdict;
    // A refused round, or one over with no reveal, is not being checked: no
    // reveal will come (W-87 leaves an ended round with no `s` to the verify page).
    const settled = seeded.stage === "refused" || seeded.seed !== undefined;
    return {
      kind: seeded.revealChecked ? "checked" : settled ? "how" : "checking",
      game,
      ...ended,
      ...start,
    };
  }
  if (game === "book") return { kind: "recorded", game, ...ended, ...start };
  // A round that ended before its verdict was decided claims nothing.
  if (verdict.verdict === "checking") {
    return round?.endedRoundId === undefined
      ? { kind: "checking", game }
      : { kind: "how", game, ...ended };
  }
  return {
    kind: state.chainNotIndependent ? "dev" : "checked",
    game,
    ...ended,
    ...start,
  };
};
