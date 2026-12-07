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
    if (round?.seeded !== undefined && round.roundId !== setIn)
      seed = undefined;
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
  ...(round.seeded === undefined ? {} : { seeded: round.seeded }),
  ...(round.seededFailure === undefined
    ? {}
    : { seededFailure: round.seededFailure }),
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
      if (read.reason === "session-ended") return { kind: "session-ended" };
      return { kind: "refused", reason: read.reason };
    }
    default: {
      return read;
    }
  }
};
