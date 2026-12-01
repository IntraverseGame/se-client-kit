// The paging of the fake Play API's `listGrants` (W-74), as the Play API
// document gives it: `pageSize` is an integer from 1 to 100 (default 50),
// `pageToken` is the previous page's `nextPageToken`, an opaque text, and a
// value the document does not allow is `INVALID_ARGUMENT`. The fake's token
// holds characters a URL must encode (`+`, `/`, `&`, `=`), so a client that
// does not encode it, or that edits it, cannot read the next page.

import type { PlayGrant } from "./fake-play-wire.ts";
import type { PlaySuccessBody } from "./play-api-document.ts";

const DEFAULT_PAGE_SIZE = 50;
const MAX_PAGE_SIZE = 100;
const TOKEN = /^pg\+(\d+)\/&n=(\d+)$/u;

const tokenAt = (offset: number): string => `pg+${offset}/&n=${offset}`;

/** The offset a token names, or `undefined` for a token the fake never gave. */
const offsetOf = (token: string): number | undefined => {
  const match = TOKEN.exec(token);
  return match?.[1] !== undefined && match[1] === match[2]
    ? Number(match[1])
    : undefined;
};

/**
 * The page of `grants` the query names, or `undefined` when the document does
 * not allow a parameter's value, or a token is not one the fake gave, an offset
 * outside the list included (the answer is then 400).
 */
export const grantPage = (
  grants: readonly PlayGrant[],
  query: URLSearchParams,
): PlaySuccessBody<"listGrants"> | undefined => {
  const sizeText = query.get("pageSize");
  const size =
    sizeText === null
      ? DEFAULT_PAGE_SIZE
      : /^\d+$/u.test(sizeText)
        ? Number(sizeText)
        : 0;
  if (size < 1 || size > MAX_PAGE_SIZE) return undefined;
  const tokenText = query.get("pageToken");
  const start = tokenText === null ? 0 : offsetOf(tokenText);
  // A token the fake gave names an offset inside the list, past its start.
  if (
    start === undefined ||
    (tokenText !== null && (start < 1 || start >= grants.length))
  ) {
    return undefined;
  }
  const end = start + size;
  return {
    grants: grants.slice(start, end),
    ...(end < grants.length ? { nextPageToken: tokenAt(end) } : {}),
  };
};
