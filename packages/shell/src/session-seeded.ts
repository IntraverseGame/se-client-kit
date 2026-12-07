// The session's player-seed state (W-83, W-88, W-97): the typed text the next
// bet consumes, the failed-round flag that refuses further bets, and the
// listeners told of a failed round. Memory only.

import {
  createEvidenceStore,
  createMemoryStorage,
  type EvidenceStore,
} from "./evidence-store.ts";
import { platformRandom } from "./platform-random.ts";
import { type ExpectedGame, isTypedSeed } from "./seeded-checks.ts";
import type { PlayerSeedStartOptions } from "./seeded-start-types.ts";
import { startPlayerSeedRound } from "./seeded-start.ts";
import type { RoundFailedEvent } from "./seeded-types.ts";
import type { SessionRound } from "./session-round.ts";
import type { PlaySession } from "./session-types.ts";
import { BASE_MODE_COST, type ModeCost } from "./start-inputs.ts";

export type Bet = PlayerSeedStartOptions["bet"];

/** What the open session passes: each part defaults to the platform's. */
export type SeededInputs = {
  readonly evidence?: EvidenceStore;
  readonly random?: PlayerSeedStartOptions["seeded"]["random"];
  readonly modeCost?: ModeCost;
  readonly refuseOldRuleStarts?: boolean;
  readonly expectedGame?: ExpectedGame;
  readonly clock: PlayerSeedStartOptions["seeded"]["clock"];
};

export type SeededUse = {
  /** A round of this page failed a check: no further bet (W-88). */
  readonly failed: () => boolean;
  /** Starts a round; the typed text is consumed by this bet whatever it answers. */
  readonly start: (
    options: Omit<PlayerSeedStartOptions, "seeded" | "typed">,
  ) => Promise<SessionRound | undefined>;
  readonly setPlayerSeed: PlaySession["setPlayerSeed"];
  readonly onRoundFailed: PlaySession["onRoundFailed"];
  readonly end: () => void;
  /** The store the session writes to (its own memory one when none was given). */
  readonly evidence: EvidenceStore;
};

export const createSeededUse = (inputs: SeededInputs): SeededUse => {
  // One store for the session: a store per start would lose the earlier rounds.
  const evidence =
    inputs.evidence ?? createEvidenceStore(createMemoryStorage());
  let typed: string | undefined;
  let failed = false;
  // A session plays one game version: the embedder's, or the first round's.
  let pinned = inputs.expectedGame;
  const listeners = new Set<(event: RoundFailedEvent) => void>();
  return {
    evidence,
    failed: () => failed,
    start: options => {
      const text = typed;
      typed = undefined;
      return startPlayerSeedRound({
        ...options,
        typed: text,
        seeded: {
          evidence,
          random: inputs.random ?? platformRandom,
          modeCost: inputs.modeCost ?? BASE_MODE_COST,
          refuseOldRuleStarts: inputs.refuseOldRuleStarts === true,
          game: () => pinned,
          pinGame: game => {
            pinned ??= game;
          },
          clock: inputs.clock,
          onFailed: event => {
            failed = true;
            // A refused evidence store is no check of the engine's: no report.
            if (event.failure.check === "evidence") return;
            for (const listener of listeners) listener(event);
          },
        },
      });
    },
    setPlayerSeed: text => {
      if (text !== undefined && !isTypedSeed(text)) return false;
      typed = text;
      return true;
    },
    onRoundFailed: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    end: () => {
      listeners.clear();
    },
  };
};
