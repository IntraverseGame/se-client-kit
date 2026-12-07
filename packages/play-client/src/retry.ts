import { NetworkError } from "./network-error.ts";
import { ProblemError } from "./problem-error.ts";
import { endsSession } from "./problem.ts";
import type { PlayClientError } from "./protocol-error.ts";

/**
 * How a call may be repeated, by what the call is:
 *
 * - `never`: the redeem of a launch code, and a round's cancel. The code is
 *   single use, so a lost or failed redeem is never repeated (W-1, W-2); a
 *   cancel is not answered from a log, so the caller reads the Snapshot before
 *   it sends one again (W-25).
 * - `refresh`: a token refresh. A retryable problem or a lost response is
 *   repeated with the same old token while it is valid (W-6, W-7).
 * - `idempotent`: a mutating call with its intent's idempotency key, a book
 *   round's signed start (an identical resend answers the round as it stands),
 *   or a read. A retryable problem or a lost response is repeated with the same
 *   bytes and key (W-16, W-42, W-43, W-80).
 * - `start`: the start of a round. A lost response is repeated with the same
 *   bytes and key as for `idempotent`, but a problem only when its code is
 *   `UNAVAILABLE` (an allow-list, so a code added later is not repeated). Any
 *   other problem, a start voided or refused before any money moved
 *   (`FUNDING_UNCONFIRMED`, `ENTROPY_UNAVAILABLE`, `PREPARATION_TIMEOUT`,
 *   `ROUND_VOIDED`) included, whatever its `retryable`, is answered once: the
 *   Play API document says to retry such a start with a new key, which is the
 *   player's next start (W-16, W-36, W-42).
 * - `resend`: the sessionless signed start of a player-seeded round (W-82). A
 *   lost response, a timeout, and any `429` or `503` are repeated with the same
 *   bytes with no attempt limit: the caller owns the stop (its signal, or
 *   `notAfterMs`), and the wait is the longer of the backoff and the response's
 *   `Retry-After`. Any other problem is answered once.
 *
 * A problem that is not `retryable` is never repeated. A bet refused before
 * anything moved (`PREVIOUS_ROUND_SETTLING`, `RECORDS_BEHIND`) is answered once
 * by `start`: the player's next bet is a new intent.
 */
export type RetryClass =
  | "never"
  | "refresh"
  | "idempotent"
  | "start"
  | "resend";

/** The least wait between two `resend` attempts, whatever the configuration. */
export const RESEND_MIN_DELAY_MS = 250;

/** The most a `Retry-After` can make a call wait. */
export const MAX_RETRY_AFTER_MS = 60_000;

/** The problem codes a `start` call repeats with the same key. */
const START_REPEATED_CODES: ReadonlySet<string> = new Set(["UNAVAILABLE"]);

/** Bounded backoff (Wrapper configuration). */
export type RetryConfig = {
  /** Attempts in all, the first included. */
  readonly maxAttempts: number;
  /** The wait before the second attempt; it doubles up to `maxDelayMs`. */
  readonly initialDelayMs: number;
  readonly maxDelayMs: number;
};

/**
 * Provisional defaults: the Wrapper spec asks only for "a bounded number of
 * times with backoff" (W-42); these follow the polling rates of W-35 until a
 * spec fixes them.
 */
export const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxAttempts: 3,
  initialDelayMs: 500,
  maxDelayMs: 2_000,
};

const isDelay = (ms: number): boolean => Number.isFinite(ms) && ms >= 0;

/**
 * Refuses a configuration that is not bounded: `maxAttempts` must be a safe
 * integer of at least 1, and both delays finite, non-negative, with
 * `initialDelayMs <= maxDelayMs`.
 */
export const assertRetryConfig = (config: RetryConfig): void => {
  if (!(Number.isSafeInteger(config.maxAttempts) && config.maxAttempts >= 1)) {
    throw new RangeError("maxAttempts must be a safe integer of at least 1");
  }
  if (
    !isDelay(config.initialDelayMs) ||
    !isDelay(config.maxDelayMs) ||
    config.initialDelayMs > config.maxDelayMs
  ) {
    throw new RangeError(
      "retry delays must be finite, non-negative, and initialDelayMs <= maxDelayMs",
    );
  }
};

/** The wait before attempt `attempt + 1`, after `attempt` failed (1-based). */
export const backoffDelayMs = (config: RetryConfig, attempt: number): number =>
  Math.min(
    config.maxDelayMs,
    config.initialDelayMs * 2 ** Math.max(0, attempt - 1),
  );

/** Whether an error of a call of class `retryClass` may be repeated. */
export const isRepeatable = (
  retryClass: RetryClass,
  error: PlayClientError,
): boolean => {
  if (retryClass === "never") {
    return false;
  }
  if (error instanceof NetworkError) {
    return error.reason !== "aborted";
  }
  if (retryClass === "resend") {
    // Any 429 or 503, a problem body or not: an edge may answer without one.
    const status =
      error instanceof ProblemError ? error.problem.status : error.status;
    return status === 429 || status === 503;
  }
  return (
    error instanceof ProblemError &&
    error.problem.retryable &&
    !endsSession(error.problem) &&
    (retryClass !== "start" || START_REPEATED_CODES.has(error.problem.code))
  );
};
