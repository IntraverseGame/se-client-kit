// The version a Snapshot answer may carry (fake-play-wire.ts).

import { snapshotSchema } from "@intraverse/se-client-contracts";

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** The only keywords a `version` definition may have for an override. */
const VERSION_KEYWORDS: ReadonlySet<string> = new Set([
  "description",
  "type",
  "minimum",
]);

/**
 * Whether `version` is a value `schema` allows for a Snapshot's `version`: an
 * `integer` at or above its `minimum`. Fails closed: a `version` definition of
 * another shape, or with any keyword but `description`, `type`, and `minimum`
 * (one this check does not apply), allows no override.
 */
export const allowedVersionIn = (
  schema: Readonly<Record<string, unknown>>,
  version: number,
): boolean => {
  const properties = schema["properties"];
  const definition = isRecord(properties) ? properties["version"] : undefined;
  if (!isRecord(definition) || definition["type"] !== "integer") return false;
  if (Object.keys(definition).some(key => !VERSION_KEYWORDS.has(key))) {
    return false;
  }
  const minimum = definition["minimum"];
  return (
    typeof minimum === "number" &&
    Number.isSafeInteger(version) &&
    version >= minimum
  );
};

/** `allowedVersionIn` the vendored `se.snapshot/1` schema. */
export const allowedVersion = (version: number): boolean =>
  allowedVersionIn(snapshotSchema, version);
