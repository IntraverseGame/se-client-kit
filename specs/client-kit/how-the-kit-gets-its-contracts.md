# How the kit gets its contracts

Part of the [Client kit spec](../client-kit.md), section
[Contract](../client-kit.md#contract).

The kit and the backend share **documents**, never code. Each document is copied
into the `contracts` package (`packages/contracts/`) and pinned in its
`contracts.lock.json`, which records, for each file, the source (by name), the
source commit, and the SHA-256 of the content. The kit vendors copies and does
not wait for the backend to publish; no git submodule is used. The backend
publishes the files the kit vendors from it at public locations, with a manifest
of their hashes (rule 3). That publication does not replace the copies: the kit
keeps vendoring them from a pinned commit, reviewed in a pull request, and the
`contracts-drift` job compares the copies with what each environment serves.
Replacing the `contracts` package by a package the backend publishes would touch
no logic package; it is a decision of its own, with an ADR
([ADR-001](../../decisions/ADR-001-toolchain-and-signing.md), decision 5).

| Contract (by name and version)                                                                                                                       | Used by                                                                          | Form in the kit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Play API `/play/v1` and the verify API read (OpenAPI documents)                                                                                  | `play-client`                                                                    | in `contracts`: the Play and verify documents only, never any other surface's document (both documents, synced from the contract's source). Types are generated with a pinned `openapi-typescript` (a development dependency) into committed files in `contracts`; `play-client`'s hand-written thin `fetch` layer sits on them. CI regenerates and fails on a diff.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| The Snapshot schema `se.snapshot/1`, its golden vectors, and the published bundle                                                                    | `snapshot`                                                                       | in `contracts`: the schema, types (runtime entry), and the `valid/`, `invalid/`, `signature/`, `typed-data/`, and `signed-action/` vectors (test-only entry; a `signature/` vector is a valid Snapshot with the verdict of the shell's W-26 checks; a `typed-data/` vector is the fields of a signed action and its canonical `typedData` bytes, which `signing` replays; a `signed-action/` vector is one such action signed by an independent signer, Foundry `cast`, with its EIP-712 message, hashes, digest, public test key, and signature, and a test checks that its `typedData` and message are those of the `typed-data/` vector it names).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| The signing vectors (`test/vectors/signing.json`) and the signed-action spec's vectors                                                               | `signing`                                                                        | in `contracts`: the files, unchanged, on the test-only entry                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| The SuperEngine fairness kernel, kernelVersion 1: its public vector sets                                                                             | the verify page (VT-2)                                                           | in `contracts`: the sets `kernel/public/v1/seed` (Seed and SeedHash), `kernel/public/v1/shuffle-draw` (ShuffleDraw alone, with the rule stated in its description), `kernel/public/v1/steps-derive` (StepsDerive over ShuffleDraw), and `kernel/public/v1/derive` (the step losers along a path), `kernel/public/v1/round-secret-hash` (the round secret's commitment), `kernel/public/v1/coin-flip-payout` (Coin Flip's payout schedule), `kernel/public/v1/weighted-draw` (the draw over a book table's weights), `kernel/public/v1/book-draw` (a book round's draw and payout), and `kernel/public/v1/book-table-commitment` (a book table's leaves, Merkle root, entry count, and total weight), one file each under `vectors/kernel/v1/`, unchanged, on the test-only entry (`kernelVectors.v1`); `kernel/public/v1/steps-payout` (the payout schedule of a steps game of more than one node), `kernel/public/v1/book-seed` (a signed-start book round's seed), and `kernel/public/v1/round-seed` are vendored the same way. `contracts.lock.json` records each set's commit. The verify page replays them against its own derivations ([verify page](../verify-page.md#what-the-page-recomputes-v-12-v-13)); the kit holds no other kernel logic. |
| The recorded verify bodies `verify/v1/<case>`                                                                                                        | the verify page's tests                                                          | in `contracts`: the files `verify/v1/steps-cancel`, `steps-cash-out`, `steps-expired`, `steps-full-depth-win`, `steps-loss`, `batched-config`, and `batched-book`, one file each under `vectors/verify/v1/`, unchanged, on the test-only entry (`verifyBodies.v1`). Each is the verify API's answer for one recorded round, as the backend recorded it on a local test stack: the page's body reader reads all seven, `closeAuthorization` included (absent from the canceled steps round and from the batched two). The `randomness_target` and `onchain_record` checks of the `steps-*` bodies cannot be reproduced against a cluster, so a test uses one only where a check's inputs are in it. The two batched bodies run through the whole page: the contracts' answers of the same recording are test files of the verify page.                                                                                                                                                                                                                                                                                                                                                                                                                   |
| The key-delegation contract `key-delegation/v1`: its notices and their vectors                                                                       | `signing`, `shell`, the signing page, the verify page                            | in `contracts`: the notices (`key-delegation/v1 notices`, `src/schemas/key-delegation/v1/notices.json`) on the runtime entry (`keyDelegationNotices`), read through `signing`'s `readKeyDelegationNotices` by `shell`, the signing page, and the verify page; the vectors (`key-delegation/v1 vectors`, `src/vectors/key-delegation/v1/vectors.json`) on the test-only entry (`keyDelegationVectors`), which `signing`, `shell`, the signing page's and the verify page's tests, and the e2e suite replay. The backend serves both under its published contracts location as `key-delegation/v1/notices.json` and `key-delegation/v1/vectors.json`, named so in its manifest. The notices list keeps every entry, matched by id, as the vectors stay (rule 1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| The signed start `player-start/v1`: its vectors and receipt vectors                                                                                  | `signing`                                                                        | in `contracts`: the `PlayerStart` vectors (`player-start/v1 vectors`, `src/vectors/player-start/v1/vectors.json`) and the engine's `StartIssued` and `StartReceived` receipt vectors (`player-start/v1 receipt vectors`, `src/vectors/player-start/v1/start-receipts.json`), unchanged, on the test-only entry (`playerStartVectors.v1`, by file name: `vectors` and `start-receipts`), which `signing` replays ([The cryptography](./the-cryptography.md)). The backend serves them under its published contracts location as `player-start/v1/vectors.json` and `player-start/v1/start-receipts.json`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| The player-seeded start: the Snapshot schema `se.snapshot/2` and its vectors, `round-commitment/v1`, `player-start/v2` (vectors and receipt vectors) | `snapshot`, `signing`, the shell, the verify page, the e2e suite's fake Play API | in `contracts`: the schema (runtime entry) and the `valid/` and `invalid/` vectors under `snapshot-v2/`, and the commitment, start, and receipt vectors under `round-commitment/v1/` and `player-start/v2/` (test-only entry). The fake Play API answers from them: it cannot sign for the engine.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| The batched record's two signed messages, `record-statement/v1` and `batch-head/v1`, and the batch's leaf and tree, `anchoring/batch/v1`             | `signing`, the verify page                                                       | in `contracts`: the vectors under `record-statement/v1/`, `batch-head/v1/`, and `anchoring/batch/v1/` (test-only entry)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| The environment configuration schema                                                                                                                 | the Wrapper                                                                      | owned by the kit (in `shell`), not copied and not in `contracts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

Rules:

1. **Vendor, with the source noted.** A contract file is copied by a person (or
   a script run by a person) with access, and the pull request shows the diff
   and the new lock entry. **No kit job holds a credential to read a private
   repository**: the kit's CI never fetches from one. The script is
   `tools/sync-contracts.ts`. It reads each file at a git ref of a local
   checkout (never its working tree), copies it byte for byte, and rewrites the
   lock in the same run. A lock entry (`lockVersion` 1) is `path` (in the
   package), `source` (the repository, by name), `sourceName`, `sourceCommit`
   (the last commit that touched the file, in full), and `sha256`. `sourceName`
   is the artifact's public name, fixed in the script
   (`play/v1 OpenAPI document`, `verify/v1 OpenAPI document`,
   `se.snapshot/1 schema`, `se.snapshot/1 vectors/valid/<file>`,
   `se.snapshot/1 vectors/invalid/<file>`,
   `se.snapshot/1 vectors/signature/<file>`,
   `se.snapshot/1 vectors/typed-data/<file>`,
   `se.snapshot/1 vectors/signed-action/<file>`, `test/vectors/signing.json`,
   and the fairness kernel's set ids `kernel/public/v1/seed`,
   `kernel/public/v1/shuffle-draw`, `kernel/public/v1/steps-derive`,
   `kernel/public/v1/derive`, `kernel/public/v1/round-secret-hash`,
   `kernel/public/v1/coin-flip-payout`, `kernel/public/v1/weighted-draw`,
   `kernel/public/v1/book-draw`, `kernel/public/v1/book-table-commitment`,
   `kernel/public/v1/book-seed`, and `kernel/public/v1/steps-payout`, each the
   `set` its file names, `verify/v1/steps-cancel`, `verify/v1/steps-cash-out`,
   `verify/v1/steps-expired`, `verify/v1/steps-full-depth-win`,
   `verify/v1/steps-loss`, `verify/v1/batched-config`, and
   `verify/v1/batched-book` (the recorded verify bodies),
   `record-statement/v1 vectors`, `batch-head/v1 vectors`,
   `anchoring/batch/v1/leaf`, and `anchoring/batch/v1/batch`,
   `key-delegation/v1 notices` and `key-delegation/v1 vectors`, and
   `player-start/v1 vectors` and `player-start/v1 receipt vectors`, the
   manifest's names): a path inside a private repository is unpublished backend
   layout and is never recorded, and a test fails on a name that is not one of
   these. The local checkouts and the paths in them are given in a file named by
   `--sources`, kept outside this repository. Vectors are append-only: the
   script refuses to change or remove a locked vector unless it is given
   `--allow-vector-change`, which a released version's vectors never justify
   (`AGENTS.md`: a released version's vector files are never edited). The
   key-delegation notices are not vectors, and their file may change, but only
   as the backend's contract lets it, with entries matched by id as the
   backend's own check matches them: the script refuses a notices file that
   removes or renames an entry of the locked one, changes an entry's `text` or
   `keccak256`, moves a status back (a status moves only from `pending` to
   `approved` or `retired`, or from `approved` to `retired`), holds an unknown
   status, or repeats an `id` or a hash; a new entry may appear anywhere in any
   known status, the order does not matter, a file it cannot read fails, and no
   flag lifts this rule. Generated files are rewritten by
   `tools/generate-contracts.ts --write`. The sources file needs one entry per
   group of `tools/contracts-groups.ts`.
2. **Verify offline.** The `contracts` job recomputes each copied file's SHA-256
   and fails when it differs from the lock, and fails when the generated types
   in `contracts` differ from a regeneration of the committed documents.
3. **Detect drift.** The backend publishes the files the kit vendors from it,
   with a manifest of their SHA-256, on each environment's public origin. The
   `contracts-drift` job reads that manifest
   (`/swagger/contracts/manifest.json`) once a day and compares each lock
   entry's SHA-256 with the manifest entry of the same name. A hash cannot say
   whether a change is additive or breaking, so the job does not claim to: a
   changed document within its version (additive by the backend's rule), a name
   the kit does not pin, or a skipped environment is a warning or a notice; a
   changed vector (vectors are append-only, rule 1), a pinned name the manifest
   no longer lists, a new version of a pinned contract, or an environment it
   could not check fails the run. It reads public files only and sends no
   credential, skips an environment whose origin secret is unset (a notice,
   never a failure), never rewrites the lock, and never blocks a merge or a
   release; the fix is a sync, a human-reviewed pull request. The backend also
   reads this repository's public lock file (no credential needed). The signing
   vectors are not published by the backend, so their drift is still checked by
   the person who runs the sync. The locations, the rule, and the report:
   [The contracts drift job](./the-contracts-drift-job.md).
4. **Additive changes are synced.** Within `/play/v1` and `se.snapshot/1`
   changes are additive. Clients are tolerant readers only within what the
   schema they were built against allows (absent optional fields, members of the
   objects it leaves open); the Snapshot schema closes its objects, so a new
   Snapshot field, `status`, or error `code` is rejected by a kit that has not
   synced it (`snapshot` package, W-28, W-29). Such a change reaches players
   with a kit release that syncs the new schema, and the backend emits the
   change in an environment only once that release is deployed there. When the
   kit must ship before the backend change merges, it pins the commit of that
   change, and re-syncs from the backend's main commit after the merge; vectors
   already released stay as they are (append-only), and a difference comes as
   new vectors or a new schema version. The `contracts-drift` job reports the
   new files until each environment serves them.

   A change of meaning with no change to the schema is still a contract change:
   the kit restates it in its own specs when it syncs the document or vector
   that carries it. The vendored documents state, and the kit relies on:

   - **The cancel** (the shell signs none; `play-client` has the operation).
     `canceled` is final. A cancel the engine has not answered yet is answered,
     and read back, as `resolving`, with no pick, no reveal, and no
     `closeReason`, on the `readyHash` the cancel was signed on; a later read
     shows `canceled`, or `active` again (a move was applied first, or the
     engine refused it). A cancel of a round that is not `active`, one still
     `resolving` included, is a 422 `FAILED_PRECONDITION`. When the engine had
     already closed the round (a final move whose answer was lost, or the time
     limit), the cancel is never honored: `rounds:cancel` answers the round's
     Snapshot with no error, `won` or `lost` with its `payout`, or `canceled`
     with `closeReason: "expired"`. A round the engine cannot settle on its own
     stays `resolving` until it is resolved manually. The Wrapper never shows
     such a closure as canceled by the player (W-33).
   - **The last round on the Snapshot read.** `GET /play/v1/snapshot` answers
     the session's most recent round, ended rounds included, until the next
     `rounds:start` creates another. `idle` means no round is in progress and
     none has ended since the last `rounds:start` (the session has no round yet,
     or its last round was voided or refused; the answer of that `rounds:start`
     carries the reason, and the read never repeats it); `idle` never follows
     `active`. The round and `bet.balance` are read separately, so `bet.balance`
     may be newer than the round. The Wrapper offers the next bet beside an
     ended round's result, from that Snapshot's `bet` (W-31 in
     [Rendering from the Snapshot](../wrapper/rendering-from-the-snapshot.md)).
   - **An action that may have been taken.** After a lost response,
     `UNAVAILABLE`, or `INTERNAL`, a start, a move, or a cash-out may already
     have been taken; the same key and body (for a move, the same key and signed
     action) answer a start, a move, or a cash-out, so sending them again is
     safe, and `GET /play/v1/snapshot` shows the round either way. The shell is
     more conservative than the document: it never sends a start again after
     those or after a 503 with no problem body, but polls the Snapshot and
     continues from the round its commitment names (W-22, W-84); a move or a
     cash-out has one resend, only after a lost send (no answer, or a 503 not
     marked `retryable: false`) and a read that shows it not applied (W-16);
     after a 500 `INTERNAL` or a 503 marked `retryable: false` it resends
     nothing, the action stays pending, and the reads decide. A round that stays
     `resolving` ends in `check-later`.
   - **A stale action** (a wrong `sequence` or `previous`, or another action at
     an accepted sequence) is a 409 `STALE_ACTION` for a move or a cash-out. The
     shell resynchronizes after it (W-19), and the Wrapper maps `STALE_ACTION`
     to out-of-sync.
   - **Free-bet grants.** `GET /play/v1/grants` (`listGrants`) and an optional
     `grantId` on the `rounds:start` request: the shell's `start` takes one from
     its caller and sends it, its `RoundState` records it, `listGrants` is a
     `play-client` function whose answer the shell validates, and the Wrapper
     offers the grants it lists (W-74).
   - **The payout.** An optional top-level `payout`, an `Amount` the server
     computes and never pending, on `won` and `lost` only, 0 included; it is
     what the round paid (a `lost` round closed by its time limit after a
     cash-out above 0 but below the bet has that credit as `payout`). The kit
     takes it as the schema gives it: the shell does not forward it to the game
     (W-38), the Wrapper shows it on a `won` or a `lost` result (W-31), and the
     `snapshot` package's per-status types say `payout?: never` elsewhere.
   - **The cash-out value.** An optional top-level `cashOutValue`, an `Amount`:
     what `rounds:cashOut` would credit right then (on a free-bet round the
     winnings only, never below 0). It is a quote, not money held, and not
     `bankedAmount`. The schema allows it on an `active` round of the `steps`
     presentation after its first step only. A cash-out at the same step answers
     `won` with a `payout` equal to the last `active` Snapshot's `cashOutValue`;
     the value may differ from the bet times `currentMultiplier`, and a client
     shows it and never checks it against the multiplier. The shell does not
     forward it to the game (W-38), and the Wrapper shows it on the cash-out
     control (W-31; without it the control shows the multiplier).
   - **A book round's status flow and RTP.** A `playback` Snapshot is never
     `active`, `resolving`, or `canceled`: a book round shows `idle`, `starting`
     (no `proofs`, then `randomnessProof` once bound), then `won` or `lost`, and
     a round voided or refused before its draw shows `idle`. A session keeps one
     `presentation`, `config.kind`, and `config.model` across its Snapshots
     (W-53, W-54). A book game's `config` may carry `rtp` (`BookRtp`:
     `fraction`, the exact RTP as a reduced fraction of 1, and `decimal`, its
     display value rounded down to 4 places, never computed with); the kit
     validates it and does not forward a `playback` Snapshot's copy to the game
     (W-38). For a book round's debit the operator refused,
     `INSUFFICIENT_FUNDS`, `LIMIT_EXCEEDED`, and `PLAYER_RESTRICTED` are 422; a
     config round's refused debit is `FAILED_PRECONDITION` (W-42).
   - **The game's page.** The redeem answer's optional `gamePath` is an absolute
     path that starts and ends with `/` (`/` is the origin's root), fixed for
     the session; the game is framed at `gameOrigin` followed by `gamePath`, and
     messages are exchanged by `gameOrigin` only, since the path is not a trust
     boundary (W-37). An absent one reads as `/`.
   - **The key delegation.** `StartRoundRequest.keyDelegation` (a closed
     `KeyDelegationRequest`: `wallet`, `expiry` from 1 to 2^53 − 1,
     `noticeHash`, `signature`; the kit leaves it out rather than send `null`),
     the Snapshot's `FairnessContext.keyDelegation` and `KeyDelegationDomain`,
     the codes `KEY_DELEGATION_INVALID`, `KEY_DELEGATION_EXPIRED`, and
     `KEY_DELEGATION_NOTICE_UNKNOWN`, and the verify API's
     `RoundVerification.keyDelegation` with its `key_delegation` check (`passed`
     when the delegation names a published notice, `noticeHash` is the hash of
     its `notice`, the signature is canonical and recovers to `wallet` over
     `noticeHash`, the round's `actionKey`, `sessionId`, and `expiry`, and
     `expiry` is after `acceptedAt`; `not_applicable` without a delegation).
     Production, which refuses `pending` notices, offers a delegation only for
     an `approved` one (W-63).
   - **A book round's signed start.** The Snapshot's `start` (a closed
     `BookStart`: `secretHash`, the reserved `stake`, `fallback`, `expiresAt`,
     and `issued`, the engine's `StartIssued` signature), allowed only on a
     `starting` `playback` Snapshot of a `book` round; `startReceipt` (a closed
     `StartReceipt`: `startHash` and `signature`), on the Snapshot and on
     `PlayProblem`; `SECOND_START`; and `submitStart`,
     `POST /play/v1/rounds:submitStart` (`SubmitStartRequest`: `roundId`,
     `playerStart`, `signature`): the identical signed data resent answers the
     round as it stands, a different one is `SECOND_START` and leaves it
     unchanged, an invalid first start may void the round as
     `SIGNED_START_FAILED`, and a `503` can answer a start taken when only the
     receipt could not be signed. The kit never sends a key delegation with a
     book game's start (W-70). The redeem answer's optional `previousRound` is
     read by `play-client`
     ([the request layer](./the-play-client-request-layer.md)).
   - **The verify API.** `RoundVerification.status`: a book round is `won` when
     its drawn row's multiplier is above 0 (also below ×1, also when the payout
     floors to 0) and `lost` only at 0 (pinned by `book-draw` vectors
     `payout-zero-multiplier`, `payout-floor-to-zero`, `payout-bet-max`,
     `payout-multiplier-max`); a steps round is `lost` on a losing pick, `won`
     on a surviving last pick or a cash-out, and after a time limit `won` at or
     above the bet and `lost` below it; a closed steps round accepts only a
     cancel. A book round's `payout` is
     `floor(baseBet × multiplierMilli / 1000)` with `baseBet` the bet divided by
     `book.cost`; a free-bet round shows the game's full payout.
     `SignedAction.path` holds node ids (a pick signs the survived ids then the
     picked node; a cash-out the survived ids; a cancel none; the picked option
     is in the action text). `closeAuthorization` (`payout`, `expired`,
     `resultHash`, `lastActionHash`, `expiry`, `signature`) is the engine's
     signed close: a verifier that recovers the signature to
     `commitment.adminSigner` and finds `lastActionHash` equal to
     `transcriptHash` (32 zero bytes with no action) knows no later action was
     dropped. `book` holds the Stake `mode`, the `drawn` row, the `cost`, the
     table's `merkleRoot`, `entryCount`, and `totalWeight`, and, for at most
     250,000 rows, `table` (`BookTableRow`: `id`, `weight`, `multiplierMilli`,
     each a base-10 string; the Merkle leaf takes `multiplierMilli` divided by
     10). `Game.terms` is set for a config-model round and absent exactly when
     the answer carries `book`. A closed round is cacheable except a
     signed-start book round (`no-cache`).
   - **The operator's autoplay policy and every loser of a step.** The
     `se.snapshot/2` schema's optional `context.autoplay` (`AutoplayPolicy`:
     `counts`, `minIntervalMs`, `requireLossLimit`); without it autoplay is off
     (W-61). Its optional `config.steps[].losingIndices` (every losing option of
     a played step, at least one, each an integer of at least 0; never on `idle`
     or `starting`, and on `active` and `resolving` only on a step with
     `selectedIndex`): `losingIndex` is sent only on a step with exactly one
     loser, equal to the one item of `losingIndices`, and a step with several
     losers (a Mines board) has `losingIndices` alone. The items are distinct,
     ascending, and below the step's `optionCount`; neither the schema nor the
     kit checks that. The controller allow-list (W-38) does not name
     `losingIndices`, so a game sees a step's losers only through `losingIndex`.

5. **Review before publish.** Every file copied into this public repository is
   reviewed as
   [Never in the public repository](../client-kit.md#never-in-the-public-repository)
   says. The signing vectors use a well-known local test key and are public by
   design; the review still happens. The `signed-action/` vectors also carry
   that kind of key in their own bytes (`testKey.privateKey`, and the `cast`
   commands in `generatedWith` that use it): the well-known account 3 of the
   default local development mnemonic, the same key as `PLAYER_KEY` in
   `signing`'s fixtures, labelled test-only in the vector. They name no host,
   token, or URL other than the public Foundry image. The vendored
   `signed-action/` vectors are, with `packages/signing/src/fixtures/keys.ts`,
   the only files that may hold that public development key (the AGENTS.md
   exception). The key is test-only and never funded, and the copies stay byte
   for byte (vectors are append-only), so it is never removed or reworded here;
   any other key in a copied file is refused in review.

   The `player-start/v1` vectors name only their signers' addresses, those of
   the secp256k1 secret keys 1 (the start's action key) and 2 (the runtime
   signer of the receipts), the smallest scalars. They are public by
   construction, test-only and never funded, and they live in
   `packages/signing/src/fixtures/keys.ts` alone, so the tests can re-sign each
   vector and reproduce its signature byte for byte; a test proves each derives
   the address its vector gives. The AGENTS.md exception covers them as public
   development keys the vectors were signed with.

   The fairness kernel's vectors (kernelVersion 1) hold test inputs and expected
   values only: hex block values, round secrets, and seeds made for the vectors
   (all-zero, all-`0xff`, and `keccak256` of a short label among them), step
   counts, ShuffleDraw labels (`steps-v1`, `cosmetic-v1`, and made-up ones), and
   error names; and, in the sets of the contract's source, weights and
   multipliers of made-up book tables, bets, and Coin Flip's terms; and, in
   `book-table-commitment`, the ids, weights, and multipliers of made-up book
   tables with their `keccak256` leaves and Merkle roots (its description states
   the leaf's ABI encoding and the tree's layout). Their descriptions name the
   kernel's public functions (Seed, SeedHash, ShuffleDraw, StepsDerive,
   roundSecretHash, WeightedDraw, Draw, Payout, Schedule) and the released games
   Cash or Crash and Coin Flip, and no path, host, person, or unreleased game. A
   `secret` there is a vector's round secret, never a credential.

   The recorded verify bodies hold the verify API's answers for seven rounds of
   a local test stack: made-up round and session ids, hashes, a stub commitment
   reference, the test stack's entropy source and chain number, the test stack's
   signer address, and signatures. They name no host, person, or path, and
   `kernel/public/v1/steps-payout` holds terms, paths, bets, and expected
   multipliers and payouts of made-up steps games (Cash or Crash's among them).

   The key-delegation files hold the notices' public consent text (one paragraph
   of English each), their hashes and statuses, and, in the vectors, typed data,
   hashes, signatures, a made-up session id, and the address of the public
   development account that signed them (the default local development
   mnemonic's account 1; its key is not in the file, and none is needed to
   recover). They name no host, person, or path; the review checks that the next
   sync's do not either.

   The signed start's vectors hold made-up round, session, and seed values, the
   ASCII currency `USD`, a cluster's public genesis hash, a slot and a blockhash
   made for the vectors, a round secret made for the vectors, hashes,
   signatures, the local chain id 31337 and the made-up verifying contract
   `0x1111…1111`, and the addresses of their two signers, those of the secp256k1
   secret keys 1 and 2 (the smallest scalars, public by construction; no key is
   in the files, and `signing`'s fixtures hold the two for its re-signing test).
   They name no host, person, or path.

   The signing vectors' `_comment` fields name the contracts repository's test
   tooling. These are names, not contents; copies stay byte for byte, so any
   rewording comes from the source. A Snapshot vector's description names no
   backend decision, document, or component.

   The only hosts in a copied vector are `example.com` names
   (`luckybet.example.com` for the lobby and the deposit,
   `assets.superengine.example.com` for the avatar); the other values are made
   up. Drift is checked by the `contracts` job (the lock against the committed
   copies) and by the `contracts-drift` job (the lock against what each
   environment serves).

## Retiring a set

A set is retired only in the step that deletes the code that reads it, only
after the backend has stopped publishing it (so the `contracts-drift` job's
manifests agree), in one release, never by editing a file in place, and a
retired name is never reused. Sets the verify page needs for old rounds stay.

## Before the sync

The sync reads committed files at a ref, so the backend's contract files must be
committed there; the lock names a commit on the backend's main branch once its
change has merged (rule 4 for a kit that ships first).
