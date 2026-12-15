// The inputs of a player-seed bet (W-82 to W-85).

import type { Clock, RandomUuid } from "@intraverse/se-client-play-client";
import type { RandomSource } from "@intraverse/se-client-signing";

import type { ExpectedDelegation } from "./delegation-types.ts";
import type { EvidenceId, EvidenceStore } from "./evidence-store.ts";
import type { Bet, RoundWire } from "./round-types.ts";
import type { ExpectedGame } from "./seeded-checks.ts";
import type { RoundFailedEvent } from "./seeded-types.ts";
import type { SessionRound } from "./session-round.ts";
import type { ModeCost } from "./start-inputs.ts";

/** The session's parts of the player-seed flow (W-83 to W-85). */
export type SeededParts = {
  readonly evidence: EvidenceStore;
  /** The seed's random source (`crypto.getRandomValues` by default). */
  readonly random: RandomSource;
  readonly modeCost: ModeCost;
  /** The game and version the session plays (W-84). */
  readonly game: () => ExpectedGame | undefined;
  readonly pinGame: (game: ExpectedGame) => void;
  readonly clock: Clock;
  /** A round entered the failed-round state (W-88). */
  readonly onFailed: (event: RoundFailedEvent) => void;
  /**
   * The round's record is open: never evicted while the round is the session's
   * open round, or, for overlapping rounds, while it is in flight (W-85,
   * RFC-011 section H).
   */
  readonly opened: (id: EvidenceId, round: SessionRound) => void;
  /** A round of the page failed a check (W-88): no round signs after it. */
  readonly halted?: () => boolean;
};

export type PlayerSeedStartOptions = {
  readonly randomUuid: RandomUuid;
  readonly seeded: SeededParts;
  readonly bet: Bet;
  readonly grantId?: string;
  readonly delegation?: ExpectedDelegation;
  /** The typed text this bet consumes; none means fresh bytes alone. */
  readonly typed: string | undefined;
  readonly admit?: (
    snapshot: Parameters<SessionRound["observe"]>[0],
  ) => boolean;
  readonly ended: () => boolean;
  /** What the round is played over. */
  readonly wire: RoundWire;
  /** The round the session holds, set before its first Snapshot is read. */
  readonly onFlow: (round: SessionRound) => void;
  /** No later bet's round is held: the round is the page's newest (RFC-011). */
  readonly newest?: () => boolean;
  /**
   * The round's result came from its start's answer (W-86), whenever that is:
   * also after `begin` stopped waiting for a late commitment; or the round
   * ended for the page at its receipt with none (RFC-011 section D).
   */
  readonly onResult?: (round: SessionRound) => void;
};
