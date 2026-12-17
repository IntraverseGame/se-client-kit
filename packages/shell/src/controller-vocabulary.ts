// The runtime vocabulary of the controller protocol `se.controller/1` (W-38):
// its name, the presentations, the round statuses, and the closed list of
// capabilities a game may declare in its `hello`. The types are the game
// SDK's, imported as types only, so the shell imports nothing from it at run
// time (RFC-013 decision 93); each value here is typed by them, so the two
// cannot drift apart. The messages that use it are in `controller-protocol.ts`,
// which re-exports it.

import type {
  ControllerSchema,
  GameCapability,
  Presentation,
  RoundStatus,
} from "@intraverse/se-client-game-sdk-ts";

export type { GameCapability, Presentation, RoundStatus };

/** The protocol's name and version, carried by every message. */
export const CONTROLLER_SCHEMA: ControllerSchema = "se.controller/1";

export const PRESENTATIONS: ReadonlySet<string> = new Set<Presentation>([
  "steps",
  "playback",
]);

/** Every status, in the schema's order. A game must declare all seven. */
export const ROUND_STATUSES: readonly RoundStatus[] = Object.freeze([
  "idle",
  "starting",
  "active",
  "resolving",
  "won",
  "lost",
  "canceled",
] as const);

export const STATUSES: ReadonlySet<string> = new Set(ROUND_STATUSES);

/**
 * The closed list of capabilities (RFC-005, W-38): `inset`, `turbo` (RFC-010),
 * `overlap` (RFC-011), `reveal` (ADR-019), and `controls` (RFC-013, the HUD
 * grant). An unknown one fails the `hello`, so the list grows only with the
 * spec.
 */
export const CAPABILITIES: ReadonlySet<string> = new Set<GameCapability>([
  "inset",
  "turbo",
  "overlap",
  "reveal",
  "sound",
  "controls",
]);
