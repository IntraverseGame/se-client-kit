# @intraverse/se-client-contracts

## 0.5.0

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

- [#474](https://github.com/IntraverseGame/se-client-kit/pull/474) [`1c4c48b`](https://github.com/IntraverseGame/se-client-kit/commit/1c4c48b0e0a1796bf9e3f7edc810df5c6da271e9) Thanks [@prhdm](https://github.com/prhdm)! - The verifier status page shows when the report was made, from the new field
  `asOf`. A report more than 15 minutes old by the reader's clock is "out of
  date", not a clean result.
  
  `@intraverse/se-client-contracts` has the verify API document that defines
  `asOf` and states the whole check of a `RecordProof`.

### Patch Changes

- [#477](https://github.com/IntraverseGame/se-client-kit/pull/477) [`3bc06b4`](https://github.com/IntraverseGame/se-client-kit/commit/3bc06b4e4c6979f137e5d6a3e816488aafdc754c) Thanks [@mimshins](https://github.com/mimshins)! - The recorded verify bodies of a steps game carry the text the backend now sends for the `onchain_record` check: the answer does not compare the round with its on-chain record. The old text said that on-chain anchoring is not live, which is no longer true. Only that sentence changes, in five vectors.

- [#471](https://github.com/IntraverseGame/se-client-kit/pull/471) [`7006134`](https://github.com/IntraverseGame/se-client-kit/commit/700613474724bd217097e16adf3c9fb6a1736e9e) Thanks [@mimshins](https://github.com/mimshins)! - Rebuilt with tsdown 0.23.10: the published files differ in how some numbers are written and in the order and chunk names of type imports. No behavior change.

## 0.4.0

### Minor Changes

- [#410](https://github.com/IntraverseGame/se-client-kit/pull/410) [`a9714b5`](https://github.com/IntraverseGame/se-client-kit/commit/a9714b5d6a9d27f483b0532108030c2b01b171c6) Thanks [@mimshins](https://github.com/mimshins)! - Synced from the backend's `main` after Fun Mode: the Play API document gains
  `closeSession` (`POST /play/v1/sessions:close`, `200` `{"status":"closed"}`,
  `CloseSessionResponse`; `401`, `404`, `500`, `501`, `503`) and the wording of an
  expired token (a token past its `tokenExpiresAt` answers `SESSION_EXPIRED`
  although its session may be live). No vector changed.

- [#409](https://github.com/IntraverseGame/se-client-kit/pull/409) [`c14e16a`](https://github.com/IntraverseGame/se-client-kit/commit/c14e16a42781d50ce50c14828038dd4f086d3e2b) Thanks [@mimshins](https://github.com/mimshins)! - Synced from the backend's Fun Mode (demo play): `SnapshotV2` `context.mode`
  (`"real"` or `"demo"`; the backend sends only `"demo"`), `RedeemResponse.mode`
  (`"demo"` only), and `RoundVerification.demo` (`true` only for a demo round),
  with the `context-mode-*` Snapshot vectors (one valid, two invalid).
  
  The Play document is synced at the backend's commit, so it also brings the
  backend's other changes since the last sync: `SessionContextV2`,
  `GameConfigV2` and `StepV2` (`losingIndices`), `AutoplayPolicy`, and
  descriptions on `allOf` references.
  
  `startRound` also documents a `429` answer (rate limited).

## 0.3.0

### Minor Changes

- [#401](https://github.com/IntraverseGame/se-client-kit/pull/401) [`de3fc7a`](https://github.com/IntraverseGame/se-client-kit/commit/de3fc7aa446000afe1cbbf15a08a986229deca73) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Sync the Snapshot schema `se.snapshot/2` to the version whose steps carry every
  loser of a played step. The schema adds the optional
  `config.steps[].losingIndices`, at least one integer of at least 0, under the
  same rules as `losingIndex`: never on `idle` or `starting`, and on `active` and
  `resolving` only on a step with `selectedIndex`. `losingIndex` stays, and the
  backend sends it only on a step with exactly one loser. The generated
  `snapshot-v2` types carry the member, and the test-only entry adds 8
  `se.snapshot/2` vectors (3 valid, 5 invalid). No released vector changes, and
  the Play API document is not synced here.

## 0.2.0

### Minor Changes

- [#373](https://github.com/IntraverseGame/se-client-kit/pull/373) [`3e2863f`](https://github.com/IntraverseGame/se-client-kit/commit/3e2863f36891e80c7104921051ac3627115d519a) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Sync the Snapshot schema `se.snapshot/2` to the version whose `context` carries
  the operator's autoplay rule. The schema adds the optional `context.autoplay`, an
  `AutoplayPolicy` of `counts` (1 to 8 round counts, each an integer from 1 to
  1000), `minIntervalMs` (0 to 600000), and `requireLossLimit`; absent is off, and
  no member is an amount of money. The generated `snapshot-v2` types carry it, the
  runtime entry exports the `AutoplayPolicy` type, and the test-only entry adds 15
  `se.snapshot/2` vectors (4 valid, 11 invalid). No released vector changes, and
  the Play API document is not synced here.

- [#391](https://github.com/IntraverseGame/se-client-kit/pull/391) [`a80636b`](https://github.com/IntraverseGame/se-client-kit/commit/a80636bc590d4e8308722564266db79ea264367c) Thanks [@mimshins](https://github.com/mimshins)! - Export each Snapshot schema without its annotations, for validation:
  `snapshotValidationSchema` (`se.snapshot/1`) and `snapshotValidationSchemaV2`
  (`se.snapshot/2`), generated from the vendored documents with every `title`,
  `description`, `$comment`, and `examples` removed, which never change a result.
  `snapshotSchema` and `snapshotSchemaV2` still export the documents as vendored.
  The `snapshot` validators read `snapshotValidationSchemaV2`, so a bundle carries
  the schema's rules without its prose (about 5 KB less after gzip); every value
  gets the same result and the same issues as before.

## 0.1.2

### Patch Changes

- [#367](https://github.com/IntraverseGame/se-client-kit/pull/367) [`02f5591`](https://github.com/IntraverseGame/se-client-kit/commit/02f55915a0dc448e699efa38ee348ea9c3a82bc1) Thanks [@mimshins](https://github.com/mimshins)! - The first published release. 0.1.1 was never published: the release stopped
  before npm, on the release dry run of the bump merge (no pending changeset) and
  on a workflow test that still forbade passing secrets to the production checks.

## 0.1.1

### Patch Changes

- [#365](https://github.com/IntraverseGame/se-client-kit/pull/365) [`f4ef2f7`](https://github.com/IntraverseGame/se-client-kit/commit/f4ef2f7b75b0621fa10d70c1407040d9e3fbbbd2) Thanks [@mimshins](https://github.com/mimshins)! - The first published release. 0.1.0 was never published: the release stopped
  before npm because its production checks could not read their settings.

## 0.1.0

### Minor Changes

- [#176](https://github.com/IntraverseGame/se-client-kit/pull/176) [`ee8ffe0`](https://github.com/IntraverseGame/se-client-kit/commit/ee8ffe07ed3c9ca7969ff442cc3f47f6029b0f9e) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Snapshot schema `se.snapshot/1` and the Snapshot vectors to the
  version with a book round's status flow ([#146](https://github.com/IntraverseGame/se-client-kit/issues/146)). The schema refuses a `playback`
  Snapshot whose `status` is `active`, `resolving`, or `canceled`: a book round
  shows `idle`, `starting` (no `proofs`, then `randomnessProof` once bound), then
  `won` or `lost`. Its descriptions also state that a session keeps one
  `presentation`, `config.kind`, and `config.model`; the generated types change
  only in those descriptions. The test-only entry adds one book round of one
  session, the valid vectors `book-lifecycle-idle` (with `config.rtp`),
  `book-lifecycle-starting-funded`, `book-lifecycle-starting-bound`, and
  `book-lifecycle-lost`, and the invalid vectors `book-status-active`,
  `book-status-resolving`, and `book-status-canceled`. The valid vector
  `book-playback-resolving-placeholder`, which the new schema refuses, is
  removed: a pre-release change of a vendored vector, made at its source, which
  replaced it with the `invalid/book-status-*` vectors. The vectors are then
  synced to the backend's follow-up: `book-lifecycle-won`, the same round's
  `won` ending (payout 200), is added; `invalid/blindness-draw-before-resolution`,
  `invalid/blindness-draw-on-canceled`, and `invalid/create-round-auth-on-book`,
  which the status rule made fail first at `/status`, are removed, and
  `invalid/blindness-draw-before-resolution-starting` and
  `invalid/create-round-auth-on-book-starting` replace two of them with one
  failure each.
  
  The Play API document `/play/v1` and the verify API document `/verify/v1` are
  synced too. `PlayApiComponents` gains `BookRtp` and the optional
  `rtp` of `BookConfig`; the Play document's descriptions state the book status
  flow, the one presentation per session, and that `INSUFFICIENT_FUNDS`,
  `LIMIT_EXCEEDED`, and `PLAYER_RESTRICTED` (422) name a book round's refused
  debit. `PlayApiComponents` also gains the optional `gamePath` of
  `RedeemResponse` (the path of the game's page on `gameOrigin`; absent reads as
  `/`). `VerifyApiComponents` gains the optional `book` of `RoundVerification`
  (`BookVerification`) and `draw` of `Recomputation` (`DrawnRow`). No public type
  name is added.

- [#205](https://github.com/IntraverseGame/se-client-kit/pull/205) [`9ee2895`](https://github.com/IntraverseGame/se-client-kit/commit/9ee2895f616e11769018d4dcc3d0209a88ac0da0) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Snapshot schema `se.snapshot/1` and the Play API document `/play/v1`
  to the version with the Snapshot's top-level `cashOutValue`: an optional
  `Amount`, computed by the server, that says what cashing out now would credit,
  allowed on an `active` round of the `steps` presentation after its first step
  only. The generated `Snapshot` and `PlayApiComponents` types gain
  `cashOutValue`; no public type name is added (the generator's copy of `Amount`
  for it, `Amount2`, is not exported). `@intraverse/se-client-snapshot` validates
  against the synced schema, so it now accepts the field there and refuses it on
  every other status, at step 0, and on the `playback` presentation. The test-only
  entry adds the valid Snapshot vectors `cashorcrash-active-cash-out-value`,
  `cashorcrash-active-cash-out-value-row2`, and
  `cashorcrash-active-cash-out-value-free-bet`, and the invalid ones
  `cash-out-value-on-idle`, `cash-out-value-on-starting`,
  `cash-out-value-on-resolving`, `cash-out-value-on-won`,
  `cash-out-value-on-lost`, `cash-out-value-on-canceled`,
  `cash-out-value-on-playback`, `cash-out-value-on-step-0`, and
  `cash-out-value-value-number`. No vendored vector changed.

- [#149](https://github.com/IntraverseGame/se-client-kit/pull/149) [`2b1a982`](https://github.com/IntraverseGame/se-client-kit/commit/2b1a982e8827bdbd88749d64340ef33ca934dfa0) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Snapshot vectors and the Snapshot schema `se.snapshot/1` to the
  version with the Cash or Crash cash-out vectors. The test-only entry adds one
  Cash or Crash `[3,3,4]` round played to a cash-out on one signed chain: the
  valid Snapshot vectors `cashorcrash-cash-out-active-step0`,
  `cashorcrash-cash-out-active-step1`, `cashorcrash-cash-out-resolving`, and
  `cashorcrash-cash-out-won` (payout 145), the typed-data vectors
  `cashorcrash-pick` and `cashorcrash-cash-out`, and the signed-action vector
  `cashorcrash-cash-out`, a `PlayerCashOut` signed with the same public test key
  as `coinflip-cancel`. The schema gains an optional `rtp` on a book game's
  `config` (`fraction`, the exact return to player as a reduced fraction of 1,
  and `decimal`, a display value rounded down to 4 places); the generated
  `BookConfig` type carries it, the new `BookRtp` type is exported, and `@intraverse/se-client-snapshot` validates it
  as the schema says. The test-only entry adds the valid vector
  `book-playback-won-rtp` and the invalid ones `book-rtp-decimal-above-one`,
  `book-rtp-decimal-missing`, `book-rtp-decimal-number`,
  `book-rtp-decimal-two-places`, and `book-rtp-fraction-decimal`. No vendored
  vector changed.

- [#59](https://github.com/IntraverseGame/se-client-kit/pull/59) [`4826f4a`](https://github.com/IntraverseGame/se-client-kit/commit/4826f4a61959f9f02511f9be339956f3e5259e0f) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Play API document `/play/v1`: the launch-code redeem answer
  (`RedeemResponse`) now has a required `gameOrigin`, the origin to frame the game
  at, of 1 to 267 characters, and the generated `PlayApiComponents` and
  `PlayApiOperations` types carry it. `redeemLaunchCode` returns `gameOrigin` and
  throws a `ProtocolError` for an answer without it, or with one that is empty or
  longer than 267 characters. The test-only entry of `contracts` adds the
  `signed-action` Snapshot vectors (`snapshotVectors.signedAction`): a PlayerCancel
  signed by an independent signer, with its EIP-712 message, hashes, and
  signature.

- [#257](https://github.com/IntraverseGame/se-client-kit/pull/257) [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583) Thanks [@mimshins](https://github.com/mimshins)! - Add the key-delegation contract `key-delegation/v1` and sync the Play API
  document, the verify API document, and the Snapshot schema to the version that
  carries it. The runtime entry adds `keyDelegationNotices`, the published list
  of consent texts a wallet may sign, as data of unknown shape (read it with
  `@intraverse/se-client-signing`'s `readKeyDelegationNotices`); it holds one
  notice today, `en-draft-1`, with status `pending`. The Snapshot schema's
  `FairnessContext` gains the optional `keyDelegation` (exported as the type
  `SnapshotKeyDelegation`, with its domain as `KeyDelegationDomain`), a `book`
  round carries none, and the closed `ErrorCode` list gains
  `KEY_DELEGATION_INVALID`, `KEY_DELEGATION_EXPIRED`, and
  `KEY_DELEGATION_NOTICE_UNKNOWN`. The Play API document's `StartRoundRequest`
  gains the optional `keyDelegation` (`KeyDelegationRequest`, in
  `PlayApiComponents`), and the verify API document's `RoundVerification` gains
  the optional `keyDelegation` (`KeyDelegationEvidence`, in
  `VerifyApiComponents`) and the check `key_delegation`; no other public type
  name is added. The documents also bring description-only changes: the bets
  `suggestedBets` offers, and the entropy fields' reading on Solana. The
  test-only entry adds `keyDelegationVectors` (`v1`: one accepted and eight
  refused delegations) and the Snapshot vectors
  `valid/coinflip-active-key-delegation` and
  `invalid/key-delegation-domain-with-chain`, `-empty`, `-missing-notice`,
  `-null`, `-on-book`, `-signature-uppercase`, and `-unknown-field`. No vendored
  vector changed.

- [#36](https://github.com/IntraverseGame/se-client-kit/pull/36) [`1a33fea`](https://github.com/IntraverseGame/se-client-kit/commit/1a33feaea15981a4db587150c7eaca46573f77db) Thanks [@mimshins](https://github.com/mimshins)! - The Play API document (`/play/v1`) is vendored, and its generated types are
  public: `PlayApiPaths`, `PlayApiOperations`, `PlayApiComponents`, and
  `PlayApiOperationRoutes`. The
  Snapshot schema `se.snapshot/1` is synced to the version with
  `proofs.createRoundAuth` (required on a config Snapshot that carries `proofs`,
  a one-time pre-release exception to additive-only) and
  `proofs.fairnessProof.readyHash`, and `UNAVAILABLE` may now carry
  `retryable: false`. New public types: `Address`, `CreateRoundAuth`, `NewRound`,
  `RegistryDomain`, `Signature65`, `Uint128`, and `Uint256`.

- [#128](https://github.com/IntraverseGame/se-client-kit/pull/128) [`c03c309`](https://github.com/IntraverseGame/se-client-kit/commit/c03c309c4f2b20b8b423a86708f5ed2f418ff106) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Play API document (`/play/v1`) to the version that adds
  `GET /play/v1/grants` (`listGrants`, with the `GrantList`, `PlayGrant` and
  `GrantId` schemas) and an optional `grantId` on the `rounds:start` request, and
  that answers a move or a cash-out with a wrong `sequence` or `previous` as 409
  `STALE_ACTION` instead of 400 `INVALID_ARGUMENT` (a cancel still answers 400).
  The generated types gain the new operation and schemas, and `PLAY_ROUTES` in
  `play-client` lists the `listGrants` route. The shell already resynchronizes
  after either code. No behavior change for the Wrapper.

- [#362](https://github.com/IntraverseGame/se-client-kit/pull/362) [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb) Thanks [@mimshins](https://github.com/mimshins)! - Vendor the player-seeded start's contracts: the Snapshot schema `se.snapshot/2`
  as `snapshotSchemaV2` with its generated types, and, on the test-only entry, its
  vectors (`snapshotV2Vectors`), `round-commitment/v1` (`roundCommitmentVectors`),
  and `player-start/v2` with its receipt vectors (`playerStartVectors.v2`). The
  Play API document gains the sessionless `submitPlayerStart` operation. The
  backend's `se.snapshot/1` schema gained two retryable problem codes,
  `PREVIOUS_ROUND_SETTLING` and `RECORDS_BEHIND`, additively (the vendored copy
  follows it); no other released schema or vector changes.

- [#89](https://github.com/IntraverseGame/se-client-kit/pull/89) [`010c2ff`](https://github.com/IntraverseGame/se-client-kit/commit/010c2ffe69c2ea66c4a947ae9947dca8e6580467) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Sync the signing vectors of the contracts repository's release `1.0.0`
  (`test/vectors/signing.json`). The test-only entry (`signingVectors`) adds a
  `PlayerCancel` entry in `types`, `payoutTerms` (six named terms with their
  hashes), and `closes` (nine full rounds, one per way a round ends, each ending
  in `closed`, or in `canceled` for the player's cancel). The older fields are
  unchanged.

- [#77](https://github.com/IntraverseGame/se-client-kit/pull/77) [`da6b4b0`](https://github.com/IntraverseGame/se-client-kit/commit/da6b4b0bc3a88c547ab549376ccc778dd18c8f38) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Snapshot schema `se.snapshot/1` and the Play API document `/play/v1`
  to the version with the Snapshot's top-level `payout`: an optional `Amount`,
  computed by the server, that a `won` or `lost` round carries (0 when nothing is
  credited) and that `idle`, `starting`, `active`, `resolving`, and `canceled`
  never carry. The generated `Snapshot` and `PlayApiComponents` types gain
  `payout`; no public type name is added (the generator's copy of `Amount` for
  `payout`, `Amount1`, is not exported). `@intraverse/se-client-snapshot`
  validates against the synced schema: `payout` is accepted on `won` and `lost`
  and refused on every other status. The test-only entry of `contracts` adds the
  valid Snapshot vectors `coinflip-won-payout`, `coinflip-lost-payout-zero`,
  `cashorcrash-won-cashout-payout`, `cashorcrash-won-expired-payout`,
  `steps-lost-expired-payout`, and `book-playback-won-payout`, and the invalid
  ones `payout-on-idle`, `payout-on-starting`, `payout-on-active`,
  `payout-on-resolving`, `payout-on-canceled`, and `payout-value-number`.

- [#321](https://github.com/IntraverseGame/se-client-kit/pull/321) [`410d0be`](https://github.com/IntraverseGame/se-client-kit/commit/410d0bee7eaa92d450dc7bd37353b4a721fa4f3d) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Snapshot schema `se.snapshot/1` and the Snapshot vectors to the
  version that carries a book round's signed start (RFC-008). The Snapshot gains
  the optional `start` (`BookStart`: `secretHash`, the reserved `stake`, the
  engine's `fallback` slot and blockhash as `BookStartFallback`, the deadline
  `expiresAt`, and the engine's `issued` signature), allowed only on a `starting`
  `playback` Snapshot of a `book` round, and the optional `startReceipt`
  (`StartReceipt`: `startHash` and `signature`), which `PlayProblem` may carry
  too; the closed `ErrorCode` list gains `SECOND_START`. The runtime entry
  exports `BookStart`, `BookStartFallback`, and `StartReceipt`. The test-only
  entry adds the valid vectors `book-signed-start-awaiting` and
  `book-signed-start-receipt` and the invalid vectors `book-signed-start-on-won`
  and `book-signed-start-stake-missing`. No vendored vector changed. The Play API
  document is not synced yet.

- [#110](https://github.com/IntraverseGame/se-client-kit/pull/110) [`be31360`](https://github.com/IntraverseGame/se-client-kit/commit/be31360a3a2d861972e6dcc91da0782593bca499) Thanks [@mimshins](https://github.com/mimshins)! - The verify API document (`/verify/v1`, `GET /verify/v1/rounds/{roundId}`) is
  vendored, and its generated types are public: `VerifyApiPaths`,
  `VerifyApiOperations`, `VerifyApiComponents`, and `VerifyApiOperationRoutes`.

- [#187](https://github.com/IntraverseGame/se-client-kit/pull/187) [`794a3d3`](https://github.com/IntraverseGame/se-client-kit/commit/794a3d319f411c716a3e47cca0067830e7db995f) Thanks [@mimshins](https://github.com/mimshins)! - Sync the verify API document (`/verify/v1`) to the version where `Game.terms`
  is optional: it is set for a config-model round and absent exactly when the
  answer carries `book`. `PayoutTerms` is unchanged. In `VerifyApiComponents`,
  `Game.terms` becomes optional and `Game` gains a description; no public type
  name is added.

- [#226](https://github.com/IntraverseGame/se-client-kit/pull/226) [`41ff781`](https://github.com/IntraverseGame/se-client-kit/commit/41ff78104af0d1bd12e7a95f473d2f7da00e1cc1) Thanks [@mimshins](https://github.com/mimshins)! - Sync the verify API document (`/verify/v1`) to the version whose
  `BookVerification` carries the mode's table: the optional `table` lists every
  row in table order, at most 250,000 (a larger table answers its commitments
  only), each a `BookTableRow` of `id`, `weight`, and `multiplierMilli`, base-10
  strings. Its `kernel.vectorSets` example appends
  `kernel/public/v1/book-table-commitment`. In `VerifyApiComponents`,
  `BookVerification` gains `table` and the schemas gain `BookTableRow`; no public
  type name is added. The test-only entry adds the fairness kernel's public set
  `kernel/public/v1/book-table-commitment` (`kernelVectors.v1`, 9 vectors: a book
  table's leaves, Merkle root, entry count, and total weight); the eight earlier
  sets are unchanged.

- [#305](https://github.com/IntraverseGame/se-client-kit/pull/305) [`5d7ab1c`](https://github.com/IntraverseGame/se-client-kit/commit/5d7ab1ca75f4f3c1ffa6e728759f02628d901162) Thanks [@mimshins](https://github.com/mimshins)! - Sync the verify API document (`/verify/v1`) to the version that states what a
  signed action's `path` means and carries a closing-rules sentence in a round's `status`, and
  that carries the optional `closeAuthorization` (the engine's signed statement of
  a round's close) and the optional fields of a signed-start book round
  (`signedStart`, `receivedStarts`, `startRefusal`, the `startHash` request
  parameter, `book.actionKey`, `book.resultHash`, `book.createdHash`,
  `book.registry`, and the `received_starts` check name). The check names are now
  an extensible enumeration, so the generated `Check.name` is a `string`. The
  test-only entry adds `verifyBodies` (five recorded steps rounds, `verify/v1/<case>`)
  and the kernel set `kernel/public/v1/steps-payout` (as `kernelVectors.v1`).

- [#40](https://github.com/IntraverseGame/se-client-kit/pull/40) [`1fc8e5f`](https://github.com/IntraverseGame/se-client-kit/commit/1fc8e5f1f26c9596b088227205f02c6a492c75e9) Thanks [@mimshins](https://github.com/mimshins)! - Add `cancelRound` (`POST /play/v1/rounds:cancel`), which passes a signed
  `PlayerCancel` in a `RoundActionRequest` body and answers the round's Snapshot
  as `unknown`. It is never repeated (retry class `never`): a cancel is not
  answered from a log as a repeated move is, so after a lost response or a `503`
  the caller reads the Snapshot before it sends the cancel again. The vendored
  Play API document now has the `cancelRound` operation, and its generated types
  and `PlayApiOperationRoutes` include it.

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

- [#50](https://github.com/IntraverseGame/se-client-kit/pull/50) [`02012a7`](https://github.com/IntraverseGame/se-client-kit/commit/02012a7f8a02e813d90ce1b6503f6575ed470da8) Thanks [@mimshins](https://github.com/mimshins)! - Add `encodeTypedData`, with the types `TypedDataFields` and `TypedDataKind`:
  the canonical bytes of a move's, a cash-out's, or a cancel's typed data
  (`ActionTypedData`), which a signed action sends as `typedData` in base64. The
  fields are written in number order and an empty path is left out; an unknown
  kind, an empty action, an action with a lone surrogate, a path entry outside
  `uint8`, a cancel with a path, a
  sequence of 0 or outside `uint32`, and a `previous` that is not 32 bytes are
  refused with `invalid-input`, whose fixed message is now "a value does not fit
  its field type". The
  backend's `typed-data` Snapshot vectors are vendored in `contracts` (test-only
  entry, `snapshotVectors.typedData`) and replay byte for byte.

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

- [#177](https://github.com/IntraverseGame/se-client-kit/pull/177) [`f2b3690`](https://github.com/IntraverseGame/se-client-kit/commit/f2b369010acc61ed932c2328ce5056dd356886b0) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Snapshot schema `se.snapshot/1` and the Snapshot vectors to the
  version in which every invalid vector breaks only its own rule. The schema's
  `idle` rule rejects `proofs` at `/proofs` only, no longer also at the document
  itself; validity is unchanged, so an idle Snapshot with `proofs` is still
  refused, and a validator that reports every issue now reports one fewer for it.
  In the test-only entry, the invalid vector
  `presentation-playback-with-config-model` (a config round at `resolving`, which
  also failed at `/status` and `/proofs`) is removed and
  `presentation-playback-with-config-model-starting` (the same rule on a
  `starting` round, failing only at `/model`) is added: a pre-release change of a
  vendored vector, made at its source. No other vector changed, and the generated
  types did not change.

- [#327](https://github.com/IntraverseGame/se-client-kit/pull/327) [`ce21e62`](https://github.com/IntraverseGame/se-client-kit/commit/ce21e62f8b508993fe5aa03081bd8082a17d7d3e) Thanks [@mimshins](https://github.com/mimshins)! - The test-only entry adds the kernel set `kernel/public/v1/book-seed` (as
  `kernelVectors.v1["book-seed"]`): the seed of a signed-start book round,
  `SHA-256("RFC021/seed/v1" || roundId || blockhash || secret || clientSeed)`.

- [#180](https://github.com/IntraverseGame/se-client-kit/pull/180) [`0d964fa`](https://github.com/IntraverseGame/se-client-kit/commit/0d964fad42c890611989e759f8ecff20bc9fcc42) Thanks [@mimshins](https://github.com/mimshins)! - Vendor four more public vector sets of the SuperEngine fairness kernel,
  kernelVersion 1, on the test-only entry (`kernelVectors.v1`):
  `round-secret-hash`, `coin-flip-payout`, `weighted-draw`, and `book-draw`. The
  four earlier sets are unchanged. Sync the verify API document (`/verify/v1`) to
  the version whose `kernel.vectorSets` example lists all eight sets; no schema
  change, and the generated types differ only in that doc comment.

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

- [#152](https://github.com/IntraverseGame/se-client-kit/pull/152) [`c6162ca`](https://github.com/IntraverseGame/se-client-kit/commit/c6162ca4a4c771ae5de67c67d56b810e71ab0fd5) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Snapshot vectors `se.snapshot/1` to the version with a Cash or Crash
  round won on its last row. The test-only entry adds one Cash or Crash `[3,3,4]`
  round played through its last row on one signed chain: the valid Snapshot
  vectors `cashorcrash-last-row-active-step0`, `cashorcrash-last-row-active-step1`,
  `cashorcrash-last-row-active-step2`, and `cashorcrash-last-row-won` (payout
  289), and the typed-data vectors `cashorcrash-last-row-pick-row0`,
  `cashorcrash-last-row-pick-row1`, and `cashorcrash-last-row-pick-row2`, each
  pick's `previous` the struct hash of the one before it. The round ends `won` on
  its last pick, so no cash-out or signed-action vector follows it. The schema,
  the Play API document, and the generated types did not change, and no vendored
  vector changed.

- [#323](https://github.com/IntraverseGame/se-client-kit/pull/323) [`52256a4`](https://github.com/IntraverseGame/se-client-kit/commit/52256a43040c763af242e4d297c0013463e09497) Thanks [@mimshins](https://github.com/mimshins)! - Vendor the backend's signed-start vectors on the test-only entry, as
  `playerStartVectors.v1`: `vectors` (the `player-start/v1 vectors`, one signed
  `PlayerStart` with its hashes) and `start-receipts` (the
  `player-start/v1 receipt vectors`, the engine's `StartIssued` and
  `StartReceived`). No released vector changes.

- [#60](https://github.com/IntraverseGame/se-client-kit/pull/60) [`c915675`](https://github.com/IntraverseGame/se-client-kit/commit/c915675038470fc5d3519a945f1771d5c9020bb4) Thanks [@mimshins](https://github.com/mimshins)! - Sync the Play API document `/play/v1`: the cancel's description now says that
  `canceled` is final, that a cancel the engine has not answered yet is answered
  `resolving` (read the Snapshot again), and that a cancel of a round still
  `resolving` is `FAILED_PRECONDITION`. No schema, field, or status changed; the
  generated types change only in their doc comments. The test-only entry of
  `contracts` adds the valid Snapshot vector
  `snapshotVectors.valid["coinflip-resolving-cancel"]`: a Coin Flip round whose
  cancel is waiting for the engine's answer. The doc comment of `play-client`'s
  `cancelRound` now lists these answers; its behaviour is unchanged.

- [#345](https://github.com/IntraverseGame/se-client-kit/pull/345) [`9933177`](https://github.com/IntraverseGame/se-client-kit/commit/993317707617228d50b85812267af43bf0a42c20) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Vendor the backend's two Solana `signature/` Snapshot vectors on the test-only
  entry: `create-round-auth-accept-solana` (a round on Solana cluster 101,
  accepted) and `create-round-auth-entropy-chain-id-solana` (the same round naming
  cluster 102, refused as `cross-field`). No released vector changes.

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

- [#126](https://github.com/IntraverseGame/se-client-kit/pull/126) [`1b4fb2f`](https://github.com/IntraverseGame/se-client-kit/commit/1b4fb2f1544591b287b00214b7387c8a4cfe0a13) Thanks [@mimshins](https://github.com/mimshins)! - Sync the verify API document (`/verify/v1`) to the version with a clearer
  description of the round's `payout` (the game's payout, the value the
  recomputation reproduces) and a fuller `kernel.vectorSets` example that lists
  the `shuffle-draw` set. No schema change: the generated types differ only in a
  doc comment.

- [#285](https://github.com/IntraverseGame/se-client-kit/pull/285) [`4669f80`](https://github.com/IntraverseGame/se-client-kit/commit/4669f806445934927bcf65fe151185ff4c7449bc) Thanks [@mimshins](https://github.com/mimshins)! - Sync the verify API document (`/verify/v1`) to the version whose `Entropy`
  description says the height is the block on an EVM chain or the slot on Solana.
  No schema change: the generated types differ only in that doc comment.

- [#315](https://github.com/IntraverseGame/se-client-kit/pull/315) [`42e1487`](https://github.com/IntraverseGame/se-client-kit/commit/42e148786db96bffb575651710a99dcb048d0765) Thanks [@mimshins](https://github.com/mimshins)! - Sync the verify API document (`/verify/v1`) to the version whose
  `RoundVerification.status` description names the four `book-draw` vectors
  (`payout-zero-multiplier`, `payout-floor-to-zero`, `payout-bet-max`,
  `payout-multiplier-max`) that pin the won or lost multipliers and their
  payouts. Only that doc comment of the generated `verify.ts` changes; no type,
  field, or vector changes.
