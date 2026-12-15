// The copy of a held round the game is given (RFC-011 section G,
// session-overlap.ts): built from the round's validated Snapshot and its
// start's validated result. Holds no key, no token; logs nothing.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type { SessionRound } from "./session-round.ts";
import { isRoundOver } from "./snapshot-reading.ts";

/**
 * The copy a round is given to the game from (RFC-011 section G): its latest
 * Snapshot, or, while no Snapshot shows the result its start's answer gave,
 * that Snapshot with the result's status and the answer's validated `draw`.
 * Both parts were validated (W-28, `validateStartResult`); the game's copy is
 * built from it by the `playback` copy's rules, which fail closed.
 */
export const resultCopyOf = (flow: SessionRound): ValidSnapshotV2 => {
  const latest = flow.latest();
  const result = flow.result();
  if (
    result === undefined ||
    isRoundOver(latest) ||
    latest.config.kind !== "book"
  ) {
    return latest;
  }
  return Object.freeze({
    ...latest,
    status: result.status,
    config: Object.freeze({ ...latest.config, draw: result.draw }),
  }) as ValidSnapshotV2;
};
