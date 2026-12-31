# @intraverse/se-client-signing

## 0.2.0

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

- [#485](https://github.com/IntraverseGame/se-client-kit/pull/485) [`34ecd28`](https://github.com/IntraverseGame/se-client-kit/commit/34ecd281b2f6bd552dea3708a83eaad847e84e0c) Thanks [@mimshins](https://github.com/mimshins)! - `@noble/curves` 2.5.2 and `@noble/hashes` 2.5.1. Signatures and hashes are unchanged; hashing is faster and the Wrapper is about 7.6 KB larger (under 2 KB of it downloaded).

- [#471](https://github.com/IntraverseGame/se-client-kit/pull/471) [`7006134`](https://github.com/IntraverseGame/se-client-kit/commit/700613474724bd217097e16adf3c9fb6a1736e9e) Thanks [@mimshins](https://github.com/mimshins)! - Rebuilt with tsdown 0.23.10: the published files differ in how some numbers are written and in the order and chunk names of type imports. No behavior change.

## 0.1.7

### Patch Changes

- [#468](https://github.com/IntraverseGame/se-client-kit/pull/468) [`b1af44e`](https://github.com/IntraverseGame/se-client-kit/commit/b1af44e05229053b7454ad7708ef06a8fa8f4188) Thanks [@mimshins](https://github.com/mimshins)! - Comments only: stale references are gone from the source, and so from the comments and source maps in `dist/`. No code or type changed.

## 0.1.6

### Patch Changes

- [#419](https://github.com/IntraverseGame/se-client-kit/pull/419) [`641e252`](https://github.com/IntraverseGame/se-client-kit/commit/641e252bd84bf80484e9b70cf0446022243b59d6) Thanks [@mimshins](https://github.com/mimshins)! - The packed manifest no longer lists development dependencies.

## 0.1.5

### Patch Changes

- [#417](https://github.com/IntraverseGame/se-client-kit/pull/417) [`4c95789`](https://github.com/IntraverseGame/se-client-kit/commit/4c957899d67b6af49284accf38a7c0f6ceac454a) Thanks [@mimshins](https://github.com/mimshins)! - No code change. The packed manifest names `@intraverse/se-client-contracts` 0.4.0 as
  a development dependency, so 0.1.4's bytes on npm no longer match the release build.

## 0.1.4

### Patch Changes

- [#407](https://github.com/IntraverseGame/se-client-kit/pull/407) [`f333b54`](https://github.com/IntraverseGame/se-client-kit/commit/f333b54aa4a8e013eceac110b605a2d90e6b2d4e) Thanks [@mimshins](https://github.com/mimshins)! - No code change. The package is published again because its manifest names
  `@intraverse/se-client-contracts` 0.3.0 as a development dependency (packing
  writes the workspace version into it), so its bytes were no longer those of
  0.1.3 on the registry, and the release of 15 Dec 2026 refused to publish over
  them.

## 0.1.3

### Patch Changes

- No code change. The package is published again because its manifest names
  `@intraverse/se-client-contracts` 0.2.0 as a development dependency (packing
  writes the workspace version into it), so its bytes were no longer those of
  0.1.2 on the registry, and the release of 11 Dec 2026 refused to publish
  over them.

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

- [#52](https://github.com/IntraverseGame/se-client-kit/pull/52) [`4b7e5de`](https://github.com/IntraverseGame/se-client-kit/commit/4b7e5deb565564d54022159696da8145ced2db45) Thanks [@mimshins](https://github.com/mimshins)! - The shell's round flows: start (the action key and the bet, nothing signed),
  move and cash-out checked against the shell's own latest validated Snapshot and
  signed once per step, the W-16 resend, and the W-19 resynchronization after a 400
  `INVALID_ARGUMENT` or a 409 `STALE_ACTION`. The transcript state is opened only
  with a settled `T_0`. Every signed action carries `signing`'s
  canonical `encodeTypedData` bytes as its `typedData` (base64, at most 4096
  characters), checked against the vendored `typed-data` vectors; the shell
  refuses to send one whose signed message differs from the encoded one. They
  and the pick use case are internal for
  now. New public API: `createSnapshotReader`, which gives the Wrapper UI
  validated Snapshots and typed Play API errors (`SnapshotRead`,
  `SnapshotReader`, `SnapshotReaderOptions`, and the re-exported `ValidSnapshot`
  and `ValidPlayProblem`), and the `snapshot-rejected` error code.
  
  `signing`: `provisionalGrammar` is replaced by `actionGrammar`, the published
  grammar. `pick(path, tile)` derives the row from the path (`r = len(path) - 1`),
  `cashOut(path)` takes the steps survived, and `cancel()` is added; each returns
  the action text and its path.

- [#26](https://github.com/IntraverseGame/se-client-kit/pull/26) [`20a9e9d`](https://github.com/IntraverseGame/se-client-kit/commit/20a9e9da5bad42e1b521fbc3b29bf6c5e9185adc) Thanks [@mimshins](https://github.com/mimshins)! - First public API: the fixed-type EIP-712 encoder (domain separator, struct
  hashes of `PlayerAction`, `PlayerCashOut`, `CreateRoundAuth`, `MarkReadyAuth`,
  and `CloseRoundAuth`, the `0x1901` digest), canonical secp256k1 signing and
  recovery, key generation from the platform's random source, the transcript
  chain with one signature per sequence, and a provisional action grammar.

- [#91](https://github.com/IntraverseGame/se-client-kit/pull/91) [`bafb147`](https://github.com/IntraverseGame/se-client-kit/commit/bafb147f503a39e22cb8cacd59f59a25205b6ae7) Thanks [@mimshins](https://github.com/mimshins)! - Add `keccak256`, Ethereum's Keccak-256 of raw bytes: a `Uint8Array` in, 32 new
  bytes out, anything else refused with `invalid-input`. It is for callers that
  encode their own input, such as the verify page's StepsDerive under the
  SuperEngine fairness kernel, kernelVersion 1. Its tests check known answers and
  the seeds the kernel's public vectors name as `keccak256` of a text.

- [#257](https://github.com/IntraverseGame/se-client-kit/pull/257) [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583) Thanks [@mimshins](https://github.com/mimshins)! - Add `readKeyDelegationNotices`, which reads the `key-delegation/v1` notices
  list (data of unknown shape, such as `@intraverse/se-client-contracts`'
  `keyDelegationNotices`) and returns its entries, frozen and in the list's
  order, each with its `id`, `text`, `noticeHash`, and `status`. It refuses with
  `invalid-input`, naming no value, anything but version 1 with exactly
  `version` and `notices`; an entry that is not exactly `id`, `text`,
  `keccak256`, and `status`; an `id` off `^[a-z0-9-]{1,64}$`; a text that is
  empty, longer than 512 UTF-8 bytes (stricter than the schemas' 512 code points
  for a notice in a Snapshot or a verify body: the list's limit is the one that
  holds for a listed text), or holds a control or format character, a line or
  paragraph separator, or a lone surrogate; a hash that is not the text's, in
  lowercase; an unknown status; and a repeated `id` or hash. With the types
  `KeyDelegationNotice` and `NoticeStatus`. Choosing a notice by status, or
  looking one up by hash, is the caller's.

- [#231](https://github.com/IntraverseGame/se-client-kit/pull/231) [`5a276b4`](https://github.com/IntraverseGame/se-client-kit/commit/5a276b4b98f6644f41e80e9d8fc44cfb655722ae) Thanks [@prhdm](https://github.com/prhdm)! - Add `KeyDelegation`, the statement a player's wallet signs that an action key
  acts for it in one session, under the chainless domain
  `{ name: "SuperEngine KeyDelegation", version: "1" }`:
  `keyDelegationTypedData` builds the exact `eth_signTypedData_v4` typed data;
  `recoverKeyDelegation` recovers the wallet over the digest computed from the
  notice's hash, after making the wallet's signature canonical (`v` 0 or 1 to 27
  or 28, a high `s` to `n - s` with `v` flipped), and returns that canonical
  signature; `noticeHash` is the Keccak-256 of a notice's exact UTF-8 bytes;
  `sessionIdBytes32` maps a `ses_` session id to `bytes32`; and `sameHex`
  compares two hex values by their bytes. With the types `KeyDelegation`,
  `KeyDelegationMessage`, `KeyDelegationTypedData`, and `RecoveredKeyDelegation`.
  `recoverAddress` is unchanged and still refuses every non-canonical signature.

- [#61](https://github.com/IntraverseGame/se-client-kit/pull/61) [`237c797`](https://github.com/IntraverseGame/se-client-kit/commit/237c797172d5427e6a9d5728ff29c5b3a63157da) Thanks [@mimshins](https://github.com/mimshins)! - Add `hashPlayerCancel`, the struct hash of `PlayerCancel`
  (`(string action,uint8[] path,uint32 sequence,bytes32 round,bytes32 previous)`,
  type hash `0xacaf7a5a…9ce6`). It is pinned by the backend's independent-signer
  `signed-action/coinflip-cancel` vector: the tests reproduce its type hash,
  domain separator, struct hash, digest, and signature bytes, and recover both
  signatures to the test key's address.

- [#362](https://github.com/IntraverseGame/se-client-kit/pull/362) [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb) Thanks [@mimshins](https://github.com/mimshins)! - Add the player-seeded start (`player-start/v2`, `round-commitment/v1`): the
  seed's hashes and mix (`hashPlayerSeed`, `hashRoundSeed`, `hashRoundSecret`,
  `mixPlayerSeed`, `roundSeed`, `typedSeedHex`), the player's start
  (`playerSeedStartDigest`, `hashPlayerSeedStart`, `signPlayerSeedStart`,
  `recoverPlayerSeedStart`, `verifyPlayerSeedStart`), the engine's commitment
  (`roundCommitmentDigest`, `verifyRoundCommitment`, `checkRoundCommitment`) and
  receipt (`hashStartReceipt`, `verifyStartReceipt`), `configTranscriptRoot`,
  `sha256`, and the verify link's evidence fragment (`buildEvidenceFragment`,
  `parseEvidenceFragment`), all replaying the vendored vectors. No released
  function changes.

- [#363](https://github.com/IntraverseGame/se-client-kit/pull/363) [`8a3d2a3`](https://github.com/IntraverseGame/se-client-kit/commit/8a3d2a3f9cc892cd0f03645609eb3620f50e6843) Thanks [@mimshins](https://github.com/mimshins)! - `signing` adds `hashNewRound` (a round's `created`,
  `keccak256(abi.encode(newRound))`), `hashRandomnessTarget`, and `hashReady`
  (`T_0`, `keccak256(abi.encode(created, seedHash))`), with the types
  `NewRound`, `RandomnessTarget`, and `Ready`.

- [#323](https://github.com/IntraverseGame/se-client-kit/pull/323) [`52256a4`](https://github.com/IntraverseGame/se-client-kit/commit/52256a43040c763af242e4d297c0013463e09497) Thanks [@mimshins](https://github.com/mimshins)! - Add the signed start of a book round, under the draw registry's EIP-712 domain
  the caller passes in: `playerStartHash` (a `PlayerStart`'s `startHash`, its
  EIP-712 digest), `signPlayerStart` (signs it with a signer's `sign` and returns
  `{ startHash, signature }`), `recoverPlayerStart` (the address a signature
  recovers to), and `verifyStartIssued` and `verifyStartReceived` (whether the
  engine's `StartIssued` or `StartReceived` signature is the given runtime
  signer's: `false` for any other signer, domain, or message; a malformed value
  or a non-canonical signature throws a `SigningError`). With the types
  `PlayerStart`, `SignedPlayerStart`, `StartIssued`, and `StartReceived`. A
  `PlayerStart`'s `slotSource` is 1 or 2 only, and its `stake` and `slot`, and an
  issuance's `expiresAt` (whole unix seconds), are a `bigint` or a decimal string
  within `uint128` and `uint64`; anything else is `invalid-input`.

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
