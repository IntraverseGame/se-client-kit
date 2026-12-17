// The fake Play API's public types: its options, its handle, and what it
// records.

import type { BrowserContext } from "@playwright/test";

import type { Answer } from "./fake-play-wire.ts";
import type { PlayOperationId } from "./play-api-document.ts";
import type { SecretSource } from "./secret-needles.ts";

/** A request as the fake decoded it. The token itself is not kept. */
export type Served = {
  readonly operationId: PlayOperationId | undefined;
  readonly method: string;
  readonly url: string;
  /** The query string's parameters, by name (none: `{}`). */
  readonly query: Readonly<Record<string, string>>;
  readonly authorized: boolean;
  /** Whether the call carried an `Authorization` header at all. */
  readonly hasAuthorization: boolean;
  /** Whether the call carried a `Cookie` header (the client sends none). */
  readonly hasCookie: boolean;
  /**
   * Which of the fake's play tokens the call presented, by issue order (0 is
   * the redeem's), or `undefined` when it presented none of them.
   */
  readonly tokenIndex: number | undefined;
  /** The decoded JSON body, or `undefined` when none was sent. */
  readonly body: unknown;
};

/** A secret the fake handed out or expects, for the secret scan. */
export type FakeSecret = {
  readonly label: string;
  readonly value: string;
};

/** A redeem's `sessionId` and `sessionExpiresAt`, as the document gives them. */
export type RedeemSession = {
  readonly sessionId: string;
  readonly sessionExpiresAt: string;
  /** The answer's `mode`, sent only as "demo" (ADR-076); the player drops it. */
  readonly mode?: "demo";
};

/**
 * The redeem answer's optional `previousRound` (W-40a, #247), as the backend's
 * accepted design gives it. It is NOT in the vendored Play API document yet, so
 * it is the one member the fake writes from outside the contract, and only when
 * a test asks (`redeemNaming`); it goes when the document is re-vendored with
 * the member and this type is the generated one.
 */
export type PreviousRoundAnswer = {
  readonly roundId: string;
  readonly status:
    | "starting"
    | "active"
    | "resolving"
    | "won"
    | "lost"
    | "canceled";
  readonly closeReason?: "expired";
  readonly payout?: {
    readonly value: string;
    readonly decimals: number;
    readonly unit: string;
    readonly normalized: number;
    readonly formatted: string;
  };
  readonly verifyPath: string;
};

export type FakePlayApiOptions = {
  /** The Play API base, ending with `/play/v1`, as the configuration gives it. */
  readonly playApiBaseUrl: string;
  /** Seeds the launch code, the session id, and the play tokens. */
  readonly seed: string;
  /**
   * The server's time at the start, for every response (`Date`, token
   * deadlines) until `advanceServerTime` moves it on.
   */
  readonly now: Date;
  /** More secrets to redact from `unexpected`, besides the fake's own. */
  readonly secretSources?: readonly SecretSource[];
};

export type FakePlayApi = {
  readonly playApiBaseUrl: string;
  /** The single-use launch code this session is opened with. Secret. */
  readonly launchCode: string;
  /**
   * The launch URL of `wrapperUrl`: `<wrapper-url>#<code>`, the whole fragment
   * being the launch code, with no parameter name.
   */
  readonly launchUrl: (wrapperUrl: string) => string;
  readonly served: readonly Served[];
  /** Queues the answers to the next calls of operation `id`, in order. */
  readonly answer: <Id extends PlayOperationId>(
    id: Id,
    ...answers: readonly Answer<Id>[]
  ) => void;
  /** The answer to every call of `id` once its queue is empty. */
  readonly answerEvery: <Id extends PlayOperationId>(
    id: Id,
    answer: Answer<Id>,
  ) => void;
  /**
   * Makes a free-bet grant the fake served stale: a start with it is answered
   * 422 `FAILED_PRECONDITION`, never a Snapshot (W-74), as when another tab
   * used it or it expired.
   */
  readonly staleGrant: (grantId: string) => void;
  /**
   * While cut, every Play API request fails as a network failure, whatever is
   * queued; the queue is kept for when the connection is restored.
   */
  readonly cut: () => void;
  /**
   * Lets the launch code be redeemed once more, for the same session id with a
   * new token: a tab cloned with its session (T-17). The real API redeems a
   * code once, so a second launch of one code is otherwise refused.
   */
  readonly redeemAgain: () => void;
  /**
   * The redeem answers this session id and hard end instead of the seeded ones:
   * T-50 opens the key-delegation vector's session.
   */
  readonly redeemAs: (session: RedeemSession) => void;
  /**
   * The next redeems also answer `previousRound` (W-40a, T-56), until called
   * with `undefined`: the one member the fake writes outside the vendored
   * document (`PreviousRoundAnswer`).
   */
  readonly redeemNaming: (round: PreviousRoundAnswer | undefined) => void;
  /**
   * The next redeems also answer `controls: {}`, the HUD grant (W-104,
   * RFC-013), until called with `false`: a granted test game. Every game is
   * ungranted by default. Written outside the vendored document, like
   * `previousRound`.
   */
  readonly redeemGranting: (granted: boolean) => void;
  readonly restore: () => void;
  /**
   * Moves the server's time on by `ms` (0 or more), as the server's clock moves
   * with the page's (T-36): the `Date` header and the deadlines of every later
   * answer follow it.
   */
  readonly advanceServerTime: (ms: number) => void;
  /**
   * The lifetime of every play token issued from now on, a positive number of
   * milliseconds: its `tokenExpiresAt` is the server's time plus `ms`.
   * `FAKE_TOKEN_LIFETIME_MS` until set.
   */
  readonly setTokenLifetime: (ms: number) => void;
  /** The launch code and every play token issued so far. */
  readonly secrets: () => readonly FakeSecret[];
  /**
   * Calls the script had no answer for, and requests to an unknown route. A
   * fixture fails the test when any is left (`takeUnexpected` clears them).
   */
  readonly unexpected: () => readonly string[];
  readonly takeUnexpected: () => readonly string[];
  /** Routes the Play API base on `context`. */
  readonly install: (context: BrowserContext) => Promise<void>;
};
