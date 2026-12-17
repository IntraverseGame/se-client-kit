// The parser of the HUD's game messages (W-38's message rules, W-104, W-105,
// W-111): the `hello`'s `controls` field, `controlsAck`, and the commands
// `stake`, `start`, `cashout`, and `autoplay`. Read as game-message.ts reads
// every message: own data properties of a plain object only, every field
// checked, exactly the fields named.

import type {
  AutoplayMessage,
  CashoutMessage,
  ControlsRequest,
  SdkIdentity,
  StakeMessage,
  StartMessage,
} from "./controller-protocol.ts";
import { CONTROLLER_SCHEMA } from "./controller-vocabulary.ts";
import { type Fields, hasExactly, plainFields } from "./plain-fields.ts";
import { isSemver } from "./semver.ts";

/** A command's `id` (W-38's rule for `action`, every command; decision 63). */
export const COMMAND_ID: RegExp = /^[A-Za-z0-9_-]{1,64}$/u;

/** An amount's `value`: base units, a decimal string (W-107). */
export const AMOUNT_VALUE: RegExp = /^(?:0|[1-9][0-9]{0,29})$/u;

/** A HUD command the game may send (W-105). */
export type HudCommand =
  | StakeMessage
  | StartMessage
  | CashoutMessage
  | AutoplayMessage;

/** The type of a HUD command. */
export type HudCommandType = HudCommand["type"];

/**
 * A HUD command whose envelope is well formed (exactly its fields, the schema,
 * and a valid `id`): `command` is the typed message, or `undefined` when a
 * field's content fails the schema. The bridge decides which of the two it
 * answers: `not_granted` needs only the envelope (decision 60), and
 * `autoplay`'s off state is checked before its fields (W-111).
 */
export type ParsedCommand = {
  readonly kind: "command";
  readonly type: HudCommandType;
  readonly id: string;
  readonly command: HudCommand | undefined;
};

/**
 * The longest `controls.sdk.name` (W-104): 64, so the SDK's own package name,
 * `@intraverse/se-client-game-sdk-ts` (33 characters), fits.
 */
export const SDK_NAME_MAX = 64;

const isText = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= max;

const readSdk = (value: unknown): SdkIdentity | undefined => {
  const fields = plainFields(value);
  if (fields === undefined || !hasExactly(fields, ["name", "version"])) {
    return undefined;
  }
  const name = fields.get("name");
  const version = fields.get("version");
  if (
    !isText(name, SDK_NAME_MAX) ||
    !isText(version, 32) ||
    !isSemver(version)
  ) {
    return undefined;
  }
  return Object.freeze({ name, version });
};

/** The `hello`'s `controls`: exactly `{ toasts, sdk? }` (W-38, W-104). */
export const readControls = (value: unknown): ControlsRequest | undefined => {
  const fields = plainFields(value);
  if (fields === undefined) return undefined;
  const withSdk = fields.has("sdk");
  if (!hasExactly(fields, withSdk ? ["toasts", "sdk"] : ["toasts"])) {
    return undefined;
  }
  const toasts = fields.get("toasts");
  if (toasts !== "game" && toasts !== "wrapper") return undefined;
  if (!withSdk) return Object.freeze({ toasts });
  const sdk = readSdk(fields.get("sdk"));
  return sdk === undefined ? undefined : Object.freeze({ toasts, sdk });
};

const AUTOPLAY_OPTIONAL = ["lossLimit", "winLimit", "stopOnWin"] as const;

/** Whether `fields` has the names `required`, any of `optional`, and no other. */
const hasFields = (
  fields: Fields,
  required: readonly string[],
  optional: readonly string[],
): boolean =>
  required.every(name => fields.has(name)) &&
  [...fields.keys()].every(
    name => required.includes(name) || optional.includes(name),
  );

const readAutoplay = (
  fields: Fields,
  id: string,
): AutoplayMessage | undefined => {
  const rounds = fields.get("rounds");
  if (
    typeof rounds !== "number" ||
    !Number.isSafeInteger(rounds) ||
    rounds < 1
  ) {
    return undefined;
  }
  const lossLimit = fields.get("lossLimit");
  const winLimit = fields.get("winLimit");
  const stopOnWin = fields.get("stopOnWin");
  for (const limit of [lossLimit, winLimit]) {
    if (
      limit !== undefined &&
      (typeof limit !== "string" || !AMOUNT_VALUE.test(limit))
    ) {
      return undefined;
    }
  }
  if (stopOnWin !== undefined && typeof stopOnWin !== "boolean")
    return undefined;
  return Object.freeze({
    schema: CONTROLLER_SCHEMA,
    type: "autoplay",
    id,
    rounds,
    ...(typeof lossLimit === "string" ? { lossLimit } : {}),
    ...(typeof winLimit === "string" ? { winLimit } : {}),
    ...(typeof stopOnWin === "boolean" ? { stopOnWin } : {}),
  });
};

const readContent = (
  type: HudCommandType,
  fields: Fields,
  id: string,
): HudCommand | undefined => {
  if (type === "cashout") {
    return Object.freeze({ schema: CONTROLLER_SCHEMA, type, id });
  }
  if (type === "autoplay") return readAutoplay(fields, id);
  const amount = fields.get("amount");
  if (typeof amount !== "string" || !AMOUNT_VALUE.test(amount))
    return undefined;
  return Object.freeze({ schema: CONTROLLER_SCHEMA, type, id, amount });
};

/**
 * A HUD command's envelope and content (W-105, W-111), or `undefined` when its
 * envelope is not well formed (ignored).
 */
export const parseCommand = (
  type: HudCommandType,
  fields: Fields,
): ParsedCommand | undefined => {
  const base = ["schema", "type", "id"];
  const envelope =
    type === "autoplay"
      ? hasFields(fields, [...base, "rounds"], AUTOPLAY_OPTIONAL)
      : hasExactly(fields, type === "cashout" ? base : [...base, "amount"]);
  const id = fields.get("id");
  if (!envelope || typeof id !== "string" || !COMMAND_ID.test(id)) {
    return undefined;
  }
  return Object.freeze({
    kind: "command",
    type,
    id,
    command: readContent(type, fields, id),
  });
};
