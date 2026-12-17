// The parser of what the game sends under `se.controller/1` (W-38, and RFC-013's
// `controls` request, `controlsAck` and HUD commands, W-104, W-105). The game is
// untrusted: a message is read only through the own data properties of a
// plain object (never a getter, so no game code runs), every field is checked,
// and a message with a field outside its set is ignored.

import {
  type ActionMessage,
  CAPABILITIES,
  CONTROLLER_SCHEMA,
  type GameCapability,
  type HelloMessage,
  type Pick,
  type Presentation,
  PRESENTATIONS,
  type RevealedMessage,
  ROUND_STATUSES,
  type RoundStatus,
  STATUSES,
} from "./controller-protocol.ts";
import {
  COMMAND_ID,
  type ParsedCommand,
  parseCommand,
  readControls,
} from "./game-message-hud.ts";
import { type Fields, hasExactly, plainFields } from "./plain-fields.ts";

/** What the parser makes of a message from the game. */
export type ParsedGameMessage =
  | { readonly kind: "hello"; readonly message: HelloMessage }
  | { readonly kind: "action"; readonly message: ActionMessage }
  | { readonly kind: "revealed"; readonly message: RevealedMessage }
  /** `controlsAck` (W-104). */
  | { readonly kind: "controlsAck" }
  /** The game's sound button: set the player's Sound switch (RFC-012). */
  | { readonly kind: "sound"; readonly on: boolean }
  /**
   * The game's audio stayed blocked after "audible now" (`blocked: true`), or
   * plays again (`false`): `sound` with `blocked` in place of `on` (RFC-012).
   */
  | { readonly kind: "sound-blocked"; readonly blocked: boolean }
  /** A HUD command's envelope (W-105). */
  | ParsedCommand
  /** A well-formed `action` whose `verb` or `args` are bad: `reject: invalid`. */
  | { readonly kind: "invalid-action"; readonly id: string }
  /** Anything else: ignored. */
  | { readonly kind: "ignored" };

const IGNORED: ParsedGameMessage = Object.freeze({ kind: "ignored" });
const CONTROLS_ACK: ParsedGameMessage = Object.freeze({ kind: "controlsAck" });

/** A round id as the Snapshot schema gives it: a lowercase UUIDv7. */
const ROUND_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;

/** A non-empty array with no repeats, every item from `allowed`. */
const readList = <T extends string>(
  value: unknown,
  allowed: ReadonlySet<string>,
): readonly T[] | undefined => {
  try {
    if (!Array.isArray(value) || value.length === 0) return undefined;
    const descriptors = Object.getOwnPropertyDescriptors(value);
    // Exactly the indexes and `length`: no extra or symbol-keyed member.
    if (Reflect.ownKeys(descriptors).length !== value.length + 1) {
      return undefined;
    }
    const items: string[] = [];
    for (let index = 0; index < value.length; index += 1) {
      const descriptor = descriptors[index];
      if (descriptor === undefined || !("value" in descriptor)) {
        return undefined;
      }
      const item: unknown = descriptor.value;
      if (typeof item !== "string" || !allowed.has(item)) return undefined;
      if (items.includes(item)) return undefined;
      items.push(item);
    }
    return Object.freeze(items as T[]);
  } catch {
    return undefined;
  }
};

const isIndex = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

const readPick = (value: unknown): Pick | undefined => {
  const fields = plainFields(value);
  if (fields === undefined || !hasExactly(fields, ["step", "option"])) {
    return undefined;
  }
  const step = fields.get("step");
  const option = fields.get("option");
  if (!isIndex(step) || !isIndex(option)) return undefined;
  return Object.freeze({ step, option });
};

const HELLO_FIELDS = ["schema", "type", "presentations", "statuses"];

const parseHello = (fields: Fields): ParsedGameMessage => {
  // `capabilities` is optional (RFC-005), and `controls` is present exactly
  // when the capabilities hold `controls` (RFC-013, W-38).
  const declares = fields.has("capabilities");
  const asks = fields.has("controls");
  const names = [
    ...HELLO_FIELDS,
    ...(declares ? ["capabilities"] : []),
    ...(asks ? ["controls"] : []),
  ];
  if (!hasExactly(fields, names)) return IGNORED;
  const presentations = readList<Presentation>(
    fields.get("presentations"),
    PRESENTATIONS,
  );
  const statuses = readList<RoundStatus>(fields.get("statuses"), STATUSES);
  // A non-empty list of distinct capabilities from the closed list: an
  // unknown one fails the `hello`, so the list grows only with the spec.
  const capabilities = declares
    ? readList<GameCapability>(fields.get("capabilities"), CAPABILITIES)
    : undefined;
  const controls = asks ? readControls(fields.get("controls")) : undefined;
  if (
    presentations === undefined ||
    statuses === undefined ||
    (declares && capabilities === undefined) ||
    asks !== (capabilities?.includes("controls") === true) ||
    (asks && controls === undefined)
  ) {
    return IGNORED;
  }
  const message: HelloMessage = Object.freeze({
    schema: CONTROLLER_SCHEMA,
    type: "hello",
    presentations,
    statuses,
    ...(capabilities === undefined ? {} : { capabilities }),
    ...(controls === undefined ? {} : { controls }),
  });
  return Object.freeze({ kind: "hello", message });
};

const parseAction = (fields: Fields): ParsedGameMessage => {
  if (!hasExactly(fields, ["schema", "type", "id", "verb", "args"])) {
    return IGNORED;
  }
  const id = fields.get("id");
  if (typeof id !== "string" || !COMMAND_ID.test(id)) return IGNORED;
  const args = readPick(fields.get("args"));
  if (fields.get("verb") !== "pick" || args === undefined) {
    return Object.freeze({ kind: "invalid-action", id });
  }
  const message: ActionMessage = Object.freeze({
    schema: CONTROLLER_SCHEMA,
    type: "action",
    id,
    verb: "pick",
    args,
  });
  return Object.freeze({ kind: "action", message });
};

const parseRevealed = (fields: Fields): ParsedGameMessage => {
  // `roundId` is optional (ADR-019): without it, every held result goes. `id`
  // is optional too, and the bridge takes it only from a granted game (W-105).
  const withRound = fields.has("roundId");
  const withId = fields.has("id");
  const names = [
    "schema",
    "type",
    ...(withRound ? ["roundId"] : []),
    ...(withId ? ["id"] : []),
  ];
  if (!hasExactly(fields, names)) return IGNORED;
  const roundId = fields.get("roundId");
  const id = fields.get("id");
  if (
    (withRound && (typeof roundId !== "string" || !ROUND_ID.test(roundId))) ||
    (withId && (typeof id !== "string" || !COMMAND_ID.test(id)))
  ) {
    return IGNORED;
  }
  const message: RevealedMessage = Object.freeze({
    schema: CONTROLLER_SCHEMA,
    type: "revealed",
    ...(typeof roundId === "string" ? { roundId } : {}),
    ...(typeof id === "string" ? { id } : {}),
  });
  return Object.freeze({ kind: "revealed", message });
};

/**
 * Parses a message from the game against `se.controller/1`. A `hello`, a
 * `revealed`, an `action`, a `controlsAck`, or a `sound` (with `on`, or with
 * `blocked`) with exactly its fields, each well formed, is returned typed; a
 * well-formed `action` envelope (its fields, the schema, and a valid `id`) with
 * a bad `verb` or `args` is `invalid-action`; a HUD command with a valid `id`
 * is a `command`, its content parsed or `undefined` (the bridge answers
 * `not_granted` or ignores it); anything else is ignored.
 */
export const parseGameMessage = (data: unknown): ParsedGameMessage => {
  const fields = plainFields(data);
  if (fields === undefined || fields.get("schema") !== CONTROLLER_SCHEMA) {
    return IGNORED;
  }
  const type = fields.get("type");
  switch (type) {
    case "hello": {
      return parseHello(fields);
    }
    case "action": {
      return parseAction(fields);
    }
    case "revealed": {
      return parseRevealed(fields);
    }
    case "controlsAck": {
      return hasExactly(fields, ["schema", "type"]) ? CONTROLS_ACK : IGNORED;
    }
    case "sound": {
      const on = fields.get("on");
      const blocked = fields.get("blocked");
      if (hasExactly(fields, ["schema", "type", "on"])) {
        return typeof on === "boolean"
          ? Object.freeze({ kind: "sound", on })
          : IGNORED;
      }
      return hasExactly(fields, ["schema", "type", "blocked"]) &&
        typeof blocked === "boolean"
        ? Object.freeze({ kind: "sound-blocked", blocked })
        : IGNORED;
    }
    case "stake":
    case "start":
    case "cashout":
    case "autoplay": {
      return parseCommand(type, fields) ?? IGNORED;
    }
    default: {
      return IGNORED;
    }
  }
};

/**
 * Whether a `hello` declares what the Wrapper needs: all seven statuses (W-30)
 * and at least one presentation, which the parser already requires. `steps` is
 * no longer required (RFC-003, issue #146): a Snapshot is sent only in a
 * presentation the game declared, and one the game did not declare makes it
 * incompatible when it is about to be sent (controller-bridge.ts).
 */
export const isCompatible = (hello: HelloMessage): boolean =>
  hello.presentations.length > 0 &&
  ROUND_STATUSES.every(status => hello.statuses.includes(status));
