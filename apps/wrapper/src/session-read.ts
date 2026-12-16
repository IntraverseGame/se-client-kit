// A session's answer, as the UI's read port gives it (session-wiring.ts): a
// validated Snapshot with the shell's checks of its round when the session
// holds that round, a typed error, or the session's refusal. It hands the UI
// only validated Snapshots, typed errors, and the shell's read-only checks;
// and the player's seed as the menu shows it (W-83).

import type {
  PlaySession,
  RoundResult,
  RoundState,
  SessionRead,
} from "@intraverse/se-client-shell";

import {
  refundClaimed,
  type RoundCheck,
  roundIsOver,
  type SnapshotInput,
  type SnapshotRead,
} from "./round-input.ts";
import type { OverlapResult, SeedView } from "./view-options.ts";

/**
 * The player's typed seed (W-83). The shell keeps it and has no getter, so it
 * is mirrored here, and gone once a player-seed round of this page shows: that
 * bet consumed it. A bet that was refused leaves it held, so the mirror keeps
 * it too.
 */
export const seedViewOf = (session: PlaySession): SeedView => {
  let seed: string | undefined;
  let setIn: string | undefined;
  const follow = (): void => {
    const round = session.round();
    if (round !== undefined && round.roundId !== setIn) seed = undefined;
  };
  return {
    pending: () => {
      follow();
      return seed;
    },
    set: next => {
      follow();
      const set = session.setPlayerSeed(next);
      if (set) {
        seed = next;
        setIn = session.round()?.roundId;
      }
      return set;
    },
  };
};

/** The shell's checks of the round, as the UI reads them. */
const checkOf = (round: RoundState): RoundCheck => ({
  verdict: round.verdict === "failed" ? "verification-failed" : round.verdict,
  seeded: round.seeded,
  ...(round.seededFailure === undefined
    ? {}
    : { seededFailure: round.seededFailure }),
  outOfSync: round.outOfSync,
  cashOutOffered: round.cashOutOffered,
  bet: round.bet,
  ...(round.grantId === undefined ? {} : { grantId: round.grantId }),
  ...(round.unconfirmed === undefined
    ? {}
    : { unconfirmed: round.unconfirmed }),
  ...(round.pending === undefined ? {} : { pending: round.pending }),
  ...(round.endedAtReceipt === true ? { endedAtReceipt: true as const } : {}),
});

/**
 * A book round whose result came from its start's answer (W-86): the shell's
 * own `over()` holds while the Snapshot does not show the round over. The UI is
 * shown the shell's result (its status and payout) in the Snapshot's place,
 * with everything else the Snapshot's; the check marks it `early`, so the
 * balance shows as updating and the round id waits for the read. The Wrapper
 * decides nothing from a status here: the shell's `over()` and `result` do.
 */
const withResult = (
  snapshot: SnapshotInput,
  round: RoundState,
): { readonly snapshot: SnapshotInput; readonly early: boolean } => {
  const { result } = round;
  if (!round.over || result === undefined || roundIsOver(snapshot)) {
    return { snapshot, early: false };
  }
  return {
    snapshot: { ...snapshot, status: result.status, payout: result.payout },
    early: true,
  };
};

/**
 * A session's answer, as the UI's read port gives it. For a game that declared
 * `reveal` (W-38, W-101), a book round's early result is not shown: the bar
 * waits for the Snapshot that the game is sent and reveals.
 */
export const uiReadOf = (
  session: PlaySession,
  read: SessionRead,
  reveals = false,
): SnapshotRead => {
  switch (read.kind) {
    case "snapshot": {
      const round = session.round();
      if (round === undefined || round.roundId !== read.snapshot.roundId) {
        return { kind: "snapshot", snapshot: read.snapshot };
      }
      const shown = reveals
        ? { snapshot: read.snapshot, early: false }
        : withResult(read.snapshot, round);
      return {
        kind: "snapshot",
        snapshot: shown.snapshot,
        check: shown.early
          ? { ...checkOf(round), early: true }
          : checkOf(round),
      };
    }
    case "refused": {
      if (read.reason === "session-ended") return { kind: "session-ended" };
      return { kind: "refused", reason: read.reason };
    }
    default: {
      return read;
    }
  }
};

/**
 * A released round's result as the status slot shows it (W-100): its Snapshot
 * with the shell's result in its place, as `uiReadOf` shows the session's
 * round, whatever its `version` (W-29 compares the session's latest state, not
 * rounds). A round the page gave up shows as canceled, with its note. A round
 * that ended at its receipt with no result (RFC-011 section D) shows as a
 * result with no amount: its own Snapshot, its real status kept, marked
 * `endedAtReceipt`; its check is `early`, so the balance shows as updating. A
 * round the engine refused as late (W-86) shows as canceled with W-86's line.
 */
export const overlapResultOf = (result: RoundResult): OverlapResult => {
  const { round, snapshot } = result;
  const shown = withResult(snapshot, round);
  const check = shown.early
    ? { ...checkOf(round), early: true as const }
    : checkOf(round);
  if (round.givenUp === true) {
    return {
      roundId: round.roundId,
      snapshot: { ...snapshot, status: "canceled" },
      check,
      givenUp: true,
    };
  }
  if (round.endedAtReceipt === true) {
    // No read shows it over: the balance is not the round's own yet. Also a
    // round past its start deadline with no receipt that is not the newest:
    // nothing proves a refusal, so no refund is claimed (RFC-011 section F).
    return {
      roundId: round.roundId,
      snapshot,
      check: { ...checkOf(round), early: true },
      endedAtReceipt: true,
    };
  }
  if (refundClaimed(snapshot.status, round.seeded)) {
    // The refused state (W-86): its signed receipt refused the start as late,
    // or a read shows it cancelled (decision 21); cancelled, the stake
    // returned; the balance is updating until a read gives it.
    return {
      roundId: round.roundId,
      snapshot: { ...snapshot, status: "canceled" },
      check: { ...checkOf(round), early: true },
      refusedLate: true,
    };
  }
  return { roundId: round.roundId, snapshot: shown.snapshot, check };
};
