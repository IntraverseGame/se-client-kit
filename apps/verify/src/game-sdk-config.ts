// The configuration's optional `gameSdk` field (W-110, ADR-026), validated by
// the Wrapper's rule (apps/wrapper/src/game-sdk-config.ts) and never used here
// (V-3): `{ [sdkName]: { minimum?, blocked?, deprecated? } }`. The page cannot
// import the Wrapper, so the rule is spelled again; tools/config-parity.test.ts
// holds the two alike.

import { type Fields, isRecord } from "./config-fields.ts";

const SEMVER =
  /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(?:-((?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/u;
const MAJOR = /^(?:0|[1-9][0-9]{0,8})$/u;
const DATE = /^\d{4}-\d{2}-\d{2}$/u;
const ADVISORY =
  /^(?:GHSA(?:-[23456789cfghjmpqrvwx]{4}){3}|\/docs\/game-sdk\/[a-z0-9/-]{1,120})$/u;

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

const isDate = (value: unknown): boolean =>
  typeof value === "string" &&
  DATE.test(value) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().startsWith(value);

const isAdvisory = (value: unknown): boolean =>
  value === undefined || (typeof value === "string" && ADVISORY.test(value));

const isMinimum = (value: unknown): boolean =>
  isSemver(value) ||
  (isRecord(value) &&
    Object.entries(value).every(
      ([major, version]) =>
        MAJOR.test(major) &&
        isSemver(version) &&
        version.split(".")[0] === major,
    ));

const isRange = (value: unknown): boolean =>
  Array.isArray(value) &&
  value.length > 0 &&
  (value as unknown[]).every(
    bound =>
      isRecord(bound) &&
      shaped(bound, ["from", "below"], ["below"]) &&
      isSemver(bound["below"]) &&
      (bound["from"] === undefined || isSemver(bound["from"])),
  );

const isList = (value: unknown, item: (fields: Fields) => boolean): boolean =>
  Array.isArray(value) &&
  (value as unknown[]).every(each => isRecord(each) && item(each));

const isEntry = (value: unknown): boolean =>
  isRecord(value) &&
  shaped(value, ["minimum", "blocked", "deprecated"]) &&
  (!Object.hasOwn(value, "minimum") || isMinimum(value["minimum"])) &&
  (!Object.hasOwn(value, "blocked") ||
    isList(
      value["blocked"],
      item =>
        shaped(item, ["range", "advisory"], ["range"]) &&
        isRange(item["range"]) &&
        isAdvisory(item["advisory"]),
    )) &&
  (!Object.hasOwn(value, "deprecated") ||
    isList(
      value["deprecated"],
      item =>
        shaped(
          item,
          ["range", "requiredFrom", "advisory"],
          ["range", "requiredFrom"],
        ) &&
        isRange(item["range"]) &&
        isDate(item["requiredFrom"]) &&
        isAdvisory(item["advisory"]),
    ));

/** Whether the field meets the Wrapper's rule: SDK names 1 to 64 characters. */
export const isGameSdkConfig = (value: unknown): boolean =>
  isRecord(value) &&
  Object.entries(value).every(
    ([name, entry]) => name.length > 0 && name.length <= 64 && isEntry(entry),
  );
