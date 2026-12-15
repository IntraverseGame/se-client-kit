// What a player-seed round is made from (W-82 to W-88).

import type {
  Authorization,
  Clock,
  Transport,
} from "@intraverse/se-client-play-client";
import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type { EvidenceId, EvidenceStore } from "./evidence-store.ts";
import type { StartRequest } from "./round-types.ts";
import type { ExpectedGame, SeedParts } from "./seeded-checks.ts";
import type { RoundFailedEvent } from "./seeded-types.ts";
import type { SessionConfig } from "./session-config.ts";
import type { SigningSession } from "./signing-session.ts";
import type { ModeCost } from "./start-inputs.ts";

export type SeededRoundOptions = {
  readonly session: SigningSession;
  readonly transport: Transport;
  /** The play token's `Authorization` value, read once per attempt. */
  readonly authorization: Authorization;
  readonly config: SessionConfig;
  readonly clock: Clock;
  readonly store: EvidenceStore;
  /** The round's record in the store, already bound to the round id. */
  readonly evidenceId: EvidenceId;
  readonly seed: SeedParts;
  /** The game and version the session plays (W-84). */
  readonly game: () => ExpectedGame | undefined;
  /** Pins the session's game once a first commitment has passed every check. */
  readonly pinGame: (game: ExpectedGame) => void;
  readonly modeCost: ModeCost;
  /** What the bet asked for (the idempotency key included, never shown). */
  readonly request: StartRequest;
  /** The session's W-53 guard: a Snapshot it does not admit is not read in. */
  readonly admit?: (snapshot: ValidSnapshotV2) => boolean;
  /** The session ended: nothing more is sent. */
  readonly ended: () => boolean;
  /**
   * The round entered the failed-round state (W-88). Also for `evidence`, which
   * is no failed check of the engine's: the session tells the Wrapper only of
   * the others.
   */
  readonly onFailed: (event: RoundFailedEvent) => void;
  /**
   * The round's result came from its start's answer (W-86), or the round ended
   * for the page at its receipt with none (RFC-011 section D).
   */
  readonly onResult?: () => void;
  /**
   * The round is the page's newest: no later bet's round is held (RFC-011
   * section B). Only then is a late commitment still taken up, and a round
   * whose receipt came with no result still waits for the read. `true` when not
   * given.
   */
  readonly newest?: () => boolean;
  /** A round of the page failed a check (W-88): nothing more is signed. */
  readonly halted?: () => boolean;
};
