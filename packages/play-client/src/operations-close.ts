// `closeSession` (W-103), on the request layer: the player's close of the
// session, answered as a typed result and never thrown.

import type { AuthorizedCallOptions } from "./operations.ts";
import { PLAY_ROUTES } from "./play-api.ts";
import { ProblemError } from "./problem-error.ts";
import type { Transport } from "./transport.ts";

export type CloseResult = "ended" | "unconfirmed" | "failed";

export type CloseCallOptions = AuthorizedCallOptions & {
  /** The close is sent as the page is left: `fetch`'s `keepalive`. */
  readonly keepalive?: boolean;
  /**
   * Whether the presented token is still before its `tokenExpiresAt`, read when
   * a `401` arrives: a token past it answers `SESSION_EXPIRED` although its
   * session may be live, so that answer confirms nothing.
   */
  readonly tokenLive: () => boolean;
  /**
   * Whether a refresh replaced the presented token while the close was in
   * flight, read when a `401` arrives: the refresh revoked it, so that answer
   * proves nothing and the result is `unconfirmed` (the caller resends with its
   * latest token).
   */
  readonly superseded?: () => boolean;
};

/**
 * Closes the session on the player's request (`closeSession`, W-103). It sends
 * no body and is never repeated here. It never throws, so no error carries the
 * token: `ended` for `200`, and for `401 SESSION_REVOKED` or `SESSION_EXPIRED`
 * while `tokenLive()` holds (the session is over either way); `unconfirmed` for
 * `401 UNAUTHENTICATED` (the caller may send once more with its latest token);
 * `failed` for anything else, a `401` on a token past its deadline included:
 * the close is not known to have run.
 */
export const closeSession = async (
  transport: Transport,
  options: CloseCallOptions,
): Promise<CloseResult> => {
  try {
    await transport.send({
      ...PLAY_ROUTES.closeSession,
      authorization: options.authorization,
      retry: "never",
      ...(options.keepalive === true ? { keepalive: true } : {}),
      ...(options.signal === undefined ? {} : { signal: options.signal }),
    });
    return "ended";
  } catch (error) {
    if (error instanceof ProblemError && error.problem.status === 401) {
      const { code } = error.problem;
      if (code === "UNAUTHENTICATED") return "unconfirmed";
      if (options.superseded?.() === true) return "unconfirmed";
      if (
        (code === "SESSION_REVOKED" || code === "SESSION_EXPIRED") &&
        options.tokenLive()
      ) {
        return "ended";
      }
    }
    return "failed";
  }
};
