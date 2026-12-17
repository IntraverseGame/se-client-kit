// The game's side of `se.controller/1` (specs/wrapper/the-game-iframe-and-the-
// controller-boundary.md, W-38), spoken through the game SDK: what the game
// declares when it connects, and its own parse of each Snapshot's copy. The SDK
// takes a message only from the parent window at the parent's origin, checks
// its envelope, and runs the fallback in tiers; the copy itself is untrusted
// until the game's parser takes it.
//
// A copy is read only through the own data properties of a plain object (never
// a getter), every field is checked, and a copy with a missing or extra field
// or a bad value is refused (`undefined`). A parsed copy is a fresh, frozen
// copy, never the object that arrived.

import {
  type ConnectOptions,
  type GamePlaybackSnapshot,
  type GameSnapshot,
  type PlaySettings,
  ROUND_STATUSES,
} from "@intraverse/se-client-game-sdk-ts";

import { parsePlaybackSnapshot } from "./book-snapshot.ts";
import { parseGameSnapshot } from "./game-snapshot.ts";

/** The settings the game plays with until a `settings` arrives: turbo off. */
export const DEFAULT_SETTINGS: PlaySettings = Object.freeze({ turbo: false });

/**
 * What the game declares: both presentations (the `steps` rounds and the book
 * slot's `playback`), all seven statuses, and the `inset` (RFC-005), `turbo`
 * (RFC-010), `overlap` (RFC-011), and `reveal` (ADR-019) capabilities, and
 * `controls`, which asks for the HUD grant (RFC-013). The Wrapper draws the
 * non-blocking statuses (`toasts: "wrapper"`, the SDK's default).
 */
export const CONNECT_OPTIONS: ConnectOptions = Object.freeze({
  capabilities: Object.freeze([
    "inset",
    "turbo",
    "overlap",
    "reveal",
    "controls",
  ] as const),
  presentations: Object.freeze(["steps", "playback"] as const),
  statuses: ROUND_STATUSES,
});

/**
 * Parses a Snapshot's copy against W-38's allow-list: a `steps` copy or a
 * `playback` copy, with exactly its fields, each well formed, or `undefined`.
 */
export const parseSnapshot = (
  data: unknown,
): GameSnapshot | GamePlaybackSnapshot | undefined =>
  // Each parser takes its own presentation only, so at most one succeeds.
  parseGameSnapshot(data) ?? parsePlaybackSnapshot(data);
