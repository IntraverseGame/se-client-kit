// The Wrapper UI's read-only use cases: the session's Snapshot, read from the
// Play API and validated (W-28), or the typed Play API error, validated, that
// answered instead (W-42); and the player's usable free-bet grants (W-74), read
// and validated the same way, page after page within a bound, none for any
// failure of the first page. The UI renders only what passed validation: a
// response that did not is `rejected` and is not forwarded, and no response
// at all is `network` (W-43). Nothing here holds or returns a key, a token, or
// a signing capability; the play token reaches the call only through the
// injected `Authorization`, which the reader never calls itself.

import {
  type Authorization,
  getSnapshot,
  listGrants,
  NetworkError,
  ProblemError,
  ProtocolError,
  type Transport,
} from "@intraverse/se-client-play-client";
import type {
  ValidPlayProblem,
  ValidPlayProblemV2,
  ValidSnapshot,
} from "@intraverse/se-client-snapshot";

import { boundedAnyProblem, boundedAnySnapshot } from "./bounded-validation.ts";
import { ShellError } from "./errors.ts";
import {
  type FreeBetGrant,
  type GrantPage,
  validateGrantPage,
} from "./grant-list.ts";
import { redacting } from "./redaction.ts";
import type { AnySnapshot } from "./session-snapshot.ts";

export type {
  FreeBetGrant,
  ValidPlayProblem,
  ValidPlayProblemV2,
  ValidSnapshot,
};

/** The grants of a page: the document's maximum, to read fewer pages. */
export const GRANT_PAGE_SIZE = 100;
/**
 * The most pages one grants read follows, so at most 1000 grants: the list is
 * advice, not a reservation (W-74), and must not cost a long chain of
 * requests.
 */
export const MAX_GRANT_PAGES = 10;

/** The outcome of one Snapshot read, as the UI receives it. */
export type SnapshotRead =
  /** A Snapshot that passed validation (W-28). */
  | { readonly kind: "snapshot"; readonly snapshot: AnySnapshot }
  /** A typed error that passed validation (W-42). */
  | {
      readonly kind: "problem";
      readonly problem: ValidPlayProblem | ValidPlayProblemV2;
    }
  /** A response that failed validation, or no usable one: not rendered. */
  | { readonly kind: "rejected" }
  /** No response: offline, DNS, TLS, reset, or the timeout (W-43). */
  | { readonly kind: "network" };

export type SnapshotReaderOptions = {
  readonly transport: Transport;
  /** The play token's `Authorization` value, read once per attempt. */
  readonly authorization: Authorization;
  /**
   * Asked before each page of the grants read: when it answers `true` the read
   * ends at once, sending no further request, and answers `[]` (the session
   * ended or changed, which the token alone does not show).
   */
  readonly stop?: () => boolean;
};

export type SnapshotReader = {
  /** Reads the session's Snapshot (`getSnapshot`) and classifies the outcome. */
  readonly read: () => Promise<SnapshotRead>;
  /** The latest Snapshot a read validated, if any. */
  readonly latest: () => AnySnapshot | undefined;
  /**
   * The usable free-bet grants (`listGrants`), validated: every page, in turn,
   * by `nextPageToken`, up to `MAX_GRANT_PAGES` pages, a grant id seen again
   * kept once at its first place; `options.stop` is asked before each page and
   * a `true` ends the read with `[]`; a token that repeats the one just sent,
   * or a page that adds no new grant, ends the read. `[]` when the first page
   * fails with a Play API failure (no response, a typed error, a body that is
   * not a valid grant list); a later page that fails so, or whose request finds
   * the session ended, ends the read and answers the pages already read. It
   * rejects for anything else: a `ShellError` on the first page, or any error
   * that is not the Play API's (`PlaySession.grants()` turns an ended session
   * into `[]`; the Wrapper treats a rejection as no grants).
   */
  readonly grants: () => Promise<readonly FreeBetGrant[]>;
};

const REJECTED: SnapshotRead = Object.freeze({ kind: "rejected" });
const NETWORK: SnapshotRead = Object.freeze({ kind: "network" });

/** A response body that should be a Snapshot, validated and within bounds. */
export const snapshotReadOf = (body: unknown): SnapshotRead => {
  const snapshot = boundedAnySnapshot(body);
  return snapshot === undefined
    ? REJECTED
    : Object.freeze({ kind: "snapshot", snapshot });
};

/**
 * A failed Play API call, classified: a problem body that validates is the
 * typed error; a lost response is `network`; anything else is `rejected`.
 * Throws what is not a Play API client error.
 */
export const snapshotReadOfError = (error: unknown): SnapshotRead => {
  if (error instanceof NetworkError) return NETWORK;
  if (error instanceof ProblemError) {
    const problem = boundedAnyProblem(error.body);
    return problem === undefined
      ? REJECTED
      : Object.freeze({ kind: "problem", problem });
  }
  if (error instanceof ProtocolError) return REJECTED;
  throw error;
};

/** The UI's Snapshot reader. */
export const createSnapshotReader = (
  options: SnapshotReaderOptions,
): SnapshotReader => {
  let latest: AnySnapshot | undefined;
  const read = async (): Promise<SnapshotRead> => {
    let outcome: SnapshotRead;
    try {
      const result = await getSnapshot(options.transport, {
        authorization: options.authorization,
      });
      outcome = snapshotReadOf(result.body);
    } catch (error) {
      outcome = snapshotReadOfError(error);
    }
    if (outcome.kind === "snapshot") latest = outcome.snapshot;
    return outcome;
  };
  const grants = async (): Promise<readonly FreeBetGrant[]> => {
    const found = new Map<string, FreeBetGrant>();
    let pageToken: string | undefined;
    for (let page = 1; page <= MAX_GRANT_PAGES; page += 1) {
      if (options.stop?.() === true) return [];
      let got: GrantPage | undefined;
      try {
        // oxlint-disable-next-line no-await-in-loop -- a page's token comes from the page before it
        const result = await listGrants(options.transport, {
          authorization: options.authorization,
          pageSize: GRANT_PAGE_SIZE,
          ...(pageToken === undefined ? {} : { pageToken }),
        });
        got = validateGrantPage(result.body);
      } catch (error) {
        // A failed read ends the read; anything else is not the Play API's. A
        // session that ended between two pages makes the token unreadable.
        if (
          !(
            error instanceof NetworkError ||
            error instanceof ProblemError ||
            error instanceof ProtocolError ||
            (page > 1 && error instanceof ShellError)
          )
        ) {
          throw error;
        }
      }
      if (got === undefined) break;
      const before = found.size;
      for (const grant of got.grants) {
        if (!found.has(grant.grantId)) found.set(grant.grantId, grant);
      }
      const next = got.nextPageToken;
      // A token that repeats the one just sent, or a page that adds no grant,
      // is a loop, not another page: the read ends with what it has.
      if (next === undefined || next === pageToken || found.size === before) {
        break;
      }
      pageToken = next;
    }
    return Object.freeze([...found.values()]);
  };
  return redacting({
    read,
    latest: (): AnySnapshot | undefined => latest,
    grants,
  });
};
