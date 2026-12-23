// The readers the verify API body is validated with (`verify-body.ts`): small
// functions that return the value, or `Bad` for a present value that is
// malformed, and the document's string patterns. Pure; no fetch.

export type Json = Readonly<Record<string, unknown>>;

export const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The document's string patterns, spelled as it spells them.
 * `tools/verify-api-patterns.test.ts` holds each to the vendored document.
 */
export const PATTERNS = {
  roundId:
    "^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$",
  hex32: "^0x[0-9a-f]{64}$",
  address: "^0x[0-9a-f]{40}$",
  signature: "^0x[0-9a-f]{130}$",
  hexBytes: "^0x([0-9a-f]{2})*$",
  amount: "^(0|[1-9][0-9]*)$",
  /** A book mode's cost in base bets: a whole number or a fraction (V-21). */
  cost: "^[1-9][0-9]*(/[1-9][0-9]*)?$",
  /** A whole number from 1, as text: a book table's `totalWeight` (V-21). */
  positive: "^[1-9][0-9]*$",
  /** A key delegation's `noticeId` (V-22). */
  noticeId: "^[a-z0-9-]{1,64}$",
  /** A key delegation's `domain.name` and `domain.version` (V-22). */
  delegationName: "^SuperEngine KeyDelegation$",
  delegationVersion: "^1$",
  /** A draw registry domain's `chainId`, as text (a book round, V-24). */
  registryChainId: "^[1-9][0-9]*$",
  /** A signed start's `stake` and `slot`, as text (V-24). */
  stake: "^(0|[1-9][0-9]{0,38})$",
  slot: "^(0|[1-9][0-9]{0,19})$",
};
export const PATTERN = {
  roundId: new RegExp(PATTERNS.roundId, "u"),
  hex32: new RegExp(PATTERNS.hex32, "u"),
  address: new RegExp(PATTERNS.address, "u"),
  signature: new RegExp(PATTERNS.signature, "u"),
  hexBytes: new RegExp(PATTERNS.hexBytes, "u"),
  amount: new RegExp(PATTERNS.amount, "u"),
  cost: new RegExp(PATTERNS.cost, "u"),
  positive: new RegExp(PATTERNS.positive, "u"),
  noticeId: new RegExp(PATTERNS.noticeId, "u"),
  delegationName: new RegExp(PATTERNS.delegationName, "u"),
  delegationVersion: new RegExp(PATTERNS.delegationVersion, "u"),
  registryChainId: new RegExp(PATTERNS.registryChainId, "u"),
  stake: new RegExp(PATTERNS.stake, "u"),
  slot: new RegExp(PATTERNS.slot, "u"),
};
export const AMOUNT_MAX_LENGTH = 78;
export const MAX_DECIMALS = 77;
/** The most rows `book.table` may list (the document's `maxItems`, V-21). */
export const BOOK_TABLE_MAX_ROWS = 250_000;
/** A key delegation's `notice`: 1 to 512 characters (code points, V-22). */
export const NOTICE_MAX_LENGTH = 512;

/**
 * The document's list of check names (`Check.name`, its `x-extensible-enum`):
 * the page reads it as closed, so a name outside it fails the body (V-10);
 * `key_delegation` is in it since the vendored document closed it,
 * `received_starts` (listed for a signed-start book round only) since the
 * verify document's re-vendor of .
 */
export const CHECK_NAMES: readonly string[] = [
  "secret_commitment",
  "randomness_target",
  "seed",
  "seed_commitment",
  "ready_hash",
  "transcript",
  "action_signatures",
  "configuration",
  "payout",
  "onchain_record",
  "proofs",
  "key_delegation",
  "received_starts",
  // A `player-seed` round's (`startRule`), answered in place of
  // `randomness_target` and `seed` (V-38).
  "player_seed_target",
  "round_seed",
  "commitment_signature",
  "commitment_record_hash",
  "start_signature",
  "player_seed",
  "receipt_signature",
  "receipt_consistency",
];

// A reader returns the value, or `Bad` for a present value that is malformed;
// an optional field that is absent reads as `undefined`.
export const Bad: unique symbol = Symbol("bad");
export type Read<T> = T | typeof Bad;

export const text = (v: unknown, pattern?: RegExp): Read<string> =>
  typeof v === "string" && (pattern === undefined || pattern.test(v)) ? v : Bad;
export const oneOf = (v: unknown, values: ReadonlySet<string>): Read<string> =>
  typeof v === "string" && values.has(v) ? v : Bad;
/** One of `values`, typed as it is listed. */
export const member =
  <T extends string>(values: readonly T[]) =>
  (v: unknown): Read<T> =>
    values.find(value => value === v) ?? Bad;
export const int = (
  v: unknown,
  min: number,
  max = Number.MAX_SAFE_INTEGER,
): Read<number> =>
  typeof v === "number" && Number.isSafeInteger(v) && v >= min && v <= max
    ? v
    : Bad;
export const bool = (v: unknown): Read<boolean> =>
  typeof v === "boolean" ? v : Bad;
const DATE_TIME =
  /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:(\.\d{1,3})\d*)?(Z|[+-]\d{2}:\d{2})$/u;

/** An RFC 3339 date and time, to the millisecond. */
export const dateTime = (v: unknown): Read<Date> => {
  if (typeof v !== "string") return Bad;
  const [, local = "", fraction = "", zone = ""] = DATE_TIME.exec(v) ?? [];
  const date = new Date(local + fraction + zone);
  const days = new Date(`${local}Z`);
  if (Number.isNaN(date.getTime()) || Number.isNaN(days.getTime())) return Bad;
  // A date that does not exist, such as 30 February, rolls into the next month.
  return days.toISOString().startsWith(local) ? date : Bad;
};
export const optional = <T>(
  v: unknown,
  read: (v: unknown) => Read<T>,
): Read<T | undefined> => (v === undefined ? undefined : read(v));
export const object = (v: unknown): Read<Json> => (isRecord(v) ? v : Bad);
export const list =
  <T>(read: (v: unknown) => Read<T>, max = 4096) =>
  (v: unknown): Read<readonly T[]> => {
    if (!Array.isArray(v) || v.length > max) return Bad;
    const out: T[] = [];
    for (const item of v as readonly unknown[]) {
      const value = read(item);
      if (value === Bad) return Bad;
      out.push(value);
    }
    return out;
  };

/**
 * Reads `fields` of `source` with their readers; `Bad` if any is, or if
 * `source` has a field no reader names: every object of the document is closed
 * (`additionalProperties: false`), and so is the page's reading of it (The
 * evidence, since the vendored document closed it).
 */
export const shape = <T extends Record<string, (v: unknown) => unknown>>(
  source: Json,
  readers: T,
): { [K in keyof T]: Exclude<ReturnType<T[K]>, typeof Bad> } | typeof Bad => {
  if (Object.keys(source).some(key => !Object.hasOwn(readers, key))) {
    return Bad;
  }
  const out: Record<string, unknown> = {};
  for (const [key, read] of Object.entries(readers)) {
    const value = read(Object.hasOwn(source, key) ? source[key] : undefined);
    if (value === Bad) return Bad;
    if (value !== undefined) out[key] = value;
  }
  return out as { [K in keyof T]: Exclude<ReturnType<T[K]>, typeof Bad> };
};

export const nested =
  <T>(read: (source: Json) => Read<T>): ((v: unknown) => Read<T>) =>
  v => {
    const source = object(v);
    return source === Bad ? Bad : read(source);
  };
