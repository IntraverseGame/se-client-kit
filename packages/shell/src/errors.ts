/**
 * Why the shell refused to act. Callers branch on `code`, never on the message
 * text.
 */
export type ShellErrorCode =
  /**
   * This page does not hold the session's signer lock (another tab holds it,
   * the browser has no Web Locks API, or the lock was lost), so it signs
   * nothing (W-14).
   */
  | "lock-not-held"
  /** The session ended: its key is destroyed and nothing more is signed (W-11). */
  | "session-ended"
  /** A value given to the shell is not of the shape it requires. */
  | "invalid-input"
  /** The random source did not yield a valid action key (W-9). */
  | "key-generation"
  /** The shell already holds transcript state for this round (W-15). */
  | "round-exists"
  /**
   * A different action was asked at a sequence that already has a signature,
   * including a cancel against the first move and the reverse (W-15, W-17).
   */
  | "equivocation"
  /**
   * The round does not take new signatures: it was answered `STALE_ACTION`
   * (W-19), is out of sync, or is closed.
   */
  | "round-stopped"
  /**
   * A response that should be the round's Snapshot did not validate, or is not
   * a round's Snapshot (W-28): the Snapshot-rejected state (W-44).
   */
  | "snapshot-rejected"
  /**
   * A use case failed with no answer to show (a run of autoplay's start that
   * rejected, RFC-005): the generic error.
   */
  | "use-case-failed"
  /**
   * A delegated start was refused with a 422 `KEY_DELEGATION_*` code and the
   * player has not yet signed again (a "Sign again" attempt still open counts
   * as not yet) or chosen to continue without the wallet (W-71): nothing is
   * sent.
   */
  | "delegation-refused"
  /**
   * The evidence store is full, or storage refused the seed's write (W-85): the
   * bet is refused and nothing is sent.
   */
  | "evidence-full"
  /**
   * The engine answered the bet under the `block` rule set while
   * `refuseOldRuleStarts` is on (W-97): nothing is signed for the round.
   */
  | "old-rule-refused"
  /**
   * A round of this page is in the failed-round state (W-88): no further bet is
   * taken until the page is reloaded or relaunched.
   */
  | "round-failed";

// One fixed message per code. A message never carries an input value, so no
// key, token, launch code, or signed bytes can reach an error (W-4, W-41).
const MESSAGES: Readonly<Record<ShellErrorCode, string>> = {
  "lock-not-held": "this page does not hold the session's signer lock",
  "session-ended": "the session has ended",
  "invalid-input": "a value does not have the required shape",
  "key-generation": "the random source did not yield a valid action key",
  "round-exists": "this round is already open",
  equivocation: "a different action is already signed at this sequence",
  "round-stopped": "this round takes no new signatures",
  "snapshot-rejected": "the response is not a valid Snapshot of the round",
  "use-case-failed": "the request failed with no answer to show",
  "delegation-refused": "the wallet link was refused; sign again or continue",
  "evidence-full": "the evidence store is full",
  "old-rule-refused": "a round under the old rules was refused",
  "round-failed": "a round of this page failed its check",
};

/** The error the shell throws. Its message is fixed per `code`. */
export class ShellError extends Error {
  public readonly code: ShellErrorCode;

  public constructor(code: ShellErrorCode) {
    super(MESSAGES[code]);
    this.name = "ShellError";
    this.code = code;
  }
}
