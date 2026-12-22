// The game's side of `se.controller/1` (specs/wrapper/the-game-iframe-and-the-
// controller-boundary.md, W-38). The types come from shell's type-only subpath,
// so nothing of the shell runs here; the values the game needs at run time (the
// schema name, the statuses it declares) are its own.
//
// What the Wrapper sends is untrusted until it is parsed: a message is read only
// through the own data properties of a plain object (never a getter), every
// field is checked, and a message with a missing or extra field, an unknown
// `type`, or a bad value is refused (`undefined`). A parsed message is a fresh,
// frozen copy, never the object that arrived.

import type {
  ActionMessage,
  HelloMessage,
  LayoutMessage,
  PlaySettings,
  RejectMessage,
  RejectReason,
  RevealedMessage,
  RoundsMessage,
  SettingsMessage,
  SnapshotMessage,
  SoundMessage,
  WrapperMessage,
} from "@intraverse/se-client-shell/controller";

import { parsePlaybackSnapshot } from "./book-snapshot.ts";
import { parseGameSnapshot, STATUSES } from "./game-snapshot.ts";
import {
  type Fields,
  hasFields,
  isIndex,
  oneOf,
  plainFields,
} from "./plain-data.ts";

/** The protocol's name and version, carried by every message. */
export const SCHEMA: HelloMessage["schema"] = "se.controller/1";

const REJECT_REASONS: readonly RejectReason[] = Object.freeze([
  "not_legal",
  "not_active",
  "busy",
  "invalid",
]);

/** The settings the game plays with until a `settings` arrives: turbo off. */
export const DEFAULT_SETTINGS: PlaySettings = Object.freeze({ turbo: false });

/** 1 to 64 characters from `[A-Za-z0-9_-]`, as the protocol says. */
const ACTION_ID = /^[A-Za-z0-9_-]{1,64}$/u;

/**
 * The game's `hello`: both presentations (the `steps` rounds and the book
 * slot's `playback`), all seven statuses, and the `inset` (RFC-005), `turbo`
 * (RFC-010), `overlap` (RFC-011), and `reveal` (ADR-019) capabilities, or,
 * `capable` false, the plain `hello` of its fallback (inset.ts).
 */
export const helloMessage = (capable = true): HelloMessage =>
  Object.freeze({
    schema: SCHEMA,
    type: "hello",
    presentations: Object.freeze(["steps", "playback"] as const),
    statuses: STATUSES,
    ...(capable
      ? {
          capabilities: Object.freeze([
            "inset",
            "turbo",
            "overlap",
            "reveal",
            "sound",
          ] as const),
        }
      : {}),
  });

/** A pick request for `option` of `step`, under the game's own `id`. */
export const actionMessage = (
  id: string,
  step: number,
  option: number,
): ActionMessage =>
  Object.freeze({
    schema: SCHEMA,
    type: "action",
    id,
    verb: "pick",
    args: Object.freeze({ step, option }),
  });

/**
 * The `revealed` message (the `reveal` capability): the game's reveal of the
 * result of `roundId` is done, so the Wrapper may show it in its bar.
 */
export const revealedMessage = (roundId: string): RevealedMessage =>
  Object.freeze({ schema: SCHEMA, type: "revealed", roundId });

/**
 * The `sound` request (the `sound` capability, ADR-020): the player pressed the
 * game's own button; the Wrapper answers with the `sound` to follow.
 */
export const soundMessage = (on: boolean): SoundMessage =>
  Object.freeze({ schema: SCHEMA, type: "sound", on });

const parseSnapshotMessage = (fields: Fields): SnapshotMessage | undefined => {
  if (!hasFields(fields, ["schema", "type", "snapshot"])) return undefined;
  const data = fields.get("snapshot");
  // Each parser takes its own presentation only, so at most one succeeds.
  const snapshot = parseGameSnapshot(data) ?? parsePlaybackSnapshot(data);
  return snapshot === undefined
    ? undefined
    : Object.freeze({ schema: SCHEMA, type: "snapshot", snapshot });
};

const parseRejectMessage = (fields: Fields): RejectMessage | undefined => {
  if (!hasFields(fields, ["schema", "type", "id", "reason"])) return undefined;
  const id = fields.get("id");
  const reason = fields.get("reason");
  if (typeof id !== "string" || !ACTION_ID.test(id)) return undefined;
  if (!oneOf(reason, REJECT_REASONS)) return undefined;
  return Object.freeze({ schema: SCHEMA, type: "reject", id, reason });
};

/**
 * The `layout` message (RFC-005): the band the Wrapper's bar covers, a whole
 * number of CSS pixels. The Wrapper sends it only to a game that declared the
 * `inset` capability, as this game does (inset.ts).
 */
const parseLayoutMessage = (fields: Fields): LayoutMessage | undefined => {
  if (!hasFields(fields, ["schema", "type", "insetBottom"])) return undefined;
  const insetBottom = fields.get("insetBottom");
  if (!isIndex(insetBottom)) return undefined;
  return Object.freeze({ schema: SCHEMA, type: "layout", insetBottom });
};

/**
 * The `settings` message (RFC-010): the player's turbo switch. The Wrapper
 * sends it only to a game that declared the `turbo` capability, as this game
 * does (inset.ts).
 */
const parseSettingsMessage = (fields: Fields): SettingsMessage | undefined => {
  if (!hasFields(fields, ["schema", "type", "turbo"])) return undefined;
  const turbo = fields.get("turbo");
  if (typeof turbo !== "boolean") return undefined;
  return Object.freeze({ schema: SCHEMA, type: "settings", turbo });
};

/**
 * The `rounds` message (RFC-011, ADR-018): the depth of overlapping book
 * rounds, a whole number from 1. The Wrapper sends it once, only to a game that
 * declared the `overlap` capability, as this game does (inset.ts).
 */
const parseRoundsMessage = (fields: Fields): RoundsMessage | undefined => {
  if (!hasFields(fields, ["schema", "type", "depth"])) return undefined;
  const depth = fields.get("depth");
  if (!isIndex(depth) || depth < 1) return undefined;
  return Object.freeze({ schema: SCHEMA, type: "rounds", depth });
};

/**
 * The `sound` message (ADR-020): whether sound is audible now (`on`: the
 * player's choice and the page being visible). The Wrapper sends it only to a
 * game that declared the `sound` capability, as this game does.
 */
const parseSoundMessage = (fields: Fields): SoundMessage | undefined => {
  if (!hasFields(fields, ["schema", "type", "on"])) return undefined;
  const on = fields.get("on");
  if (typeof on !== "boolean") return undefined;
  return Object.freeze({ schema: SCHEMA, type: "sound", on });
};

/**
 * Parses a message from the Wrapper against `se.controller/1`: a `snapshot`, a
 * `reject`, a `layout`, a `settings`, a `rounds`, or a `sound` with exactly its
 * fields, each well formed, or `undefined`.
 */
export const parseWrapperMessage = (
  data: unknown,
): WrapperMessage | undefined => {
  const fields = plainFields(data);
  if (fields === undefined || fields.get("schema") !== SCHEMA) return undefined;
  switch (fields.get("type")) {
    case "snapshot": {
      return parseSnapshotMessage(fields);
    }
    case "reject": {
      return parseRejectMessage(fields);
    }
    case "layout": {
      return parseLayoutMessage(fields);
    }
    case "settings": {
      return parseSettingsMessage(fields);
    }
    case "rounds": {
      return parseRoundsMessage(fields);
    }
    case "sound": {
      return parseSoundMessage(fields);
    }
    default: {
      return undefined;
    }
  }
};
