// The parser of what the Wrapper sends under `se.controller/1` (W-38, W-104,
// W-107, RFC-012). Only messages from the parent window at the parent origin
// reach it. A message is read through its own properties only; a message with
// a missing or an extra field, an unknown `type`, or a bad value is ignored
// (`undefined`). A Snapshot's copy is checked for its envelope only: its
// presentation, version, and round id, which the SDK itself reads.

import type { Amount } from "./money.ts";
import type { GamePlaybackSnapshot, GameSnapshot } from "./snapshot-types.ts";
import {
  CONTROLLER_SCHEMA,
  REJECT_REASONS,
  type RejectReason,
  type Status,
  STATUS_CODES,
} from "./vocabulary.ts";
import type { SdkAnswer, WrapperMessage } from "./wrapper-messages.ts";

type Fields = Readonly<Record<string, unknown>>;

const VALUE = /^(?:0|[1-9][0-9]{0,29})$/u;
const ID = /^[A-Za-z0-9_-]{1,64}$/u;
const UNIT = /^[A-Z0-9]{2,10}(?:-[A-Z0-9]{2,10})?$/u;
const DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/u;
const ADVISORY =
  /^(?:GHSA(?:-[23456789cfghjmpqrvwx]{4}){3}|\/docs\/game-sdk\/[a-z0-9/-]{1,120})$/u;

const plain = (value: unknown): Fields | undefined =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype
    ? (value as Fields)
    : undefined;

/** Exactly `required` and none but `optional`. */
const exactly = (
  fields: Fields,
  required: readonly string[],
  optional: readonly string[] = [],
): boolean =>
  required.every(key => Object.hasOwn(fields, key)) &&
  Object.keys(fields).every(
    key => required.includes(key) || optional.includes(key),
  );

const isCount = (value: unknown, min: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= min;

const isAmount = (value: unknown): value is Amount => {
  const fields = plain(value);
  return (
    fields !== undefined &&
    exactly(fields, ["value", "formatted"]) &&
    typeof fields["value"] === "string" &&
    VALUE.test(fields["value"]) &&
    typeof fields["formatted"] === "string" &&
    fields["formatted"].length > 0 &&
    fields["formatted"].length <= 64
  );
};

const isAmountOrNull = (value: unknown): boolean =>
  value === null || isAmount(value);

const isSdkAnswer = (value: unknown): value is SdkAnswer => {
  const fields = plain(value);
  if (fields === undefined) return false;
  if (!exactly(fields, ["status"], ["requiredFrom", "advisory"])) return false;
  const { status, requiredFrom, advisory } = fields;
  return (
    (status === "ok" || status === "deprecated" || status === "blocked") &&
    (requiredFrom === undefined) === (status !== "deprecated") &&
    (requiredFrom === undefined ||
      (typeof requiredFrom === "string" && DATE.test(requiredFrom))) &&
    (advisory === undefined ||
      (status !== "ok" &&
        typeof advisory === "string" &&
        ADVISORY.test(advisory)))
  );
};

/** A `steps` copy's steps, which a not-granted pick reads (decision 91). */
const hasSteps = (fields: Fields): boolean => {
  const steps = plain(fields["config"])?.["steps"];
  return (
    Array.isArray(steps) &&
    steps.every(step => {
      const each = plain(step);
      return (
        each !== undefined &&
        isCount(each["index"], 0) &&
        (each["selectedIndex"] === undefined ||
          isCount(each["selectedIndex"], 0))
      );
    })
  );
};

const isSnapshot = (
  value: unknown,
): value is GameSnapshot | GamePlaybackSnapshot => {
  const fields = plain(value);
  return (
    fields !== undefined &&
    (fields["presentation"] === "playback" ||
      (fields["presentation"] === "steps" && hasSteps(fields))) &&
    isCount(fields["version"], 0) &&
    (fields["roundId"] === undefined || typeof fields["roundId"] === "string")
  );
};

const isControls = (fields: Fields): boolean => {
  if (fields["granted"] === false) {
    return (
      exactly(fields, ["schema", "type", "granted", "sdk"]) &&
      isSdkAnswer(fields["sdk"])
    );
  }
  const { toasts, mode, unit, decimals, sdk } = fields;
  return (
    fields["granted"] === true &&
    exactly(fields, [
      "schema",
      "type",
      "granted",
      "toasts",
      "mode",
      "unit",
      "decimals",
      "sdk",
    ]) &&
    (toasts === "game" || toasts === "wrapper") &&
    (mode === "real" || mode === "demo") &&
    typeof unit === "string" &&
    UNIT.test(unit) &&
    isCount(decimals, 0) &&
    decimals <= 77 &&
    isSdkAnswer(sdk)
  );
};

const isMoney = (fields: Fields): boolean => {
  const { stakes } = fields;
  return (
    exactly(fields, [
      "schema",
      "type",
      "stakes",
      "armed",
      "payout",
      "banked",
    ]) &&
    Array.isArray(stakes) &&
    stakes.length > 0 &&
    stakes.every(stake => isAmount(stake)) &&
    isAmountOrNull(fields["armed"]) &&
    isAmountOrNull(fields["payout"]) &&
    isAmountOrNull(fields["banked"])
  );
};

const isPolicy = (fields: Fields): boolean => {
  const { counts, requireLossLimit } = fields;
  return (
    exactly(fields, ["schema", "type", "counts", "requireLossLimit"]) &&
    typeof requireLossLimit === "boolean" &&
    (counts === null ||
      (Array.isArray(counts) &&
        counts.length > 0 &&
        counts.every(count => isCount(count, 1))))
  );
};

/** One field of `type`, checked by `valid`. */
const one = (
  fields: Fields,
  key: string,
  valid: (value: unknown) => boolean,
): boolean => exactly(fields, ["schema", "type", key]) && valid(fields[key]);

const CHECKS: Readonly<
  Record<WrapperMessage["type"], (fields: Fields) => boolean>
> = {
  snapshot: fields => one(fields, "snapshot", isSnapshot),
  reject: fields =>
    exactly(fields, ["schema", "type", "id", "reason"]) &&
    typeof fields["id"] === "string" &&
    ID.test(fields["id"]) &&
    REJECT_REASONS.includes(fields["reason"] as RejectReason),
  layout: fields => one(fields, "insetBottom", value => isCount(value, 0)),
  settings: fields => one(fields, "turbo", value => typeof value === "boolean"),
  sound: fields => one(fields, "on", value => typeof value === "boolean"),
  rounds: fields => one(fields, "depth", value => isCount(value, 1)),
  controls: isControls,
  money: isMoney,
  autoplayPolicy: isPolicy,
  status: fields =>
    one(fields, "status", value => STATUS_CODES.includes(value as Status)),
  ok: fields =>
    one(fields, "id", value => typeof value === "string" && ID.test(value)),
};

/** A message from the Wrapper, or `undefined` when it breaks the schema. */
export const parseWrapperMessage = (
  data: unknown,
): WrapperMessage | undefined => {
  const fields = plain(data);
  if (fields?.["schema"] !== CONTROLLER_SCHEMA) return undefined;
  const type = fields["type"];
  if (typeof type !== "string" || !Object.hasOwn(CHECKS, type))
    return undefined;
  const check = CHECKS[type as WrapperMessage["type"]];
  return check(fields) ? (fields as unknown as WrapperMessage) : undefined;
};
