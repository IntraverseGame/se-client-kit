// The game bridge's rules on a Snapshot (W-23, W-29, W-38, RFC-003): the copy
// the game is sent, the pre-check of a pick against the latest Snapshot sent,
// the `version` rule over what the game is given (per round for a game that
// declared `overlap`, RFC-011 section G), and the `rounds` message that
// acknowledges `overlap` (ADR-018): sent once, after the `hello`, as soon as
// the session has its first validated Snapshot, with the shell's depth checked
// against the closed schema; and the rate bound (RFC-013 decisions 43 and 62,
// W-105): at most 20 game messages a second, counted before parsing on every
// message from the frame's source, the excess ignored, and the bridge closed
// as "game not compatible" after 5 s of sustained flooding over the bound.
// Seconds are counted in windows of 1 s that follow each other from the first
// message of a burst, so the bound keeps two numbers and a flag, whatever the
// flood's size. The bridge (controller-bridge.ts) holds the state.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import {
  CONTROLLER_SCHEMA,
  type GameCapability,
  type GamePlaybackSnapshot,
  type GameSnapshot,
  type Pick,
  type RejectReason,
  type RoundsMessage,
  toGameSnapshot,
} from "./controller-protocol.ts";
import { toPlaybackCopy } from "./playback-copy.ts";

/** A Snapshot whose copy was built, with that copy. */
export type HeldCopy = {
  readonly snapshot: ValidSnapshotV2;
  readonly copy: GameSnapshot | GamePlaybackSnapshot;
};

/**
 * The Snapshot's copy for the game: its `steps` copy, or its `playback` copy,
 * or `undefined` when a `playback` copy failed closed (playback-copy.ts).
 */
export const gameCopyOf = (
  snapshot: ValidSnapshotV2,
): GameSnapshot | GamePlaybackSnapshot | undefined => {
  if (snapshot.presentation === "playback") {
    const built = toPlaybackCopy(snapshot);
    return built.ok ? built.copy : undefined;
  }
  return toGameSnapshot(snapshot);
};

/**
 * The W-23 pre-check against the latest Snapshot sent to the game, in order: a
 * book round takes no pick (`not_legal`, before the status, so it never answers
 * `not_active`; W-51, RFC-003), then the status, then the step and the option.
 */
export const preCheck = (
  latest: ValidSnapshotV2 | undefined,
  pick: Pick,
): RejectReason | undefined => {
  if (latest?.presentation === "playback") return "not_legal";
  if (latest?.status !== "active") return "not_active";
  if (latest.config.kind !== "steps" || latest.step !== pick.step) {
    return "not_legal";
  }
  const step = latest.config.steps.find(s => s.index === pick.step);
  if (step === undefined || pick.option >= step.optionCount) return "not_legal";
  return undefined;
};

/** The `version` rule over the Snapshots given to the bridge. */
export type VersionRule = {
  /**
   * Whether a Snapshot may be given: not lower than the last one it is ruled
   * against.
   */
  readonly admit: (snapshot: ValidSnapshotV2) => boolean;
  /**
   * The game declared `overlap` (ADR-018): from now on a Snapshot of a round is
   * ruled against the last one given of the same round only; across rounds the
   * order is the order the session gives them.
   */
  readonly perRound: () => void;
};

/**
 * How many rounds the per-round rule remembers, the latest ones given: two of
 * the deepest depth's worth (`OVERLAP_MAX_DEPTH`, 8), as `routed` remembers the
 * released rounds. A read shows only the newest round, so an older round's copy
 * does not come again.
 */
export const ROUNDS_KEPT = 16;

/**
 * W-29's rule for the game (W-38): a Snapshot whose `version` is lower than the
 * last one given is ignored; for a game that declared `overlap`, the last one
 * of its round (one with no round id is ruled against all), among the latest
 * `ROUNDS_KEPT` rounds given.
 */
export const createVersionRule = (): VersionRule => {
  let latest: number | undefined;
  let rounds: Map<string, number> | undefined;
  return Object.freeze({
    admit: (snapshot: ValidSnapshotV2): boolean => {
      const { roundId } = snapshot;
      const own =
        rounds !== undefined &&
        snapshot.status !== "idle" &&
        roundId !== undefined
          ? rounds.get(roundId)
          : latest;
      if (own !== undefined && snapshot.version < own) return false;
      if (rounds !== undefined && roundId !== undefined) {
        // The latest given last, so the oldest is the first to leave.
        rounds.delete(roundId);
        rounds.set(roundId, snapshot.version);
        for (const old of rounds.keys()) {
          if (rounds.size <= ROUNDS_KEPT) break;
          rounds.delete(old);
        }
      }
      latest = Math.max(latest ?? snapshot.version, snapshot.version);
      return true;
    },
    perRound: (): void => {
      rounds ??= new Map();
    },
  });
};

/** The message for a depth, or `undefined` for one that is not an integer ≥ 1. */
export const roundsMessageOf = (depth: number): RoundsMessage | undefined =>
  Number.isSafeInteger(depth) && depth >= 1
    ? Object.freeze({ schema: CONTROLLER_SCHEMA, type: "rounds", depth })
    : undefined;

/** The `rounds` message that acknowledges `overlap` (ADR-018 decision 3). */
export type RoundsSender = {
  /** The accepted `hello` declared these capabilities. */
  readonly declare: (capabilities: readonly GameCapability[]) => void;
  /**
   * The session has its first validated Snapshot (W-53), whether or not a
   * `snapshot` message went to the game: `rounds` goes once both this and the
   * `hello` came.
   */
  readonly presented: () => void;
};

/**
 * Sends `rounds` once to a game that declared `overlap`, as soon as the session
 * has its first validated Snapshot: the depth comes from the session's
 * presentation, which that Snapshot sets (W-53). At the `hello` it goes last,
 * after the `snapshot`, `layout`, and `settings` due then; with no Snapshot
 * yet, it waits for the first, which W-38 may withhold from the game. A depth
 * the schema refuses sends nothing. `sent` runs once the depth was read and the
 * message posted (or refused), so a round's copy that the fixed depth makes due
 * goes after `rounds`, never before it.
 */
export const createRoundsSender = (
  depth: (() => number) | undefined,
  post: (message: RoundsMessage) => void,
  sent?: () => void,
): RoundsSender => {
  let due = false;
  let known = false;
  const send = (): void => {
    if (!due || !known) return;
    due = false;
    const message = roundsMessageOf(depth?.() ?? 1);
    if (message !== undefined) post(message);
    sent?.();
  };
  return Object.freeze({
    declare: (capabilities: readonly GameCapability[]): void => {
      due = capabilities.includes("overlap");
      send();
    },
    presented: (): void => {
      known = true;
      send();
    },
  });
};

/** The most game messages a second the bridge reads. */
export const RATE_PER_SECOND = 20;

/** How long a flood over the bound lasts before the bridge closes. */
export const FLOOD_CLOSE_MS = 5000;

const WINDOW_MS = 1000;

/** What to do with a message from the frame's source. */
export type RateVerdict = "read" | "ignore" | "close";

/** Counts each message from the frame's source at `now`, in milliseconds. */
export type RateBound = (now: number) => RateVerdict;

export const createRateBound = (): RateBound => {
  let start = Number.NEGATIVE_INFINITY;
  let count = 0;
  let over = false;
  // The start of the first window over the bound in an unbroken run of them.
  let floodSince: number | undefined;
  return (now: number): RateVerdict => {
    if (now >= start + WINDOW_MS) {
      // The next window follows on when a message came within it; after a
      // silence a new run starts at this message.
      const next = now < start + 2 * WINDOW_MS ? start + WINDOW_MS : now;
      if (!over || next !== start + WINDOW_MS) floodSince = undefined;
      start = next;
      count = 0;
      over = false;
    }
    count += 1;
    if (count <= RATE_PER_SECOND) return "read";
    over = true;
    floodSince ??= start;
    return now - floodSince >= FLOOD_CLOSE_MS ? "close" : "ignore";
  };
};
