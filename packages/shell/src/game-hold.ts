// W-38's hold (RFC-004): the one rule the session applies at each hand-off of a
// Snapshot to the game's bridge, `session-reads.ts`'s `show` and
// `session-play.ts`'s `mountGame`. The bridge knows no round or verdict (W-38's
// boundary), so the session holds the Snapshot, never the bridge.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import { resultCopyOf } from "./overlap-copy.ts";
import type { Overlap } from "./overlap-types.ts";
import type { SessionRound } from "./session-round.ts";
import { isRoundOver } from "./snapshot-reading.ts";

/**
 * The game's copy of `snapshot`: once the start's answer gave a round's result,
 * the game is never given the round as it was before it (W-55, W-86). With
 * overlap, bet order decides what it is given (session-overlap.ts).
 */
export const gameSnapshotOf = (
  snapshot: ValidSnapshotV2,
  flow: SessionRound | undefined,
  overlap: Pick<Overlap, "on"> | undefined,
): ValidSnapshotV2 =>
  overlap?.on() !== true &&
  flow !== undefined &&
  flow.result() !== undefined &&
  snapshot.roundId === flow.roundId &&
  !isRoundOver(snapshot)
    ? resultCopyOf(flow)
    : snapshot;

/**
 * Whether the game's bridge is given `snapshot`, evaluated after the round
 * observed it. A held steps round's `starting` copy is skipped so its board can
 * open from the start's answer at that version (W-86). An `active` copy is
 * given only for the current round whose verdict is `ready` and whose signer is
 * not out of sync (W-19). A failed check is a `failed` verdict, and a round the
 * shell does not hold (a `ROUND_ACTIVE` resume, a round an earlier page left
 * open) has none, so both are held. A held Snapshot is never given to the
 * bridge, so it neither keeps nor forwards it (`hello` included).
 */
export const givenToGame = (
  snapshot: ValidSnapshotV2,
  flow: SessionRound | undefined,
): boolean => {
  const own = flow !== undefined && snapshot.roundId === flow.roundId;
  if (snapshot.status === "starting" && snapshot.presentation === "steps") {
    return !own;
  }
  return (
    snapshot.status !== "active" ||
    (own && flow.verdict().state === "ready" && flow.phase() !== "out-of-sync")
  );
};
