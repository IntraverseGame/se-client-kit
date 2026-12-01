// The free-bet grants read (`listGrants`, W-74), apart from the other
// operations: one page, named by the document's optional query parameters.

import {
  type AuthorizedCallOptions,
  type PlayResult,
  snapshotCall,
} from "./operations.ts";
import type { Transport } from "./transport.ts";

export type ListGrantsOptions = AuthorizedCallOptions & {
  /** How many grants a page holds: an integer, 1 to 100. Default 50. */
  readonly pageSize?: number;
  /** The previous page's `nextPageToken`: opaque, 1 to 512 characters. */
  readonly pageToken?: string;
};

/**
 * Reads one page of the free-bet grants the session's player can use
 * (`listGrants`, W-74), soonest `expiresAt` first: the first page, or the one
 * `options.pageToken` (the previous page's `nextPageToken`) names, of
 * `options.pageSize` grants. Neither is checked here: the server answers
 * `INVALID_ARGUMENT` for a value it refuses. The list is advice, not a
 * reservation: a `startRound` with one of its grants may still be refused. A
 * read is repeated on a lost response or a retryable problem. Answers the body
 * as `unknown`: the `shell` validates it and follows `nextPageToken`.
 */
export const listGrants = (
  transport: Transport,
  options: ListGrantsOptions,
): Promise<PlayResult<unknown>> =>
  snapshotCall(transport, "listGrants", options, "idempotent", undefined, {
    ...(options.pageSize === undefined
      ? {}
      : { pageSize: String(options.pageSize) }),
    ...(options.pageToken === undefined
      ? {}
      : { pageToken: options.pageToken }),
  });
