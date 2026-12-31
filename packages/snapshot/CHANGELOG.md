# @intraverse/se-client-snapshot

## 0.3.2

### Patch Changes

- Updated dependencies [[`3bc06b4`](https://github.com/IntraverseGame/se-client-kit/commit/3bc06b4e4c6979f137e5d6a3e816488aafdc754c), [`7006134`](https://github.com/IntraverseGame/se-client-kit/commit/700613474724bd217097e16adf3c9fb6a1736e9e), [`02f5426`](https://github.com/IntraverseGame/se-client-kit/commit/02f5426020cf1017539b96a1d757b970a7d31cd4), [`1c4c48b`](https://github.com/IntraverseGame/se-client-kit/commit/1c4c48b0e0a1796bf9e3f7edc810df5c6da271e9)]:
  - @intraverse/se-client-contracts@0.5.0

## 0.3.1

### Patch Changes

- Updated dependencies [[`a9714b5`](https://github.com/IntraverseGame/se-client-kit/commit/a9714b5d6a9d27f483b0532108030c2b01b171c6), [`c14e16a`](https://github.com/IntraverseGame/se-client-kit/commit/c14e16a42781d50ce50c14828038dd4f086d3e2b)]:
  - @intraverse/se-client-contracts@0.4.0

## 0.3.0

### Minor Changes

- [#401](https://github.com/IntraverseGame/se-client-kit/pull/401) [`de3fc7a`](https://github.com/IntraverseGame/se-client-kit/commit/de3fc7aa446000afe1cbbf15a08a986229deca73) Thanks [@amirosein-union](https://github.com/amirosein-union)! - `validateSnapshotV2` accepts a step's `losingIndices` (every loser of a played
  step) where the synced `se.snapshot/2` schema allows it, and refuses it where
  the schema does not. `checkSnapshotBounds` checks the new member too: each item
  a safe integer, and at most `MAX_OPTION_COUNT` items.

### Patch Changes

- Updated dependencies [[`de3fc7a`](https://github.com/IntraverseGame/se-client-kit/commit/de3fc7aa446000afe1cbbf15a08a986229deca73)]:
  - @intraverse/se-client-contracts@0.3.0

## 0.2.0

### Minor Changes

- [#376](https://github.com/IntraverseGame/se-client-kit/pull/376) [`a4e9769`](https://github.com/IntraverseGame/se-client-kit/commit/a4e9769c288cd841140e8d9de90d53c7a47e7fe3) Thanks [@amirosein-union](https://github.com/amirosein-union)! - A book round's next bet unlocks as soon as the start's answer arrives (W-86),
  instead of waiting for the Snapshot read after it. The snapshot package adds
  `validateStartResult`, which checks the answer's `draw` and `payout` against
  the vendored schema. When the receipt accepted the start and both validate, the
  shell resolves the start at once: `RoundState.over` is true and
  `RoundState.result` gives `won` or `lost` (from the payout) with the answer's
  payout. The answer carries no balance and none is derived, so the Wrapper shows
  the balance as updating until the read lands. The shell now reads the Snapshot
  itself in the background, with W-35's backoff, until the round shows `won` or
  `lost`. Those answers reach the UI through `onChange` with the new source
  `read`. The shell then runs W-87's checks, including a new agreement check:
  a payout value, payout currency, or draw index that differs from the answer
  fails the round (`SeededFailure` `agreement`, W-88). If the answer lacks either
  member, does not validate, or the receipt did not accept the start, the round
  waits for the read as before. Autoplay goes on from the shell's own `over()`,
  and sees the shell's own reads. A result that comes after a late commitment
  is told to the UI at once. Once the next bet made another round current, the
  earlier round's read is not repeated, a read in flight no longer lets a second
  start through, and a failed agreement check still shows the failed-round state
  for that round.

### Patch Changes

- [#391](https://github.com/IntraverseGame/se-client-kit/pull/391) [`a80636b`](https://github.com/IntraverseGame/se-client-kit/commit/a80636bc590d4e8308722564266db79ea264367c) Thanks [@mimshins](https://github.com/mimshins)! - Export each Snapshot schema without its annotations, for validation:
  `snapshotValidationSchema` (`se.snapshot/1`) and `snapshotValidationSchemaV2`
  (`se.snapshot/2`), generated from the vendored documents with every `title`,
  `description`, `$comment`, and `examples` removed, which never change a result.
  `snapshotSchema` and `snapshotSchemaV2` still export the documents as vendored.
  The `snapshot` validators read `snapshotValidationSchemaV2`, so a bundle carries
  the schema's rules without its prose (about 5 KB less after gzip); every value
  gets the same result and the same issues as before.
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

- [#176](https://github.com/IntraverseGame/se-client-kit/pull/176) [`ee8ffe0`](https://github.com/IntraverseGame/se-client-kit/commit/ee8ffe07ed3c9ca7969ff442cc3f47f6029b0f9e) Thanks [@mimshins](https://github.com/mimshins)! - `validateSnapshot` and `validatePlayProblem` follow the synced `se.snapshot/1`
  schema: a `playback` (book) Snapshot at `active`, `resolving`, or `canceled`,
  on its own or embedded in a typed error, is now refused, with its first issue
  at `/status` (`/snapshot/status` in a typed error). A `steps` Snapshot at those
  statuses is validated as before. The validator's code is unchanged; the rule is
  the schema's.

- [#307](https://github.com/IntraverseGame/se-client-kit/pull/307) [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55) Thanks [@mimshins](https://github.com/mimshins)! - Add `checkSnapshotBounds` and `checkPlayProblemBounds`, consumer-side sanity
  bounds for a validated value: safe integers for `version`, `step`, the step,
  draw, and event indexes, and `blockNumber`; an `optionCount` of at most 256; no
  userinfo in a URL; the events' `data` within 32 levels and 10 000 values; and
  caps on a Play API error's text. The validators are unchanged.

- [#185](https://github.com/IntraverseGame/se-client-kit/pull/185) [`1744d94`](https://github.com/IntraverseGame/se-client-kit/commit/1744d946b040f43949812f2f945772768449c09b) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The per-status types of a validated Snapshot carry `cashOutValue`, a field of
  the Snapshot schema `se.snapshot/1` in `@intraverse/se-client-contracts`: on
  `active` an optional `Amount`, the server's quote of what cashing out now
  credits (served on an `active` steps round after its first step), and
  `cashOutValue?: never` on `idle`, `starting`, `resolving`, `won`, `lost`,
  `canceled`, and the `playback` presentation, as the schema allows it on `active`
  only. The validator accepts the field where the schema allows it.

- [#257](https://github.com/IntraverseGame/se-client-kit/pull/257) [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583) Thanks [@mimshins](https://github.com/mimshins)! - The validator follows the synced Snapshot schema `se.snapshot/1` in
  `@intraverse/se-client-contracts`: it accepts the optional
  `proofs.keyDelegation` (in the schema's `FairnessContext`) on a config round, a
  closed object whose hex values are lowercase, refused on a `book` round and
  never `null` or empty; and it accepts a Play API problem whose `code` is
  `KEY_DELEGATION_INVALID`, `KEY_DELEGATION_EXPIRED`, or
  `KEY_DELEGATION_NOTICE_UNKNOWN`, which it refused before.

- [#362](https://github.com/IntraverseGame/se-client-kit/pull/362) [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb) Thanks [@mimshins](https://github.com/mimshins)! - Add the validator for `se.snapshot/2` (`validateSnapshotV2`) and the version-
  agnostic `validateAnySnapshot` and `validateAnyPlayProblem`, with the narrowed
  types (`ValidSnapshotV2`, `ValidPlayProblemV2`, and one per status) and the
  helpers `commitmentOf`, `hasCommitment`, `seedHashOf`, `openingRecordOf`,
  `acceptedReceipt`, `isAcceptedStart`, `isNewRound`, and `isNewDrawRound`.
  `validateSnapshot` still accepts `se.snapshot/1` only; the bounds check covers
  both versions. `se.snapshot/1`'s `PlayProblem` codes gain
  `PREVIOUS_ROUND_SETTLING` and `RECORDS_BEHIND` (both retryable), as the
  vendored schema now lists them.

- [#27](https://github.com/IntraverseGame/se-client-kit/pull/27) [`c610fb5`](https://github.com/IntraverseGame/se-client-kit/commit/c610fb5e00c19202e74c047da8624222773b51a2) Thanks [@mimshins](https://github.com/mimshins)! - The first API: `validateSnapshot`, `validatePlayProblem`, and `validateAmountRequest`, a hand-written evaluator over the `se.snapshot/1` keyword profile that never throws and returns location-only issues; `ValidSnapshot` and `ValidPlayProblem`, narrowed by `status` and `code`; `isStepsPresentation` and `isPlaybackPresentation`; and `parseBaseUnits` and `compareAmounts`, which read amounts as `bigint`.

### Patch Changes

- [#177](https://github.com/IntraverseGame/se-client-kit/pull/177) [`f2b3690`](https://github.com/IntraverseGame/se-client-kit/commit/f2b369010acc61ed932c2328ce5056dd356886b0) Thanks [@mimshins](https://github.com/mimshins)! - `validateSnapshot` follows the synced `se.snapshot/1` schema: an idle Snapshot
  with `proofs` now reports its issue at `/proofs` only, no longer also at the
  document. Validity and the first issue are unchanged. The validator's code is
  unchanged; the rule is the schema's.

- [#85](https://github.com/IntraverseGame/se-client-kit/pull/85) [`5640638`](https://github.com/IntraverseGame/se-client-kit/commit/56406380eadf19b5067ec4889e6343010593a0ec) Thanks [@mimshins](https://github.com/mimshins)! - The per-status types of a validated Snapshot now say `payout?: never` on
  `idle`, `starting`, `active`, `resolving`, and `canceled`, as the
  `se.snapshot/1` schema does: `payout` is allowed on `won` and `lost` only. The
  validator is unchanged.
- Updated dependencies [[`ee8ffe0`](https://github.com/IntraverseGame/se-client-kit/commit/ee8ffe07ed3c9ca7969ff442cc3f47f6029b0f9e), [`fa524e6`](https://github.com/IntraverseGame/se-client-kit/commit/fa524e612bffb838f0c67fbbfee86241d0b3a5e1), [`9ee2895`](https://github.com/IntraverseGame/se-client-kit/commit/9ee2895f616e11769018d4dcc3d0209a88ac0da0), [`2b1a982`](https://github.com/IntraverseGame/se-client-kit/commit/2b1a982e8827bdbd88749d64340ef33ca934dfa0), [`4826f4a`](https://github.com/IntraverseGame/se-client-kit/commit/4826f4a61959f9f02511f9be339956f3e5259e0f), [`f2b3690`](https://github.com/IntraverseGame/se-client-kit/commit/f2b369010acc61ed932c2328ce5056dd356886b0), [`ce21e62`](https://github.com/IntraverseGame/se-client-kit/commit/ce21e62f8b508993fe5aa03081bd8082a17d7d3e), [`0d964fa`](https://github.com/IntraverseGame/se-client-kit/commit/0d964fad42c890611989e759f8ecff20bc9fcc42), [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583), [`5478f4c`](https://github.com/IntraverseGame/se-client-kit/commit/5478f4c6db5aca9ee8680454e6e591bbbba3c62a), [`c6162ca`](https://github.com/IntraverseGame/se-client-kit/commit/c6162ca4a4c771ae5de67c67d56b810e71ab0fd5), [`1a33fea`](https://github.com/IntraverseGame/se-client-kit/commit/1a33feaea15981a4db587150c7eaca46573f77db), [`c03c309`](https://github.com/IntraverseGame/se-client-kit/commit/c03c309c4f2b20b8b423a86708f5ed2f418ff106), [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb), [`52256a4`](https://github.com/IntraverseGame/se-client-kit/commit/52256a43040c763af242e4d297c0013463e09497), [`c915675`](https://github.com/IntraverseGame/se-client-kit/commit/c915675038470fc5d3519a945f1771d5c9020bb4), [`010c2ff`](https://github.com/IntraverseGame/se-client-kit/commit/010c2ffe69c2ea66c4a947ae9947dca8e6580467), [`da6b4b0`](https://github.com/IntraverseGame/se-client-kit/commit/da6b4b0bc3a88c547ab549376ccc778dd18c8f38), [`410d0be`](https://github.com/IntraverseGame/se-client-kit/commit/410d0bee7eaa92d450dc7bd37353b4a721fa4f3d), [`9933177`](https://github.com/IntraverseGame/se-client-kit/commit/993317707617228d50b85812267af43bf0a42c20), [`0cbc2e4`](https://github.com/IntraverseGame/se-client-kit/commit/0cbc2e4c852c1bfba2cb6719c1aee953af30476a), [`be31360`](https://github.com/IntraverseGame/se-client-kit/commit/be31360a3a2d861972e6dcc91da0782593bca499), [`794a3d3`](https://github.com/IntraverseGame/se-client-kit/commit/794a3d319f411c716a3e47cca0067830e7db995f), [`41ff781`](https://github.com/IntraverseGame/se-client-kit/commit/41ff78104af0d1bd12e7a95f473d2f7da00e1cc1), [`5d7ab1c`](https://github.com/IntraverseGame/se-client-kit/commit/5d7ab1ca75f4f3c1ffa6e728759f02628d901162), [`1b4fb2f`](https://github.com/IntraverseGame/se-client-kit/commit/1b4fb2f1544591b287b00214b7387c8a4cfe0a13), [`4669f80`](https://github.com/IntraverseGame/se-client-kit/commit/4669f806445934927bcf65fe151185ff4c7449bc), [`42e1487`](https://github.com/IntraverseGame/se-client-kit/commit/42e148786db96bffb575651710a99dcb048d0765), [`1fc8e5f`](https://github.com/IntraverseGame/se-client-kit/commit/1fc8e5f1f26c9596b088227205f02c6a492c75e9), [`8a3d2a3`](https://github.com/IntraverseGame/se-client-kit/commit/8a3d2a3f9cc892cd0f03645609eb3620f50e6843), [`02012a7`](https://github.com/IntraverseGame/se-client-kit/commit/02012a7f8a02e813d90ce1b6503f6575ed470da8)]:
  - @intraverse/se-client-contracts@0.1.0
