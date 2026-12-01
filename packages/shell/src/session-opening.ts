// Why no session opened, or the session that did (W-1a, W-2, W-9, W-14).

import type { PlaySession } from "./session-types.ts";

/** Why no session opened, or the session that did. */
export type SessionOpening =
  /** The fragment held no launch code (W-1a): nothing was sent. */
  | { readonly kind: "no-launch-code" }
  /** The redeem was refused or got no answer; it is never repeated (W-2). */
  | { readonly kind: "redeem-failed" }
  /** Another tab holds the session's signer lock (W-14). */
  | { readonly kind: "other-tab" }
  /** The browser has no usable Web Locks API: nothing is signed (W-14). */
  | { readonly kind: "unsupported" }
  /**
   * The action key, drawn at the open (W-9), could not be drawn: the lock is
   * released, the token forgotten, and nothing is read or signed.
   */
  | { readonly kind: "key-generation" }
  | { readonly kind: "open"; readonly session: PlaySession };
