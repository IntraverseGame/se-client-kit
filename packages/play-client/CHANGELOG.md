# @intraverse/se-client-play-client

## 0.3.0

### Minor Changes

- [#464](https://github.com/IntraverseGame/se-client-kit/pull/464) [`02f5426`](https://github.com/IntraverseGame/se-client-kit/commit/02f5426020cf1017539b96a1d757b970a7d31cd4) Thanks [@prhdm](https://github.com/prhdm)! - The verify page checks a round whose record the engine wrote in a signed batch.
  Check 20 still reads the round from its registry first. When the registry holds
  none and the evidence says `batched`, the page checks the engine's signed
  statement of the record, its path to the batch's root, and the signed batch
  head, then reads the root from the `RecordRootRegistry` contract and, for a
  config round, the registered terms. A pass needs the root on chain; a served
  statement alone never passes. A declared delay is shown and changes no result.
  
  Check 20 no longer fails a config round that never started: such a round has no
  record. It fails a book round served as `canceled`: a book round has no cancel.
  
  The verify page's configuration gains the optional `recordRootRegistry`, the
  contract's address. Without it a batched record is "not checked". Set it only in
  the verifier's document: the Wrapper refuses it as an unknown field. The page
  and the status page accept the new fields `playerSeed.records`,
  `recordIncident`, and `incidents`.
  
  The deploy order of batched records: the server deploys first, with batched
  records off; then the kit; then batched records are turned on.
  
  `@intraverse/se-client-signing` gains `hashRecordStatement`, `hashBatchHead`,
  `recoverRecordStatement`, and `recoverBatchHead`, with the types
  `RecordStatement` and `BatchHead`.
  
  `@intraverse/se-client-contracts` has the verify API document with a batched
  round's `playerSeed.records`, `recordIncident`, and the verifier status route,
  and its types. `VERIFY_ROUTES` of
  `@intraverse/se-client-play-client` names that route, `getVerifierStatus`.

### Patch Changes

- Updated dependencies [[`3bc06b4`](https://github.com/IntraverseGame/se-client-kit/commit/3bc06b4e4c6979f137e5d6a3e816488aafdc754c), [`7006134`](https://github.com/IntraverseGame/se-client-kit/commit/700613474724bd217097e16adf3c9fb6a1736e9e), [`02f5426`](https://github.com/IntraverseGame/se-client-kit/commit/02f5426020cf1017539b96a1d757b970a7d31cd4), [`1c4c48b`](https://github.com/IntraverseGame/se-client-kit/commit/1c4c48b0e0a1796bf9e3f7edc810df5c6da271e9)]:
  - @intraverse/se-client-contracts@0.5.0

## 0.2.1

### Patch Changes

- [#468](https://github.com/IntraverseGame/se-client-kit/pull/468) [`b1af44e`](https://github.com/IntraverseGame/se-client-kit/commit/b1af44e05229053b7454ad7708ef06a8fa8f4188) Thanks [@mimshins](https://github.com/mimshins)! - Comments only: stale references are gone from the source, and so from the comments and source maps in `dist/`. No code or type changed.

## 0.2.0

### Minor Changes

- [#410](https://github.com/IntraverseGame/se-client-kit/pull/410) [`a9714b5`](https://github.com/IntraverseGame/se-client-kit/commit/a9714b5d6a9d27f483b0532108030c2b01b171c6) Thanks [@mimshins](https://github.com/mimshins)! - `closeSession(transport, options)`: `POST /sessions:close` with the play token
  as the bearer and no body, sent once. It never rejects, so no error carries the
  token: `ended` for `200` and for `401 SESSION_REVOKED` or `SESSION_EXPIRED`
  while `options.tokenLive()` holds (a `401` on a token past its deadline
  confirms nothing), `unconfirmed` for `401 UNAUTHENTICATED`, and `failed` for
  anything else. `PlayRequest` gains `keepalive` and `RequestInitLike` gains
  `keepalive`, for a close sent as the page is left. `PLAY_ROUTES` gains
  `closeSession`.

### Patch Changes

- Updated dependencies [[`a9714b5`](https://github.com/IntraverseGame/se-client-kit/commit/a9714b5d6a9d27f483b0532108030c2b01b171c6), [`c14e16a`](https://github.com/IntraverseGame/se-client-kit/commit/c14e16a42781d50ce50c14828038dd4f086d3e2b)]:
  - @intraverse/se-client-contracts@0.4.0

## 0.1.4

### Patch Changes

- Updated dependencies [[`de3fc7a`](https://github.com/IntraverseGame/se-client-kit/commit/de3fc7aa446000afe1cbbf15a08a986229deca73)]:
  - @intraverse/se-client-contracts@0.3.0

## 0.1.3

### Patch Changes

- Updated dependencies [[`3e2863f`](https://github.com/IntraverseGame/se-client-kit/commit/3e2863f36891e80c7104921051ac3627115d519a), [`a80636b`](https://github.com/IntraverseGame/se-client-kit/commit/a80636bc590d4e8308722564266db79ea264367c)]:
  - @intraverse/se-client-contracts@0.2.0

## 0.1.2

### Patch Changes

- [#367](https://github.com/IntraverseGame/se-client-kit/pull/367) [`02f5591`](https://github.com/IntraverseGame/se-client-kit/commit/02f55915a0dc448e699efa38ee348ea9c3a82bc1) Thanks [@mimshins](https://github.com/mimshins)! - The first published release. 0.1.1 was never published: the release stopped
  before npm, on the release dry run of the bump merge (no pending changeset) and
  on a workflow test that still forbade passing secrets to the production checks.
- Updated dependencies [[`02f5591`](https://github.com/IntraverseGame/se-client-kit/commit/02f55915a0dc448e699efa38ee348ea9c3a82bc1)]:
  - @intraverse/se-client-contracts@0.1.2

## 0.1.1

### Patch Changes

- [#365](https://github.com/IntraverseGame/se-client-kit/pull/365) [`f4ef2f7`](https://github.com/IntraverseGame/se-client-kit/commit/f4ef2f7b75b0621fa10d70c1407040d9e3fbbbd2) Thanks [@mimshins](https://github.com/mimshins)! - The first published release. 0.1.0 was never published: the release stopped
  before npm because its production checks could not read their settings.
- Updated dependencies [[`f4ef2f7`](https://github.com/IntraverseGame/se-client-kit/commit/f4ef2f7b75b0621fa10d70c1407040d9e3fbbbd2)]:
  - @intraverse/se-client-contracts@0.1.1

## 0.1.0

### Minor Changes

- [#59](https://github.com/IntraverseGame/se-client-kit/pull/59) [`4826f4a`](https://github.com/IntraverseGame/se-client-kit/commit/4826f4a61959f9f02511f9be339956f3e5259e0f) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Play API document `/play/v1`: the launch-code redeem answer
  (`RedeemResponse`) now has a required `gameOrigin`, the origin to frame the game
  at, of 1 to 267 characters, and the generated `PlayApiComponents` and
  `PlayApiOperations` types carry it. `redeemLaunchCode` returns `gameOrigin` and
  throws a `ProtocolError` for an answer without it, or with one that is empty or
  longer than 267 characters. The test-only entry of `contracts` adds the
  `signed-action` Snapshot vectors (`snapshotVectors.signedAction`): a PlayerCancel
  signed by an independent signer, with its EIP-712 message, hashes, and
  signature.

- [#128](https://github.com/IntraverseGame/se-client-kit/pull/128) [`c03c309`](https://github.com/IntraverseGame/se-client-kit/commit/c03c309c4f2b20b8b423a86708f5ed2f418ff106) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Play API document (`/play/v1`) to the version that adds
  `GET /play/v1/grants` (`listGrants`, with the `GrantList`, `PlayGrant` and
  `GrantId` schemas) and an optional `grantId` on the `rounds:start` request, and
  that answers a move or a cash-out with a wrong `sequence` or `previous` as 409
  `STALE_ACTION` instead of 400 `INVALID_ARGUMENT` (a cancel still answers 400).
  The generated types gain the new operation and schemas, and `PLAY_ROUTES` in
  `play-client` lists the `listGrants` route. The shell already resynchronizes
  after either code. No behavior change for the Wrapper.

- [#164](https://github.com/IntraverseGame/se-client-kit/pull/164) [`4d5031a`](https://github.com/IntraverseGame/se-client-kit/commit/4d5031ad817cb372c4548d9a198a95c04ad45b3b) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Frame a game at the path of its page on its origin, so several games can share
  one origin. `redeemLaunchCode` returns the redeem answer's optional `gamePath`
  when it has one, and throws a `ProtocolError` for one that breaks the Play API
  document's rule (1 to 255 characters, starting and ending with `/`, segments of
  unreserved characters, never `.` or `..`). A `PlaySession`'s accepted
  `mountGame` result adds `gamePath` (`/` when the answer has none), and the
  Wrapper frames `gameOrigin` + `gamePath` with its `parentOrigin`. Origin checks
  are unchanged: messages are still matched by the game origin only.

- [#40](https://github.com/IntraverseGame/se-client-kit/pull/40) [`1fc8e5f`](https://github.com/IntraverseGame/se-client-kit/commit/1fc8e5f1f26c9596b088227205f02c6a492c75e9) Thanks [@mimshins](https://github.com/mimshins)! - Add `cancelRound` (`POST /play/v1/rounds:cancel`), which passes a signed
  `PlayerCancel` in a `RoundActionRequest` body and answers the round's Snapshot
  as `unknown`. It is never repeated (retry class `never`): a cancel is not
  answered from a log as a repeated move is, so after a lost response or a `503`
  the caller reads the Snapshot before it sends the cancel again. The vendored
  Play API document now has the `cancelRound` operation, and its generated types
  and `PlayApiOperationRoutes` include it.

- [#314](https://github.com/IntraverseGame/se-client-kit/pull/314) [`6d76dd2`](https://github.com/IntraverseGame/se-client-kit/commit/6d76dd21e07a307940110ee443d545a69ad9c802) Thanks [@mimshins](https://github.com/mimshins)! - `listGrants(transport, options)` takes the Play API document's two optional
  query parameters: `pageSize` (1 to 100; the server's default is 50) and
  `pageToken` (the previous page's `nextPageToken`, opaque). New public API:
  `ListGrantsOptions`, and an optional `query` on `PlayRequest`, a record of text
  values the transport writes percent-encoded after the path. The query is kept
  apart from the path, so an error's message and JSON form still carry the path
  only, never a page token.

- [#299](https://github.com/IntraverseGame/se-client-kit/pull/299) [`b5e8e41`](https://github.com/IntraverseGame/se-client-kit/commit/b5e8e412f56d094222085c26a1142290e99f755d) Thanks [@mimshins](https://github.com/mimshins)! - `listGrants(transport, options)` reads the free-bet grants the session's player
  can use (`GET /play/v1/grants`): one page, a read repeated on a lost
  response or a retryable problem, answered as `unknown` for the caller to
  validate. Its `pageSize` and `pageToken` options are in the paging entry of
  the same release.

- [#37](https://github.com/IntraverseGame/se-client-kit/pull/37) [`aa0cc8d`](https://github.com/IntraverseGame/se-client-kit/commit/aa0cc8ded970e44502b38c339b2bb3ce4b0348a5) Thanks [@mimshins](https://github.com/mimshins)! - Add one function per Play API operation, typed from the vendored document:
  `redeemLaunchCode` (no credential, never repeated), `refreshPlayToken`,
  `startRound`, `continueRound`, `cashOutRound`, and `getSnapshot`. A Snapshot
  answer stays `unknown`; the redeem and refresh answers are checked and typed,
  and hand the new play token to a `seal` the caller passes, returning only the
  sealed value.
  `PLAY_ROUTES` holds each operation's route, checked against the document at
  compile time. The bearer header form, the RFC 3339 deadlines, and the
  idempotency key's limits are now the document's, no longer provisional.

- [#362](https://github.com/IntraverseGame/se-client-kit/pull/362) [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb) Thanks [@mimshins](https://github.com/mimshins)! - Add `submitPlayerStart`, the sessionless signed start of a player-seeded round,
  with its request and response types, and the `resend` retry class: a lost
  response, a timeout, and any `429` or `503` are repeated with the same bytes
  with no attempt limit, at least 250 ms apart and no sooner than the response's
  `Retry-After` (capped at 60 s); the caller's signal or `notAfterMs` stops it.
  Every problem now carries the parsed `Retry-After` as `retryAfterMs`, and a bet
  refused before anything moved is answered once by the `start` class.

- [#28](https://github.com/IntraverseGame/se-client-kit/pull/28) [`43970e6`](https://github.com/IntraverseGame/se-client-kit/commit/43970e62bc126804d19da478f40f333266d01a37) Thanks [@mimshins](https://github.com/mimshins)! - Add the Play API request layer: `createTransport` (an `https:` base, request
  options with `redirect: "error"`, timeout, a caller abort signal, bounded
  retries by retry class, with a refresh bound to the old token's deadline), the
  `NetworkError`, `ProblemError`, and `ProtocolError` types with problem mapping,
  the token refresh schedule with the `Date` header clock offset, and idempotency
  keys.

- [#110](https://github.com/IntraverseGame/se-client-kit/pull/110) [`be31360`](https://github.com/IntraverseGame/se-client-kit/commit/be31360a3a2d861972e6dcc91da0782593bca499) Thanks [@mimshins](https://github.com/mimshins)! - The verify API read is added: `getRoundVerification(transport, roundId, options?)`
  reads `GET /verify/v1/rounds/{roundId}` with no credential and answers the body
  as `unknown`, with `VERIFY_ROUTES`, `verifyRoute`, `VerifyOperationId`, and
  `VerifyRoute`. Its transport is made with `verifyApiBaseUrl` as the base.

- [#95](https://github.com/IntraverseGame/se-client-kit/pull/95) [`a8c20ca`](https://github.com/IntraverseGame/se-client-kit/commit/a8c20ca78859da4e61cb0c3b00be5212ad74144d) Thanks [@mimshins](https://github.com/mimshins)! - `startRound` is no longer repeated with the same `idempotencyKey` after a start
  voided or refused before any money moved (`FUNDING_UNCONFIRMED`,
  `ENTROPY_UNAVAILABLE`, `PREPARATION_TIMEOUT`, `ROUND_VOIDED`), whatever the
  problem's `retryable`: the Play API document says to retry such a start with a
  new key. A new retry class, `start`, repeats a lost response and a retryable
  `UNAVAILABLE` only (an allow-list, so a code added later is sent once). Other
  routes' retries are unchanged.

- [#363](https://github.com/IntraverseGame/se-client-kit/pull/363) [`8a3d2a3`](https://github.com/IntraverseGame/se-client-kit/commit/8a3d2a3f9cc892cd0f03645609eb3620f50e6843) Thanks [@mimshins](https://github.com/mimshins)! - Remove the `block` start path and every chain read. The shell no longer starts
  a round under `se.snapshot/1`, signs `CreateRoundAuth` checks, signs a required
  cancel, signs a book round's `block` start, resends a lost start, or reads a
  chain: `validateChainConfig`, `RpcTransport`, the tip check
  and the delegation check are replaced by `validateSessionConfig`. The
  environment configuration refuses `rpcEndpoints`, `entropyChainKind`,
  `entropyChainId`, `minRpcQuorum`, `tipLagMargin`, and `refuseOldRuleStarts`. The
  verify page checks an old round from the block value stored with it, says it did
  not check that value against the chain, and links to a public explorer. The
  vendored `entropy/v1/solana` vector sets are retired from `contracts` (ADR-015,
  decision 6); the Snapshot vectors of old rounds stay.
  
  The shell no longer signs or re-issues a cancel, and `RoundActions` loses
  `resend` (a lost move or cash-out is sent again once, by a read of the round).
  A book Snapshot answering a config round's move is now reported as a changed
  session, as it is for a start. The refusal line of a `SIGNED_START_FAILED`
  alert is replaced by the engine's last start problem in the round's details.
  
  `play-client` drops `submitStart` (`POST /play/v1/rounds:submitStart`) and
  `SubmitStartRequest`: the Play API document no longer has the operation. A
  player-seeded round's start goes through `submitPlayerStart`.

- [#319](https://github.com/IntraverseGame/se-client-kit/pull/319) [`c1c3f1d`](https://github.com/IntraverseGame/se-client-kit/commit/c1c3f1d8e0710c97f6d94f37418d096bc85c250d) Thanks [@prhdm](https://github.com/prhdm)! - The Wrapper shows the player's earlier round after a relaunch. `play-client`'s
  `redeemLaunchCode` returns the redeem answer's optional `previousRound` (a round
  id, a status, and `closeReason` and `payout` when present) when it meets the Play
  API's design, and drops one that does not without failing the redeem; its answer
  type is `RedeemedSession`. The shell's session gives it as `previousRound()`,
  fixed at the open. At `idle` the Wrapper words it by its status as of the launch,
  led by "As of launch", with the round's id, a copy control, and the verify page's
  link, until a round of the page shows; nothing is stored.

### Patch Changes

- [#83](https://github.com/IntraverseGame/se-client-kit/pull/83) [`fa524e6`](https://github.com/IntraverseGame/se-client-kit/commit/fa524e612bffb838f0c67fbbfee86241d0b3a5e1) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Play API document `/play/v1` (from the contract's source, in two
  steps): the cancel's description now says that
  when the engine had already closed the round before the cancel arrived (a final
  move whose answer was lost, or the time limit), the round ends as the engine
  closed it and the cancel is never honored. The answer is the round's Snapshot
  with no error: `won` or `lost` with its `payout`, or `canceled` with
  `closeReason: "expired"` (the bet refunded); a read after `resolving` can end on
  those too, that after a lost response, `UNAVAILABLE`, or `INTERNAL` the cancel
  may already have been taken (read the Snapshot before sending it again), and
  that a round the engine cannot settle on its own stays `resolving` until it is
  resolved manually. The Snapshot read's description now says that the round and
  `bet.balance` are read separately, so `bet.balance` may be newer than the
  round, and the next read shows both. No schema, field, or status changed; the
  generated types change only in their doc comments. The doc comments of
  `play-client`'s `cancelRound` and `getSnapshot` follow; their behaviour is
  unchanged.

- [#81](https://github.com/IntraverseGame/se-client-kit/pull/81) [`5478f4c`](https://github.com/IntraverseGame/se-client-kit/commit/5478f4c6db5aca9ee8680454e6e591bbbba3c62a) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Play API document `/play/v1`: the Snapshot read's description now says
  that it answers the session's most recent round, ended rounds included (a `won`
  or `lost` one with its `payout`), until the next `rounds:start`, and that `idle`
  means no round has ended since that start (no round yet, or the last one voided
  or refused, whose reason the start's own answer carries). The cancel's
  description now says a read after `resolving` shows `canceled` or `active`, and
  that the round stays the session's last round once it has ended. No schema,
  field, or status changed; the generated types change only in their doc comments.
  The doc comments of `play-client`'s `getSnapshot` and `cancelRound` follow; their
  behaviour is unchanged.

- [#60](https://github.com/IntraverseGame/se-client-kit/pull/60) [`c915675`](https://github.com/IntraverseGame/se-client-kit/commit/c915675038470fc5d3519a945f1771d5c9020bb4) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Play API document `/play/v1`: the cancel's description now says that
  `canceled` is final, that a cancel the engine has not answered yet is answered
  `resolving` (read the Snapshot again), and that a cancel of a round still
  `resolving` is `FAILED_PRECONDITION`. No schema, field, or status changed; the
  generated types change only in their doc comments. The test-only entry of
  `contracts` adds the valid Snapshot vector
  `snapshotVectors.valid["coinflip-resolving-cancel"]`: a Coin Flip round whose
  cancel is waiting for the engine's answer. The doc comment of `play-client`'s
  `cancelRound` now lists these answers; its behaviour is unchanged.

- [#90](https://github.com/IntraverseGame/se-client-kit/pull/90) [`0cbc2e4`](https://github.com/IntraverseGame/se-client-kit/commit/0cbc2e4c852c1bfba2cb6719c1aee953af30476a) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Play API document `/play/v1` (from the contract's source): the start's
  description now says that after a lost response, `UNAVAILABLE`, or `INTERNAL`
  the round may already have been started, and the same key and body answer it,
  so sending them again is safe; the move's description (which the cash-out
  follows) says the same of the move, and of the same request (key and signed
  action). A resend may fail the same way, and `GET /play/v1/snapshot` shows the
  round either way. No schema, route, field, or status changed; the generated
  types change only in their doc comments. The doc comments of `play-client`'s
  `startRound`, `continueRound`, and `cashOutRound` follow; their behaviour is
  unchanged.

- [#307](https://github.com/IntraverseGame/se-client-kit/pull/307) [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact checks a Coin Flip round's payout
  against the bet the backend signed in `newRound` (its amount and currency), not
  the bet the verify API reports: a body whose bet differs, or a round with no
  signed authorization, now fails check 7 and reads as a mismatch. A round that
  matches now says in its heading when the player's pick (a won or lost round) or
  cancellation (a canceled round with no signed cancel the round's key made) is
  not authenticated by a signed action, since the page does not yet derive the
  path from the signed actions. Check 6 sends each EVM call as the Solana read
  does (no redirect, no referrer, only HTTP 200) and reads at most 1 MiB of an
  answer. The configuration refuses two endpoints of one source on the same
  origin. Text from the verify API (a notice, a signed action's text, a mode, a
  check's detail) is shown with control and bidirectional characters written as
  `[U+XXXX]`.
  
  `play-client` reads the Play API base and each request path as the URL parser
  writes them: the transport refuses a base with a backslash, a dot segment
  (encoded or not), an encoded host, or an encoded `/` or `\`, and a path with a
  backslash, an encoded dot segment, or an encoded `/` or `\`, instead of passing
  it to `fetch`.

- [#257](https://github.com/IntraverseGame/se-client-kit/pull/257) [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583) Thanks [@mimshins](https://github.com/mimshins)! - The Play API types follow the synced Play API document `/play/v1`: the start's
  body may carry the optional `keyDelegation`, the error codes include
  `KEY_DELEGATION_INVALID`, `KEY_DELEGATION_EXPIRED`, and
  `KEY_DELEGATION_NOTICE_UNKNOWN`, and the Snapshot's copy carries the optional
  `keyDelegation`; the verify API types carry the round's optional
  `keyDelegation` and the check `key_delegation`. These type changes alone change
  no behavior.

- [#176](https://github.com/IntraverseGame/se-client-kit/pull/176) [`ee8ffe0`](https://github.com/IntraverseGame/se-client-kit/commit/ee8ffe07ed3c9ca7969ff442cc3f47f6029b0f9e) Thanks [@mimshins](https://github.com/mimshins)! - The Play API types follow the synced Play API document `/play/v1`: they carry
  `BookRtp` and the optional `rtp` of a book game's `config`, an optional
  `gamePath` on `RedeemLaunchCodeResponse` (the path of the game's page on
  `gameOrigin`), and the document's new descriptions. These type changes alone
  change no behavior; reading `gamePath` is its own change.

- [#362](https://github.com/IntraverseGame/se-client-kit/pull/362) [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb) Thanks [@mimshins](https://github.com/mimshins)! - A `429` or `503` with no problem body now carries its `Retry-After` on
  `ProtocolError` (`retryAfterMs`), and a resent player start waits it as it does
  for a problem body.
- Updated dependencies [[`ee8ffe0`](https://github.com/IntraverseGame/se-client-kit/commit/ee8ffe07ed3c9ca7969ff442cc3f47f6029b0f9e), [`fa524e6`](https://github.com/IntraverseGame/se-client-kit/commit/fa524e612bffb838f0c67fbbfee86241d0b3a5e1), [`9ee2895`](https://github.com/IntraverseGame/se-client-kit/commit/9ee2895f616e11769018d4dcc3d0209a88ac0da0), [`2b1a982`](https://github.com/IntraverseGame/se-client-kit/commit/2b1a982e8827bdbd88749d64340ef33ca934dfa0), [`4826f4a`](https://github.com/IntraverseGame/se-client-kit/commit/4826f4a61959f9f02511f9be339956f3e5259e0f), [`f2b3690`](https://github.com/IntraverseGame/se-client-kit/commit/f2b369010acc61ed932c2328ce5056dd356886b0), [`ce21e62`](https://github.com/IntraverseGame/se-client-kit/commit/ce21e62f8b508993fe5aa03081bd8082a17d7d3e), [`0d964fa`](https://github.com/IntraverseGame/se-client-kit/commit/0d964fad42c890611989e759f8ecff20bc9fcc42), [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583), [`5478f4c`](https://github.com/IntraverseGame/se-client-kit/commit/5478f4c6db5aca9ee8680454e6e591bbbba3c62a), [`c6162ca`](https://github.com/IntraverseGame/se-client-kit/commit/c6162ca4a4c771ae5de67c67d56b810e71ab0fd5), [`1a33fea`](https://github.com/IntraverseGame/se-client-kit/commit/1a33feaea15981a4db587150c7eaca46573f77db), [`c03c309`](https://github.com/IntraverseGame/se-client-kit/commit/c03c309c4f2b20b8b423a86708f5ed2f418ff106), [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb), [`52256a4`](https://github.com/IntraverseGame/se-client-kit/commit/52256a43040c763af242e4d297c0013463e09497), [`c915675`](https://github.com/IntraverseGame/se-client-kit/commit/c915675038470fc5d3519a945f1771d5c9020bb4), [`010c2ff`](https://github.com/IntraverseGame/se-client-kit/commit/010c2ffe69c2ea66c4a947ae9947dca8e6580467), [`da6b4b0`](https://github.com/IntraverseGame/se-client-kit/commit/da6b4b0bc3a88c547ab549376ccc778dd18c8f38), [`410d0be`](https://github.com/IntraverseGame/se-client-kit/commit/410d0bee7eaa92d450dc7bd37353b4a721fa4f3d), [`9933177`](https://github.com/IntraverseGame/se-client-kit/commit/993317707617228d50b85812267af43bf0a42c20), [`0cbc2e4`](https://github.com/IntraverseGame/se-client-kit/commit/0cbc2e4c852c1bfba2cb6719c1aee953af30476a), [`be31360`](https://github.com/IntraverseGame/se-client-kit/commit/be31360a3a2d861972e6dcc91da0782593bca499), [`794a3d3`](https://github.com/IntraverseGame/se-client-kit/commit/794a3d319f411c716a3e47cca0067830e7db995f), [`41ff781`](https://github.com/IntraverseGame/se-client-kit/commit/41ff78104af0d1bd12e7a95f473d2f7da00e1cc1), [`5d7ab1c`](https://github.com/IntraverseGame/se-client-kit/commit/5d7ab1ca75f4f3c1ffa6e728759f02628d901162), [`1b4fb2f`](https://github.com/IntraverseGame/se-client-kit/commit/1b4fb2f1544591b287b00214b7387c8a4cfe0a13), [`4669f80`](https://github.com/IntraverseGame/se-client-kit/commit/4669f806445934927bcf65fe151185ff4c7449bc), [`42e1487`](https://github.com/IntraverseGame/se-client-kit/commit/42e148786db96bffb575651710a99dcb048d0765), [`1fc8e5f`](https://github.com/IntraverseGame/se-client-kit/commit/1fc8e5f1f26c9596b088227205f02c6a492c75e9), [`8a3d2a3`](https://github.com/IntraverseGame/se-client-kit/commit/8a3d2a3f9cc892cd0f03645609eb3620f50e6843), [`02012a7`](https://github.com/IntraverseGame/se-client-kit/commit/02012a7f8a02e813d90ce1b6503f6575ed470da8)]:
  - @intraverse/se-client-contracts@0.1.0
