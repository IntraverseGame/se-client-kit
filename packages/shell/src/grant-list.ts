// The free-bet grants (W-74): the Play API's `GrantList`, validated strictly
// before anything reads it. play-client returns the body as `unknown`, so this
// is the one place that types it. The document's fields exactly: a missing,
// extra, or ill-typed one refuses the whole answer, never a part of it. Money
// stays a string: the stake's `value` is base units checked as a `bigint`
// would read them, and its display-only `normalized` is checked and dropped,
// never kept as a number (W-34).

import { parseDeadline } from "@intraverse/se-client-play-client";
import { parseBaseUnits } from "@intraverse/se-client-snapshot";

/** A free-bet grant the player can use (`PlayGrant`, `normalized` dropped). */
export type FreeBetGrant = {
  /** A UUIDv7 in lowercase: what a free-bet `start` sends as `grantId`. */
  readonly grantId: string;
  /** The fixed bet of every round the grant funds: copy it into the start. */
  readonly stake: {
    readonly value: string;
    readonly decimals: number;
    readonly unit: string;
    /** What the player sees. */
    readonly formatted: string;
  };
  readonly usesRemaining: number;
  readonly usesTotal: number;
  /** An RFC 3339 time with a zone. */
  readonly expiresAt: string;
};

type Fields = Readonly<Record<string, unknown>>;

const GRANT_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const UNIT = /^[A-Z0-9]{2,10}(?:-[A-Z0-9]{2,10})?$/u;
const MAX_DECIMALS = 77;
const MAX_FORMATTED = 64;
// The document's `maxLength`, in characters (code points), as JSON Schema counts.
const MAX_PAGE_TOKEN = 512;
// In `u` mode this matches a lone surrogate only: a pair is one code point.
const LONE_SURROGATE = /[\uD800-\uDFFF]/u;

const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Whether `value` has exactly the keys in `required`, plus any of `optional`. */
const hasKeys = (
  value: Fields,
  required: readonly string[],
  optional: readonly string[] = [],
): boolean =>
  required.every(key => Object.hasOwn(value, key)) &&
  Object.keys(value).every(
    key => required.includes(key) || optional.includes(key),
  );

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 1;

const stakeOf = (value: unknown): FreeBetGrant["stake"] | undefined => {
  if (
    !isFields(value) ||
    !hasKeys(value, ["value", "decimals", "unit", "normalized", "formatted"])
  ) {
    return undefined;
  }
  const { value: units, decimals, unit, normalized, formatted } = value;
  if (
    typeof units !== "string" ||
    parseBaseUnits(units) === undefined ||
    typeof decimals !== "number" ||
    !Number.isInteger(decimals) ||
    decimals < 0 ||
    decimals > MAX_DECIMALS ||
    typeof unit !== "string" ||
    !UNIT.test(unit) ||
    typeof normalized !== "number" ||
    !Number.isFinite(normalized) ||
    typeof formatted !== "string" ||
    formatted.length === 0 ||
    formatted.length > MAX_FORMATTED
  ) {
    return undefined;
  }
  return { value: units, decimals, unit, formatted };
};

const grantOf = (value: unknown): FreeBetGrant | undefined => {
  if (
    !isFields(value) ||
    !hasKeys(value, [
      "grantId",
      "stake",
      "usesRemaining",
      "usesTotal",
      "expiresAt",
    ])
  ) {
    return undefined;
  }
  const { grantId, usesRemaining, usesTotal, expiresAt } = value;
  const stake = stakeOf(value["stake"]);
  if (
    typeof grantId !== "string" ||
    !GRANT_ID.test(grantId) ||
    stake === undefined ||
    !isCount(usesRemaining) ||
    !isCount(usesTotal) ||
    typeof expiresAt !== "string" ||
    parseDeadline(expiresAt) === undefined
  ) {
    return undefined;
  }
  return Object.freeze({
    grantId,
    stake: Object.freeze(stake),
    usesRemaining,
    usesTotal,
    expiresAt,
  });
};

/** One validated page of a `listGrants` answer. */
export type GrantPage = {
  readonly grants: readonly FreeBetGrant[];
  /** The opaque token of the next page, absent on the last page. */
  readonly nextPageToken?: string;
};

/**
 * One page of a `listGrants` body: its grants in the server's order and its
 * `nextPageToken`, if any (non-empty, at most 512 characters, well-formed text,
 * and kept unread for the next request), or `undefined` when the body is not a
 * valid `GrantList` (the whole answer is refused).
 */
export const validateGrantPage = (body: unknown): GrantPage | undefined => {
  if (
    !isFields(body) ||
    !hasKeys(body, ["grants"], ["nextPageToken"]) ||
    !Array.isArray(body["grants"])
  ) {
    return undefined;
  }
  const token = body["nextPageToken"];
  if (
    Object.hasOwn(body, "nextPageToken") &&
    (typeof token !== "string" ||
      token.length === 0 ||
      [...token].length > MAX_PAGE_TOKEN ||
      LONE_SURROGATE.test(token))
  ) {
    return undefined;
  }
  const grants: FreeBetGrant[] = [];
  for (const entry of body["grants"] as readonly unknown[]) {
    const grant = grantOf(entry);
    if (grant === undefined) return undefined;
    grants.push(grant);
  }
  return Object.freeze({
    grants: Object.freeze(grants),
    ...(typeof token === "string" ? { nextPageToken: token } : {}),
  });
};
