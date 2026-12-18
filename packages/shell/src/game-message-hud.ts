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
import { freeze } from "./freeze.ts";
import { type Fields, hasExactly, plainFields } from "./plain-fields.ts";
import { isSemver } from "./semver.ts";

/** A command's `id` (W-38's rule for `action`, every command; decision 63). */
export const COMMAND_ID: RegExp = /^[A-Za-z0-9_-]{1,64}$/u;

/** An amount's `value`: base units, a decimal string (W-107). */
const AMOUNT_VALUE: RegExp = /^(?:0|[1-9][0-9]{0,29})$/u;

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

export const isText = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= max;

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

const readSdk = (value: unknown): SdkIdentity | undefined => {
  const fields = plainFields(value);
  if (fields === undefined || !hasExactly(fields, ["name", "version"])) {
    return undefined;
  }
  const version = fields.get("version");
  return isText(fields.get("name"), SDK_NAME_MAX) &&
    isText(version, 32) &&
    isSemver(version)
    ? (freeze(Object.fromEntries(fields)) as SdkIdentity)
    : undefined;
};

/** The `hello`'s `controls`: exactly `{ toasts, sdk? }` (W-38, W-104). */
export const readControls = (value: unknown): ControlsRequest | undefined => {
  const fields = plainFields(value);
  if (fields === undefined || !hasFields(fields, ["toasts"], ["sdk"])) {
    return undefined;
  }
  const toasts = fields.get("toasts");
  if (toasts !== "game" && toasts !== "wrapper") return undefined;
  if (!fields.has("sdk")) return freeze({ toasts });
  const sdk = readSdk(fields.get("sdk"));
  return sdk === undefined ? undefined : freeze({ toasts, sdk });
};

const AUTOPLAY_OPTIONAL = ["lossLimit", "winLimit", "stopOnWin"] as const;

export const isAmount = (value: unknown): value is string =>
  typeof value === "string" && AMOUNT_VALUE.test(value);

/** Whether a command's fields, its envelope checked, are each well formed. */
const wellFormed = (type: HudCommandType, fields: Fields): boolean => {
  if (type === "cashout") return true;
  if (type !== "autoplay") return isAmount(fields.get("amount"));
  const rounds = fields.get("rounds");
  return (
    Number.isSafeInteger(rounds) &&
    (rounds as number) >= 1 &&
    AUTOPLAY_OPTIONAL.every(name => {
      const value = fields.get(name);
      return (
        value === undefined ||
        (name === "stopOnWin" ? typeof value === "boolean" : isAmount(value))
      );
    })
  );
};

/**
 * The command itself: its envelope holds only the names its type allows and
 * each value is checked, so it is its fields, an absent optional left out.
 */
const readContent = (
  type: HudCommandType,
  fields: Fields,
): HudCommand | undefined =>
  wellFormed(type, fields)
    ? (freeze(
        Object.fromEntries(
          [...fields].filter(([, value]) => value !== undefined),
        ),
      ) as HudCommand)
    : undefined;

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
  return freeze({
    kind: "command",
    type,
    id,
    command: readContent(type, fields),
  });
};
