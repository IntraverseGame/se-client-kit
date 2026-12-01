// The checks and small helpers of the request layer (internal).

import type {
  AbortControllerLike,
  UrlConstructorLike,
  UrlLike,
} from "./platform.ts";

const PATH = /^(?:\/[A-Za-z0-9._~\-:@!$&'()*+,;=%]+)+\/?$/u;
const LOOPBACK_HOSTS: ReadonlySet<string> = new Set([
  "localhost",
  "127.0.0.1",
  "[::1]",
]);
/**
 * A percent-encoded `/` or `\`: never decoded by the parser, read as one by
 * some servers.
 */
const ENCODED_SEPARATOR = /%(?:2f|5c)/iu;
/** The platform `URL`, which the kit's types do not declare. */
const parseUrl = (input: string, base?: string): UrlLike => {
  const { URL } = globalThis as unknown as { readonly URL: UrlConstructorLike };
  return new URL(input, base);
};

/** The origin a path is resolved against to see how the URL parser writes it. */
const PATH_PROBE = "https://probe.invalid";

const BASE_MESSAGE =
  "the Play API base is an https URL (http only on a loopback host), written as the URL parser writes it, with no credentials, query string, or fragment";

/**
 * Checks the Play API base and returns it without a trailing slash: `https:`,
 * or `http:` on a loopback host only (`localhost`, `127.0.0.1`, `[::1]`); no
 * credentials, query string, or fragment. The value must already be written the
 * way the URL parser serializes it (as the Wrapper's configuration reader
 * demands): a backslash, an encoded dot segment, odd casing, or an encoded host
 * is refused, never repaired. The path holds no encoded `/` or `\`.
 */
export const checkBaseUrl = (baseUrl: string): string => {
  let url: UrlLike;
  try {
    url = parseUrl(baseUrl);
  } catch {
    throw new TypeError(BASE_MESSAGE);
  }
  const secure =
    url.protocol === "https:" ||
    (url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname));
  const canonical = url.href === baseUrl || url.href === `${baseUrl}/`;
  // `search` and `hash` are empty for a lone trailing `?` or `#` too, which
  // `href` keeps, so the text itself must hold neither.
  const plain =
    url.username === "" && url.password === "" && !/[?#]/u.test(baseUrl);
  if (!secure || !canonical || !plain || ENCODED_SEPARATOR.test(url.pathname)) {
    throw new TypeError(BASE_MESSAGE);
  }
  return baseUrl.replace(/\/+$/u, "");
};

/**
 * A path is absolute below the base, with no query string or fragment, written
 * as the URL parser writes it: no `.` or `..` segment (encoded or not), no
 * backslash, and no encoded `/` or `\`.
 */
export const assertPath = (path: string): void => {
  if (
    !PATH.test(path) ||
    ENCODED_SEPARATOR.test(path) ||
    parseUrl(path, PATH_PROBE).pathname !== path
  ) {
    throw new TypeError(
      "a Play API path is absolute, with no query string or fragment",
    );
  }
};

/**
 * `?key=value&...` with every key and value percent-encoded, or `""` for no
 * parameter. Throws a `TypeError` for text that cannot be encoded (a lone
 * surrogate): nothing is sent.
 */
export const queryString = (
  query: Readonly<Record<string, string>> | undefined,
): string => {
  const entries = Object.entries(query ?? {});
  if (entries.length === 0) return "";
  try {
    return `?${entries
      .map(
        ([key, value]) =>
          `${encodeURIComponent(key)}=${encodeURIComponent(value)}`,
      )
      .join("&")}`;
  } catch {
    throw new TypeError("a query parameter is not well-formed text");
  }
};

/** A refresh names the old token's deadline (W-7). */
export const assertDeadline = (request: {
  readonly retry: string;
  readonly notAfterMs?: number;
}): void => {
  if (request.retry === "refresh" && !Number.isFinite(request.notAfterMs)) {
    throw new TypeError("a refresh must name the old token's deadline");
  }
};

type GlobalWithAbort = {
  readonly AbortController?: new () => AbortControllerLike;
};

/** The platform `AbortController`, when there is one. */
export const platformAbortController = (): AbortControllerLike | undefined => {
  const { AbortController } = globalThis as GlobalWithAbort;
  return AbortController === undefined ? undefined : new AbortController();
};

/** Parses a body; an empty body is `undefined`. */
export const parseJson = (
  text: string,
): { readonly ok: boolean; readonly value: unknown } => {
  if (text === "") {
    return { ok: true, value: undefined };
  }
  try {
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, value: undefined };
  }
};
