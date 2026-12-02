// A session's answer, as the UI's read port gives it (session-wiring.ts): a
// validated Snapshot with the shell's checks of its round when the session
// holds that round, a typed error, or the session's refusal. It hands the UI
// only validated Snapshots, typed errors, and the shell's read-only checks;
// and the player's seed as the menu shows it (W-77).

import type {
  PlaySession,
  RoundState,
  SessionRead,
} from "@intraverse/se-client-shell";

import type { RoundCheck, SnapshotRead } from "./round-input.ts";
import type { SeedView } from "./view-options.ts";

/**
 * The player's seed (W-77). The shell keeps it and has no getter, so it is
 * mirrored here, and gone once the shell's round shows a signed start
 * (`startHash`) bound with a player's seed, for a round not seen before: that
 * start consumed it. A start not signed (no slot, the deadline, an exception)
 * leaves it held, so the mirror keeps it too.
 */
export const seedViewOf = (session: PlaySession): SeedView => {
  let seed: `0x${string}` | undefined;
  let seenIn: string | undefined;
  const follow = (): void => {
    const round = session.round();
    const start = round?.signedStart;
    if (start?.clientSeed?.source !== "player") return;
    if (start.startHash === undefined || round?.roundId === seenIn) return;
    seenIn = round?.roundId;
    seed = undefined;
  };
  return {
    pending: () => {
      follow();
      return seed;
    },
    set: next => {
      follow();
      const set = session.setClientSeed(next);
      if (set) seed = next;
      return set;
    },
  };
};

/** The shell's checks of the round, as the UI reads them. */
const checkOf = (round: RoundState): RoundCheck => ({
  verdict:
    round.verdict === "failed"
      ? (round.shown ?? "verification-failed")
      : round.verdict,
  ...(round.failure === undefined ? {} : { failure: round.failure }),
  ...(round.tipFailure === undefined ? {} : { tipFailure: round.tipFailure }),
  ...(round.startFailure === undefined
    ? {}
    : { startFailure: round.startFailure }),
  ...(round.signedStart === undefined
    ? {}
    : { signedStart: round.signedStart }),
  outOfSync: round.outOfSync,
  cashOutOffered: round.cashOutOffered,
  bet: round.bet,
  ...(round.grantId === undefined ? {} : { grantId: round.grantId }),
  cancel: round.cancel,
  ...(round.unconfirmed === undefined
    ? {}
    : { unconfirmed: round.unconfirmed }),
  ...(round.pending === undefined ? {} : { pending: round.pending }),
});

/** A session's answer, as the UI's read port gives it. */
export const uiReadOf = (
  session: PlaySession,
  read: SessionRead,
): SnapshotRead => {
  switch (read.kind) {
    case "snapshot": {
      const round = session.round();
      return round !== undefined && round.roundId === read.snapshot.roundId
        ? { kind: "snapshot", snapshot: read.snapshot, check: checkOf(round) }
        : { kind: "snapshot", snapshot: read.snapshot };
    }
    case "refused": {
      return read.reason === "session-ended"
        ? { kind: "session-ended" }
        : { kind: "refused" };
    }
    default: {
      return read;
    }
  }
};
