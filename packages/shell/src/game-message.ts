// The parser of what the game sends under `se.controller/1` (W-38). The game is
// untrusted: a message is read only through the own data properties of a
// plain object (never a getter, so no game code runs), every field is checked,
// and a message with a field outside its set is ignored.

import {
  type ActionMessage,
  CAPABILITIES,
  CONTROLLER_SCHEMA,
  type GameCapability,
  type HelloMessage,
  type MultiBet,
  type Pick,
  type Presentation,
  PRESENTATIONS,
  type RevealedMessage,
  type SoundMessage,
  ROUND_STATUSES,
  type RoundStatus,
  STATUSES,
} from "./controller-protocol.ts";
import { type Fields, hasExactly, plainFields } from "./plain-fields.ts";

/** What the parser makes of a message from the game. */
export type ParsedGameMessage =
  | { readonly kind: "hello"; readonly message: HelloMessage }
  | { readonly kind: "action"; readonly message: ActionMessage }
  | { readonly kind: "revealed"; readonly message: RevealedMessage }
  | { readonly kind: "sound"; readonly message: SoundMessage }
  /** A well-formed `action` whose `verb` or `args` are bad: `reject: invalid`. */
  | { readonly kind: "invalid-action"; readonly id: string }
  /** Anything else: ignored. */
  | { readonly kind: "ignored" };

const IGNORED: ParsedGameMessage = Object.freeze({ kind: "ignored" });

const ACTION_ID = /^[A-Za-z0-9_-]{1,64}$/u;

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

/** A controller's name: open, so the list grows without a break. */
const CONTROLLER_NAME = /^[a-z0-9-]{1,32}$/u;

/**
 * A `hello`'s `multiBet`: exactly a `unit` name and `counts`, 2 to 6 whole
 * numbers from 1 to 100, strictly ascending, read as data.
 */
const readMultiBet = (value: unknown): MultiBet | undefined => {
  const fields = plainFields(value);
  if (fields === undefined || !hasExactly(fields, ["unit", "counts"])) {
    return undefined;
  }
  const unit = fields.get("unit");
  const list = fields.get("counts");
  if (typeof unit !== "string" || !CONTROLLER_NAME.test(unit)) return undefined;
  try {
    if (!Array.isArray(list) || list.length < 2 || list.length > 6) {
      return undefined;
    }
    const descriptors = Object.getOwnPropertyDescriptors(list);
    if (Reflect.ownKeys(descriptors).length !== list.length + 1) {
      return undefined;
    }
    const counts: number[] = [];
    for (let index = 0; index < list.length; index += 1) {
      const descriptor = descriptors[index];
      if (descriptor === undefined || !("value" in descriptor)) {
        return undefined;
      }
      const count: unknown = descriptor.value;
      const last = counts.at(-1) ?? 0;
      if (!isIndex(count) || count > 100 || count <= last) return undefined;
      counts.push(count);
    }
    return Object.freeze({ unit, counts: Object.freeze(counts) });
  } catch {
    return undefined;
  }
};

const parseHello = (fields: Fields): ParsedGameMessage => {
  // `capabilities` (RFC-005), `controller`, and `multiBet` are optional: the
  // four fields, and each of the three that is there, and no other.
  const declares = fields.has("capabilities");
  const names = fields.has("controller");
  const offers = fields.has("multiBet");
  if (
    !hasExactly(fields, [
      ...HELLO_FIELDS,
      ...(declares ? ["capabilities"] : []),
      ...(names ? ["controller"] : []),
      ...(offers ? ["multiBet"] : []),
    ])
  ) {
    return IGNORED;
  }
  const multiBet = offers ? readMultiBet(fields.get("multiBet")) : undefined;
  if (offers && multiBet === undefined) return IGNORED;
  // A well-formed name is taken whether or not the Wrapper knows it; anything
  // else fails the `hello`.
  const controller: unknown = fields.get("controller");
  if (
    names &&
    (typeof controller !== "string" || !CONTROLLER_NAME.test(controller))
  ) {
    return IGNORED;
  }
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
  if (
    presentations === undefined ||
    statuses === undefined ||
    (declares && capabilities === undefined)
  ) {
    return IGNORED;
  }
  const message: HelloMessage = Object.freeze({
    schema: CONTROLLER_SCHEMA,
    type: "hello",
    presentations,
    statuses,
    ...(capabilities === undefined ? {} : { capabilities }),
    ...(typeof controller === "string" ? { controller } : {}),
    ...(multiBet === undefined ? {} : { multiBet }),
  });
  return Object.freeze({ kind: "hello", message });
};

const parseAction = (fields: Fields): ParsedGameMessage => {
  if (!hasExactly(fields, ["schema", "type", "id", "verb", "args"])) {
    return IGNORED;
  }
  const id = fields.get("id");
  if (typeof id !== "string" || !ACTION_ID.test(id)) return IGNORED;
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
  // `roundId` is optional (ADR-019): without it, every held result goes.
  if (hasExactly(fields, ["schema", "type"])) {
    const message: RevealedMessage = Object.freeze({
      schema: CONTROLLER_SCHEMA,
      type: "revealed",
    });
    return Object.freeze({ kind: "revealed", message });
  }
  if (!hasExactly(fields, ["schema", "type", "roundId"])) return IGNORED;
  const roundId = fields.get("roundId");
  if (typeof roundId !== "string" || !ROUND_ID.test(roundId)) return IGNORED;
  const message: RevealedMessage = Object.freeze({
    schema: CONTROLLER_SCHEMA,
    type: "revealed",
    roundId,
  });
  return Object.freeze({ kind: "revealed", message });
};

const parseSound = (fields: Fields): ParsedGameMessage => {
  if (!hasExactly(fields, ["schema", "type", "on"])) return IGNORED;
  const on = fields.get("on");
  if (typeof on !== "boolean") return IGNORED;
  const message: SoundMessage = Object.freeze({
    schema: CONTROLLER_SCHEMA,
    type: "sound",
    on,
  });
  return Object.freeze({ kind: "sound", message });
};

/**
 * Parses a message from the game against `se.controller/1`. A `hello`, a
 * `revealed`, a `sound`, or an `action` with exactly its fields, each well
 * formed, is returned typed; a well-formed `action` envelope (its fields, the
 * schema, and a valid `id`) with a bad `verb` or `args` is `invalid-action`;
 * anything else is ignored.
 */
export const parseGameMessage = (data: unknown): ParsedGameMessage => {
  const fields = plainFields(data);
  if (fields === undefined || fields.get("schema") !== CONTROLLER_SCHEMA) {
    return IGNORED;
  }
  switch (fields.get("type")) {
    case "hello": {
      return parseHello(fields);
    }
    case "action": {
      return parseAction(fields);
    }
    case "revealed": {
      return parseRevealed(fields);
    }
    case "sound": {
      return parseSound(fields);
    }
    default: {
      return IGNORED;
    }
  }
};

/**
 * Whether a `hello` declares what the Wrapper needs: all seven statuses (W-30)
 * and at least one presentation, which the parser already requires. `steps` is
 * no longer required (RFC-003): a Snapshot is sent only in a presentation the
 * game declared, and one the game did not declare makes it incompatible when it
 * is about to be sent (controller-bridge.ts).
 */
export const isCompatible = (hello: HelloMessage): boolean =>
  hello.presentations.length > 0 &&
  ROUND_STATUSES.every(status => hello.statuses.includes(status));
