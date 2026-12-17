// The environment configuration's optional `gameSdk` field (W-110, ADR-026;
// specs/wrapper.md, Configuration): the SDK version gate's policy per SDK
// name, `{ [sdkName]: { minimum?, blocked?, deprecated? } }`, read here and
// given to the shell's bridge, which runs the gate. Absent means the compiled
// floor only, nothing blocked or deprecated. Any other key or shape refuses the
// whole document (`invalid-game-sdk`, naming the field, never a value). The
// verify page applies the same rule to the same document
// (apps/verify/src/game-sdk-config.ts, V-3).

import type {
  GameSdkEntry,
  GameSdkPolicy,
  GameSdkRange,
} from "@intraverse/se-client-shell";

import { isRecord } from "./config-urls.ts";

/** A semver version, semver.org's grammar (the shell's gate parses the same). */
const SEMVER =
  /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-((?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/u;
const MAJOR = /^(?:0|[1-9][0-9]{0,8})$/u;
const DATE = /^\d{4}-\d{2}-\d{2}$/u;
const ADVISORY =
  /^(?:GHSA(?:-[23456789cfghjmpqrvwx]{4}){3}|\/docs\/game-sdk\/[a-z0-9/-]{1,120})$/u;

type Fields = Readonly<Record<string, unknown>>;

/** Only `allowed` keys, and every one in `required`. */
const shaped = (
  value: Fields,
  allowed: readonly string[],
  required: readonly string[] = [],
): boolean =>
  Object.keys(value).every(key => allowed.includes(key)) &&
  required.every(key => Object.hasOwn(value, key));

const isSemver = (value: unknown): value is string =>
  typeof value === "string" && SEMVER.test(value);

/** A real calendar date `YYYY-MM-DD`, in UTC. */
const isDate = (value: unknown): value is string =>
  typeof value === "string" &&
  DATE.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

const isAdvisory = (value: unknown): boolean =>
  value === undefined || (typeof value === "string" && ADVISORY.test(value));

const readMinimum = (value: unknown): GameSdkEntry["minimum"] | null => {
  if (isSemver(value)) return value;
  if (!isRecord(value)) return null;
  const floors: Record<string, string> = {};
  for (const [major, version] of Object.entries(value)) {
    // Each floor is a version of its own major.
    if (!MAJOR.test(major) || !isSemver(version)) return null;
    if (version.split(".")[0] !== major) return null;
    floors[major] = version;
  }
  return Object.freeze(floors);
};

const readRange = (value: unknown): GameSdkRange | undefined => {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const bounds: { from?: string; below: string }[] = [];
  for (const bound of value as unknown[]) {
    if (!isRecord(bound) || !shaped(bound, ["from", "below"], ["below"])) {
      return undefined;
    }
    const { from, below } = bound;
    if (!isSemver(below) || (from !== undefined && !isSemver(from))) {
      return undefined;
    }
    bounds.push(
      Object.freeze(from === undefined ? { below } : { from, below }),
    );
  }
  return Object.freeze(bounds);
};

/** A `blocked` or `deprecated` list, each item read by `read`. */
const readList = <Item>(
  value: unknown,
  read: (item: Fields) => Item | undefined,
): readonly Item[] | undefined => {
  if (!Array.isArray(value)) return undefined;
  const items: Item[] = [];
  for (const item of value as unknown[]) {
    const shown = isRecord(item) ? read(item) : undefined;
    if (shown === undefined) return undefined;
    items.push(shown);
  }
  return Object.freeze(items);
};

type Blocked = NonNullable<GameSdkEntry["blocked"]>[number];
type Deprecated = NonNullable<GameSdkEntry["deprecated"]>[number];

const readBlocked = (item: Fields): Blocked | undefined => {
  if (!shaped(item, ["range", "advisory"], ["range"])) return undefined;
  const range = readRange(item["range"]);
  const { advisory } = item;
  if (range === undefined || !isAdvisory(advisory)) return undefined;
  return Object.freeze({
    range,
    ...(typeof advisory === "string" ? { advisory } : {}),
  });
};

const readDeprecated = (item: Fields): Deprecated | undefined => {
  if (
    !shaped(
      item,
      ["range", "requiredFrom", "advisory"],
      ["range", "requiredFrom"],
    )
  ) {
    return undefined;
  }
  const range = readRange(item["range"]);
  const { requiredFrom, advisory } = item;
  if (range === undefined || !isDate(requiredFrom) || !isAdvisory(advisory)) {
    return undefined;
  }
  return Object.freeze({
    range,
    requiredFrom,
    ...(typeof advisory === "string" ? { advisory } : {}),
  });
};

const readEntry = (value: unknown): GameSdkEntry | undefined => {
  if (
    !isRecord(value) ||
    !shaped(value, ["minimum", "blocked", "deprecated"])
  ) {
    return undefined;
  }
  const has = (key: string): boolean => Object.hasOwn(value, key);
  const minimum = has("minimum") ? readMinimum(value["minimum"]) : undefined;
  const blocked = has("blocked")
    ? readList(value["blocked"], readBlocked)
    : undefined;
  const deprecated = has("deprecated")
    ? readList(value["deprecated"], readDeprecated)
    : undefined;
  if (
    minimum === null ||
    (has("minimum") && minimum === undefined) ||
    (has("blocked") && blocked === undefined) ||
    (has("deprecated") && deprecated === undefined)
  ) {
    return undefined;
  }
  return Object.freeze({
    ...(minimum === undefined ? {} : { minimum }),
    ...(blocked === undefined ? {} : { blocked }),
    ...(deprecated === undefined ? {} : { deprecated }),
  });
};

/**
 * The field, typed and frozen, or `undefined` when it is malformed: a record of
 * SDK names (1 to 64 characters, as `controls.sdk.name`) to entries.
 */
export const readGameSdkConfig = (
  value: unknown,
): GameSdkPolicy | undefined => {
  if (!isRecord(value)) return undefined;
  const policy: Record<string, GameSdkEntry> = {};
  for (const [name, raw] of Object.entries(value)) {
    if (name.length === 0 || name.length > 64) return undefined;
    const entry = readEntry(raw);
    if (entry === undefined) return undefined;
    policy[name] = entry;
  }
  return Object.freeze(policy);
};
