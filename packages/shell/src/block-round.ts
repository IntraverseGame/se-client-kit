// The old rule set's round as the session holds it: it reads only `se.snapshot/1`.

import { redacting } from "./redaction.ts";
import type { BlockRound, SessionRound } from "./session-round.ts";
import { type AnySnapshot, isV1 } from "./session-snapshot.ts";

/**
 * A `block` round as the session holds it (W-82): the round never reads a
 * Snapshot of the other rule set, so a `se.snapshot/2` document is not read
 * into it.
 */
export const blockRound = (round: BlockRound): SessionRound =>
  redacting({
    ...round,
    observe: async (snapshot: AnySnapshot): Promise<void> => {
      if (isV1(snapshot)) await round.observe(snapshot);
    },
  });
