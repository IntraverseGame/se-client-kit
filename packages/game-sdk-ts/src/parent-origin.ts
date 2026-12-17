// The parent origin (RFC-013 decisions 49, 88; ADR-024): the SDK requires the
// frame URL's `parentOrigin` parameter (W-37), exactly once, as a serialized
// origin; where the browser reports `location.ancestorOrigins`, its first
// entry must equal it, except that exactly "null" (a masked report) counts as
// no report. Anything else leaves the SDK talking to nobody.

/** The query parameter that names the embedding Wrapper's origin. */
export const PARENT_ORIGIN_PARAMETER = "parentOrigin";

// `https://host[:port]`, or `http:` on a loopback host; lowercase, no path,
// no credentials, no default port; never `*` or `null` (W-37's grammar).
const ORIGIN = /^(https|http):\/\/([^:/]+|\[::1\])(?::([0-9]+))?$/u;
const LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/u;
const LOOPBACK: ReadonlySet<string> = new Set([
  "localhost",
  "127.0.0.1",
  "[::1]",
]);
const DEFAULT_PORT: Readonly<Record<string, string>> = {
  https: "443",
  http: "80",
};
const MASKED = "null";

/** Whether `value` is a serialized origin as `event.origin` gives it. */
export const isSerializedOrigin = (value: string): boolean => {
  const match = ORIGIN.exec(value);
  if (match === null) return false;
  const [, scheme = "", host = "", port] = match;
  if (
    port !== undefined &&
    (!/^[1-9][0-9]{0,4}$/u.test(port) ||
      Number(port) > 65_535 ||
      port === DEFAULT_PORT[scheme])
  ) {
    return false;
  }
  if (scheme === "http") return LOOPBACK.has(host);
  return host.split(".").every(label => LABEL.test(label));
};

const decode = (part: string): string =>
  decodeURIComponent(part.replaceAll("+", " "));

/** Every value of `name` in a query string, decoded; `undefined` if one fails. */
const parameterValues = (
  search: string,
  name: string,
): string[] | undefined => {
  const values: string[] = [];
  for (const pair of search.replace(/^\?/u, "").split("&")) {
    const [key = "", ...rest] = pair.split("=");
    try {
      if (decode(key) === name) values.push(decode(rest.join("=")));
    } catch {
      return undefined;
    }
  }
  return values;
};

/**
 * The Wrapper's origin from the frame's query string and the browser's report,
 * or `undefined`: the SDK then talks to nobody.
 *
 * @param search - `location.search`.
 * @param ancestorOrigins - `location.ancestorOrigins`, where the browser has
 *   it.
 */
export const parentOriginOf = (
  search: string,
  ancestorOrigins?: readonly string[],
): string | undefined => {
  const named = parameterValues(search, PARENT_ORIGIN_PARAMETER);
  if (named?.length !== 1) return undefined;
  const [parameter = ""] = named;
  if (!isSerializedOrigin(parameter)) return undefined;
  const reported = ancestorOrigins?.[0];
  if (reported === undefined || reported === MASKED) return parameter;
  return reported === parameter ? parameter : undefined;
};
