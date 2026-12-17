# `@intraverse/se-client-play-client`

A typed `fetch` client for the SuperEngine Play API (`/play/v1`) and the verify
API read (`/verify/v1`).

**Status:** pre-release. The package holds one typed function per Play API
operation (redeem, refresh, start, continue, cash-out, cancel, the Snapshot
read), typed from the Play API document in `@intraverse/se-client-contracts`,
and the request layer under them: the request options, the timeout, the typed
errors, problem mapping, bounded retries, idempotency keys, and the play token's
refresh schedule. The verify API read, `getRoundVerification`, is on the same
request layer.

## Install

```sh
pnpm add @intraverse/se-client-play-client
```

## When to use it

You call the Play API from a browser or Node and want typed requests and
responses.

Do not use it for: interpreting a Snapshot: the client returns a Snapshot as
`unknown`, like every response body but the redeem and refresh answers, which it
checks and types, and only `@intraverse/se-client-snapshot` can turn a Snapshot
into a typed value. Do not use it to keep a credential: the client reads the
`Authorization` value from a function you pass for each request and stores
nothing.

## Example

```ts
import {
  ProblemError,
  bearerAuthorization,
  createTransport,
  endsSession,
  getSnapshot,
} from "@intraverse/se-client-play-client";

const transport = createTransport({
  baseUrl: config.playApiBaseUrl,
  fetch: (url, init) => globalThis.fetch(url, init),
  clock: {
    now: () => Date.now(),
    setTimeout: (callback, ms) => globalThis.setTimeout(callback, ms),
    clearTimeout: handle => globalThis.clearTimeout(handle as number),
  },
});

try {
  const { body } = await getSnapshot(transport, {
    authorization: () => bearerAuthorization(currentToken()),
  });
  handle(body); // unknown: validate it before use
} catch (error) {
  if (error instanceof ProblemError && endsSession(error.problem)) {
    endTheSession();
  }
}
```

## Entry points

- `@intraverse/se-client-play-client`: the only entry.
  - The operations, one per `operationId` of the Play API document, each taking
    the transport, the request body when there is one, and the call's options
    (the `Authorization` function, and an abort signal):
    `redeemLaunchCode(transport, { launchCode }, { seal })` (no credential,
    never repeated),
    `refreshPlayToken(transport, { authorization, seal, notAfterMs })`,
    `startRound(transport, body, options)`, `submitPlayerStart` (a player-seeded
    round's signed start, sent with no credential; retried by the `resend` class
    below), `continueRound`, `cashOutRound`, `cancelRound` (never repeated:
    after a lost response or a `503`, read the Snapshot before you send the
    cancel again), and `getSnapshot(transport, options)`, and
    `listGrants(transport, options)` (one page of the player's usable free-bet
    grants, a read repeated as `getSnapshot` is; `options` may add the
    document's `pageSize` and `pageToken`, the previous page's `nextPageToken`,
    and the caller follows the token, as the shell does). Each resolves with
    `{ body, receivedAtMs, clockOffsetMs }`. The redeem and refresh answers are
    checked and typed; their new play token is handed to the `seal` you pass
    (`(token: string) => T`) and the answer holds only what it returns
    (`Sealed<...Response, T>`), so the plain token never leaves the package. The
    redeem answer also holds `gameOrigin`, the origin to frame the game at,
    checked only against the document's length bounds: whether it is an allowed
    origin is the shell's check. When the server sends one, it also holds
    `gamePath`, the path of the game's page on that origin (starting and ending
    with `/`), checked against the document's rule; none means the root. When
    the backend names the player's latest earlier round, it holds
    `previousRound` (`roundId`, `status`, and `closeReason` and `payout` when
    present; type `PreviousRound`, answer type `RedeemedSession`): optional,
    checked, and dropped (the redeem still succeeds) when it does not meet the
    design, and `verifyPath` is checked, not passed on; the vendored document
    does not carry it yet. When the backend approved the game's own HUD, it
    holds `controls: true` (W-104), read as present (an object) or absent and
    never failing the redeem; the vendored document does not carry it yet. A
    Snapshot answer, and the grants answer, is `unknown`.
    - `getRoundVerification(transport, roundId, { signal? })` reads
      `GET /verify/v1/rounds/{roundId}` (no credential, a read, repeated as one
      is). Make its transport with `verifyApiBaseUrl` as the `baseUrl`; the
      answer is `{ body, receivedAtMs, clockOffsetMs }` with `body: unknown`,
      for the caller to validate. The document's problems (`404 NOT_FOUND`,
      `429 RATE_LIMITED`, ...) are `ProblemError`s. `VERIFY_ROUTES` is its
      route, checked against the verify API document at compile time
      (`verifyRoute`, `VerifyOperationId`, `VerifyRoute`).
  - `PLAY_ROUTES` is each operation's method and path below the base, checked
    against the document at compile time. The wire types are the document's
    generated types: `RedeemLaunchCodeRequest`, `RedeemLaunchCodeResponse`,
    `RefreshPlayTokenResponse`, `StartRoundRequest`, `SubmitPlayerStartRequest`,
    `SubmitPlayerStartResponse`, `RoundActionRequest`, and the generic
    `PlayRequestBody` and `PlaySuccessBody` by `PlayOperationId`.
  - `createTransport` takes an `https:` base (plain `http:` only on a loopback
    host) and sends one request (a request may carry a `query`, a record of text
    values written percent-encoded after its path) with `credentials: "omit"`,
    `cache: "no-store"`, `referrerPolicy: "no-referrer"`, and
    `redirect: "error"`. It times the request out (`DEFAULT_REQUEST_TIMEOUT_MS`,
    15 s), stops it when the request's `signal` aborts, and repeats it by its
    retry class: `never` (a launch-code redeem, a cancel), `refresh` (which must
    name the old token's deadline as `notAfterMs`), `idempotent`, `start`, or
    `resend` (the sessionless signed start: a lost response, a timeout, and any
    `429` or `503` are repeated with the same bytes with no attempt limit, at
    least `RESEND_MIN_DELAY_MS` apart and no sooner than the response's
    `Retry-After`; the caller's signal or `notAfterMs` stops it). Only a lost
    response or a problem whose `retryable` is `true` is repeated, with the same
    bytes, a bounded number of times with backoff (`DEFAULT_RETRY_CONFIG`,
    provisional).
  - `bearerAuthorization` builds the `Authorization` value from a token:
    `Bearer <token>`.
  - `NetworkError` (no response: `timeout`, `network`, or `aborted`; a refused
    redirect is a `network` failure), `ProblemError` (a Play API problem, with
    `code`, `retryable`, `status`, and `requestId`), and `ProtocolError` (a
    response that is neither, a 3xx included).
  - `readProblem` reads those fields from a problem body; `endsSession` and
    `SESSION_ENDING_CODES` tell the codes that end the session.
  - `isRepeatable` and `backoffDelayMs` are the retry rule and the wait between
    attempts.
  - `refreshAtMs`, `localDeadlineMs`, `isExpired`, `clockOffsetMs`, and
    `singleFlight` compute the token's refresh point and local deadline from the
    deadline the server sent, corrected by the clock offset of the `Date`
    header, and keep one refresh in flight (`DEFAULT_REFRESH_CONFIG`, with
    `DEFAULT_REFRESH_FRACTION` one third and `DEFAULT_REFRESH_MARGIN_MS` 60 s).
  - `parseDeadline` reads a full RFC 3339 timestamp with a zone, and refuses one
    without.
  - `newIntent` draws an idempotency key from a random source you pass.
  - Types: `Authorization`, `AuthorizedCallOptions`, `CallOptions`,
    `ListGrantsOptions`, `CancelSignal`, `Clock`, `FetchLike` and the other
    platform shapes, `HttpMethod`, `Intent`, `NetworkFailure`, `PlayResult`,
    `PlayRoute`, `RedeemCallOptions`, `RefreshCallOptions`, `Seal`, `Sealed`,
    `PlayClientError`, `PlayRequest`, `PlayResponse`, `ProblemSummary`,
    `RandomUuid`, `RefreshConfig`, `RequestDescription`, `RetryClass`,
    `RetryConfig`, `TokenDeadline`, `Transport`, `TransportOptions`.

## Guarantees and constraints

- It uses the platform `fetch` (or one you pass) and has no runtime dependency
  besides the kit's contracts.
- Its wire and problem types come from `@intraverse/se-client-contracts`; none
  is written by hand.
- It never returns, keeps, or logs a plain play token: a token answer holds only
  what your `seal` made of it.
- It never interprets a Snapshot it returns. It reads only the fields of a
  redeem or refresh answer the shell needs, and drops any other.
- The base (`playApiBaseUrl`) ends with `/play/v1`; the operations' paths are
  below it. Both are read as the URL parser writes them: a backslash, a dot
  segment (literal or encoded), or an encoded `/` or `\` is refused.
- An error carries the method, the path, the status, and the `requestId` of a
  request, never its headers, its body, or its query. No fragment is sent, a
  path holds no query string (a request's `query` is its own field), and a
  secret must never be placed in a path or a query: error messages carry the
  path.
- A redirect is never followed, so the token is never sent on to another URL.
- Amounts are strings or `bigint`, never `number`; the client sends JSON as
  given and never touches an amount.

## More

- [Packages](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/client-kit/packages.md)
  in the kit specification

Contributing: see
[CONTRIBUTING.md](https://github.com/IntraverseGame/se-client-kit/blob/main/CONTRIBUTING.md).
