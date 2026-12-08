// The field readers of the environment configuration document (V-3), each read
// from untrusted parsed JSON. The rules are the Wrapper's own (the same
// document, the same schema); the page cannot import the Wrapper or `shell`, so
// they are spelled here, and `environment-config.test.ts` pins them.

export type Fields = Readonly<Record<string, unknown>>;

const ADDRESS = /^0x[0-9a-fA-F]{40}$/u;
const ZERO_ADDRESS = /^0x0{40}$/u;
const LOOPBACK_HOSTS: ReadonlySet<string> = new Set([
  "localhost",
  "127.0.0.1",
  "[::1]",
]);

export const isRecord = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const own = (record: Fields, key: string): unknown =>
  Object.hasOwn(record, key) ? record[key] : undefined;

/** A non-zero address, lowercased. */
export const readAddress = (value: unknown): `0x${string}` | undefined =>
  typeof value === "string" && ADDRESS.test(value) && !ZERO_ADDRESS.test(value)
    ? (value.toLowerCase() as `0x${string}`)
    : undefined;

/** Whether `record` holds exactly `fields`, and no other. */
export const hasExactly = (
  record: Fields,
  fields: readonly string[],
): boolean =>
  Object.keys(record).length === fields.length &&
  fields.every(field => Object.hasOwn(record, field));

export const isCount = (value: unknown, minimum: number): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= minimum;

/**
 * An absolute `https:` URL, or, when `local` (the document's `environment` is
 * `local`), `http:` on a loopback host, with no credentials, query, or
 * fragment, written as the URL parser serializes it. `preview` and `production`
 * accept `https:` only, as the Wrapper's reader does.
 */
export const readUrl = (value: unknown, local: boolean): URL | undefined => {
  if (typeof value !== "string") return undefined;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return undefined;
  }
  const secure =
    url.protocol === "https:" ||
    (local && url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname));
  const canonical = url.href === value || url.href === `${value}/`;
  // `search` and `hash` are empty for a lone trailing `?` or `#` too, which
  // `href` keeps, so the text itself must hold neither.
  const plain =
    url.username === "" && url.password === "" && !/[?#]/u.test(value);
  return secure && canonical && plain ? url : undefined;
};

/** The contract record's endpoint and the chain it serves (V-40). */
export type RecordEndpoint = {
  readonly url: string;
  readonly chainId: number;
};

/**
 * `recordEndpoint`: exactly a `url` (`readUrl`'s rule) and a `chainId`, an
 * integer from 1 to 2^53 - 1.
 */
export const readRecordEndpoint = (
  value: unknown,
  local: boolean,
): RecordEndpoint | undefined => {
  if (!isRecord(value) || !hasExactly(value, ["url", "chainId"])) {
    return undefined;
  }
  const url = own(value, "url");
  const chainId = own(value, "chainId");
  return readUrl(url, local) === undefined || !isCount(chainId, 1)
    ? undefined
    : Object.freeze({ url: url as string, chainId });
};

/** An API base: exactly as the parser writes it, its path ending `suffix`. */
export const readApiBase = (
  value: unknown,
  suffix: string,
  local: boolean,
): string | undefined => {
  const url = readUrl(value, local);
  return url !== undefined &&
    typeof value === "string" &&
    url.href === value &&
    url.pathname.endsWith(suffix)
    ? value
    : undefined;
};

/**
 * The verify API base (V-3a, D-10): `readApiBase`'s rule, on `ownOrigin` only
 * (the verify API sends no CORS headers, so it is read same-origin).
 */
export const readOwnApiBase = (
  value: unknown,
  suffix: string,
  ownOrigin: string,
  local: boolean,
): string | undefined => {
  const base = readApiBase(value, suffix, local);
  return base !== undefined && new URL(base).origin === ownOrigin
    ? base
    : undefined;
};

const readOrigin = (value: unknown, local: boolean): string | undefined => {
  const url = readUrl(value, local);
  return url !== undefined && url.origin === value
    ? (value as string)
    : undefined;
};

/** A list of distinct origins, at least `minimum` long. */
export const readOrigins = (
  value: unknown,
  minimum: number,
  local: boolean,
): readonly string[] | undefined => {
  if (!Array.isArray(value) || value.length < minimum) return undefined;
  const origins = (value as readonly unknown[]).map(o => readOrigin(o, local));
  if (origins.some(origin => origin === undefined)) return undefined;
  const list = origins as string[];
  return new Set(list).size === list.length ? Object.freeze(list) : undefined;
};

/** The disjoint-origins rule: no origin is both an embedder and a game. */
export const overlaps = (
  ownOrigin: string,
  gameOrigins: readonly string[] | undefined,
  operatorOrigins: readonly string[] | undefined,
): { readonly code: "overlapping-origins"; readonly field: string }[] => [
  ...(operatorOrigins?.some(
    origin => origin === ownOrigin || gameOrigins?.includes(origin) === true,
  ) === true
    ? [{ code: "overlapping-origins" as const, field: "operatorOrigins" }]
    : []),
  ...(gameOrigins?.includes(ownOrigin) === true
    ? [{ code: "overlapping-origins" as const, field: "gameOrigins" }]
    : []),
];
