// The game bridge's rules on a Snapshot (W-23, W-29, W-38, RFC-003): the copy
// the game is sent, the pre-check of a pick against the latest Snapshot sent,
// the `version` rule over what the game is given (per round for a game that
// declared `overlap`, RFC-011 section G), and the `rounds` message that
// acknowledges `overlap` (ADR-018): sent once, right after the first `snapshot`
// message that follows the `hello`, with the shell's depth checked against the
// closed schema. The bridge (controller-bridge.ts) holds the state.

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
 * W-29's rule for the game (W-38): a Snapshot whose `version` is lower than the
 * last one given is ignored; for a game that declared `overlap`, the last one
 * of its round (one with no round id is ruled against all).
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
        rounds.set(roundId, snapshot.version);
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
  /** A `snapshot` message went to the game: `rounds` follows the first. */
  readonly snapshotSent: () => void;
};

/**
 * Sends `rounds` once to a game that declared `overlap`, right after the first
 * `snapshot` message it is given after its accepted `hello`: the depth comes
 * from the session's presentation, which its first Snapshot sets (W-53). A
 * depth the schema refuses sends nothing.
 */
export const createRoundsSender = (
  depth: (() => number) | undefined,
  post: (message: RoundsMessage) => void,
): RoundsSender => {
  let due = false;
  return Object.freeze({
    declare: (capabilities: readonly GameCapability[]): void => {
      due = capabilities.includes("overlap");
    },
    snapshotSent: (): void => {
      if (!due) return;
      due = false;
      const message = roundsMessageOf(depth?.() ?? 1);
      if (message !== undefined) post(message);
    },
  });
};
