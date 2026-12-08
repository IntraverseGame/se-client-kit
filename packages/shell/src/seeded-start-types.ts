// The inputs of a player-seed bet (W-82 to W-85, W-97).

import type { Clock, RandomUuid } from "@intraverse/se-client-play-client";
import type { RandomSource } from "@intraverse/se-client-signing";

import type { ExpectedDelegation } from "./delegation-check.ts";
import type { EvidenceStore } from "./evidence-store.ts";
import type { Bet, StartSessionRoundOptions } from "./round-start.ts";
import type { ExpectedGame } from "./seeded-checks.ts";
import type { RoundFailedEvent } from "./seeded-types.ts";
import type { SessionRound } from "./session-round.ts";
import type { ModeCost } from "./start-inputs.ts";

/** The session's parts of the player-seed flow (W-83 to W-85, W-97). */
export type SeededParts = {
  readonly evidence: EvidenceStore;
  /** The seed's random source (`crypto.getRandomValues` by default). */
  readonly random: RandomSource;
  readonly modeCost: ModeCost;
  /** W-97: a bet answered under `block` is refused. */
  readonly refuseOldRuleStarts: boolean;
  /** The game and version the session plays (W-84). */
  readonly game: () => ExpectedGame | undefined;
  readonly pinGame: (game: ExpectedGame) => void;
  readonly clock: Clock;
  /** A round entered the failed-round state (W-88). */
  readonly onFailed: (event: RoundFailedEvent) => void;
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
  /** Everything the `block` flow takes besides the bet (round-start.ts). */
  readonly block: Omit<
    StartSessionRoundOptions,
    "bet" | "grantId" | "delegation" | "randomUuid" | "answered" | "onFlow"
  >;
  /** The round the session holds, set before its first Snapshot is read. */
  readonly onFlow: (round: SessionRound) => void;
};
