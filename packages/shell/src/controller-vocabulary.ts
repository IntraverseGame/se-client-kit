// The runtime vocabulary of the controller protocol `se.controller/1` (W-38):
// its name, the presentations, the round statuses, and the closed list of
// capabilities a game may declare in its `hello`. The types are the game
// SDK's, imported as types only, so the shell imports nothing from it at run
// time (RFC-013 decision 93); each list here is typed by them with `Every`,
// so the typecheck fails if one misses a member of the SDK's union. The messages that use it are in `controller-protocol.ts`,
// which re-exports it.

import type {
  ControllerSchema,
  GameCapability,
  Presentation,
  RoundStatus,
} from "@intraverse/se-client-game-sdk-ts";

export type { GameCapability, Presentation, RoundStatus };

/**
 * `T`, or `never` when `List` misses one of `T`'s members: a list typed with it
 * fails the typecheck once the SDK's union grows past it.
 */
export type Every<T, List extends readonly T[]> = [
  Exclude<T, List[number]>,
] extends [never]
  ? T
  : never;

/** The protocol's name and version, carried by every message. */
export const CONTROLLER_SCHEMA: ControllerSchema = "se.controller/1";

const PRESENTATION_LIST = [
  "steps",
  "playback",
] as const satisfies readonly Presentation[];

export const PRESENTATIONS: ReadonlySet<string> = new Set<
  Every<Presentation, typeof PRESENTATION_LIST>
>(PRESENTATION_LIST);

/** Every status, in the schema's order. A game must declare all seven. */
const ROUND_STATUS_LIST = [
  "idle",
  "starting",
  "active",
  "resolving",
  "won",
  "lost",
  "canceled",
] as const satisfies readonly RoundStatus[];

export const ROUND_STATUSES: readonly RoundStatus[] =
  Object.freeze<readonly Every<RoundStatus, typeof ROUND_STATUS_LIST>[]>(
    ROUND_STATUS_LIST,
  );

export const STATUSES: ReadonlySet<string> = new Set(ROUND_STATUSES);

/**
 * The closed list of capabilities (RFC-005, W-38): `inset`, `turbo` (RFC-010),
 * `overlap` (RFC-011), `reveal` (ADR-019), and `controls` (RFC-013, the HUD
 * grant). An unknown one fails the `hello`, so the list grows only with the
 * spec.
 */
const CAPABILITY_LIST = [
  "inset",
  "turbo",
  "overlap",
  "reveal",
  "sound",
  "controls",
] as const satisfies readonly GameCapability[];

export const CAPABILITIES: ReadonlySet<string> = new Set<
  Every<GameCapability, typeof CAPABILITY_LIST>
>(CAPABILITY_LIST);
