// The session's player-seed state (W-82, W-83, W-88): the typed text the next
// bet consumes, the failed-round flag that refuses further bets, and the
// listeners told of a failed round. Memory only.

import {
  createEvidenceStore,
  createMemoryStorage,
  type EvidenceId,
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
  readonly expectedGame?: ExpectedGame;
  readonly clock: PlayerSeedStartOptions["seeded"]["clock"];
  /**
   * Whether rounds overlap (RFC-011): every round in flight keeps its record
   * open, where otherwise the latest start's alone is.
   */
  readonly overlap?: {
    readonly on: () => boolean;
    /** The round's result has not shown yet (RFC-011 section H). */
    readonly waiting: (roundId: string) => boolean;
  };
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
  /**
   * The session's injected random source (W-83's `seedRandom`, the platform's
   * by default): the seed's `fresh`, and a run's random option (ADR-027).
   */
  readonly random: PlayerSeedStartOptions["seeded"]["random"];
};

export const createSeededUse = (inputs: SeededInputs): SeededUse => {
  // One store for the session: a store per start would lose the earlier rounds.
  const evidence =
    inputs.evidence ?? createEvidenceStore(createMemoryStorage());
  const random = inputs.random ?? platformRandom;
  let typed: string | undefined;
  let failed = false;
  // A session plays one game version: the embedder's, or the first round's.
  let pinned = inputs.expectedGame;
  const listeners = new Set<(event: RoundFailedEvent) => void>();
  // The open records, by the round each is of (W-85, RFC-011 section H).
  const open = new Map<EvidenceId, SessionRound>();
  // With overlap, a record stays open while its round is in flight, and then
  // until its result has shown, so a shown result has its evidence.
  const kept = (held: SessionRound): boolean =>
    inputs.overlap?.on() === true &&
    (held.inFlight() || inputs.overlap.waiting(held.roundId));
  const sync = (latest?: EvidenceId): void => {
    for (const [other, held] of open) {
      if (other !== latest && !kept(held)) open.delete(other);
    }
    // A store with no `setOpenRounds` (the embedder's own) keeps the latest.
    if (evidence.setOpenRounds !== undefined) {
      evidence.setOpenRounds(new Set(open.keys()));
    } else if (latest !== undefined) evidence.setOpen(latest);
  };
  const opened = (id: EvidenceId, round: SessionRound): void => {
    open.set(id, round);
    sync(id);
  };
  return {
    evidence,
    failed: () => failed,
    random,
    start: options => {
      // With overlap, records whose results have shown may leave before this
      // bet's reserve. Without it the latest record stays open until the next
      // one opens, as it always has (W-85).
      if (inputs.overlap?.on() === true) sync();
      const text = typed;
      typed = undefined;
      return startPlayerSeedRound({
        ...options,
        typed: text,
        seeded: {
          evidence,
          random,
          modeCost: inputs.modeCost ?? BASE_MODE_COST,
          game: () => pinned,
          pinGame: game => {
            pinned ??= game;
          },
          clock: inputs.clock,
          opened,
          halted: () => failed,
          onFailed: event => {
            failed = true;
            // Every round in flight not yet signed is given up (W-88).
            for (const held of open.values()) held.reconsider?.();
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
