# How the kit gets its contracts

Part of the [Client kit spec](../client-kit.md), section
[Contract](../client-kit.md#contract).

The kit and the backend share **documents**, never code. Each document is copied
into the `contracts` package (`packages/contracts/`) and pinned in its
`contracts.lock.json`, which records, for each file, the source (by name), the
source commit, and the SHA-256 of the content. **Decided (TPO, 2026-10-15;
[OQ-6](../wrapper.md#decided-questions)): vendor now, publish later.** The
sources are private today, so the kit vendors copies and does not wait for the
backend to publish; no git submodule is used. The backend publishes the files
the kit vendors from it at public locations, with a manifest of their hashes
(rule 3). That publication does not replace the copies: the kit keeps vendoring
them from a pinned commit, reviewed in a pull request, and the `contracts-drift`
job compares the copies with what each environment serves. If the backend
publishes its contracts as a package (option B), the `contracts` package can be
replaced by that dependency without touching a logic package; that is a decision
of its own, with an ADR (decided by the human, 2026-11-17, #138: the
[ADR-001](../../decisions/ADR-001-toolchain-and-signing.md) amendment note on
decision 5).

| Contract (by name and version)                                                         | Used by                                               | Form in the kit                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The Play API `/play/v1` and the verify API read (OpenAPI documents)                    | `play-client`                                         | in `contracts`: the Play and verify documents only, never any other surface's document (both documents, synced from the contract's source). Types are generated with a pinned `openapi-typescript` (a development dependency) into committed files in `contracts`; `play-client`'s hand-written thin `fetch` layer sits on them. CI regenerates and fails on a diff.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| The Snapshot schema `se.snapshot/1`, its golden vectors, and the published bundle      | `snapshot`                                            | in `contracts`: the schema, types (runtime entry), and the `valid/`, `invalid/`, `signature/`, `typed-data/`, and `signed-action/` vectors (test-only entry; a `signature/` vector is a valid Snapshot with the verdict of the shell's W-26 checks; a `typed-data/` vector is the fields of a signed action and its canonical `typedData` bytes, which `signing` replays; a `signed-action/` vector is one such action signed by an independent signer, Foundry `cast`, with its EIP-712 message, hashes, digest, public test key, and signature, and a test checks that its `typedData` and message are those of the `typed-data/` vector it names). <!-- TODO(Snapshot bundle): the backend specifies a content-hashed bundle (schema plus vectors) for TypeScript consumers; until it is published the kit copies the schema file and the vectors by the same procedure, with the same lock entry. -->                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| The signing vectors (`test/vectors/signing.json`) and the signed-action spec's vectors | `signing`                                             | in `contracts`: the files, unchanged, on the test-only entry                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| The SuperEngine fairness kernel, kernelVersion 1: its public vector sets               | the verify page (VT-2)                                | in `contracts`: the sets `kernel/public/v1/seed` (Seed and SeedHash), `kernel/public/v1/shuffle-draw` (ShuffleDraw alone, with the rule stated in its description), `kernel/public/v1/steps-derive` (StepsDerive over ShuffleDraw), and `kernel/public/v1/derive` (the step losers along a path), `kernel/public/v1/round-secret-hash` (the round secret's commitment), `kernel/public/v1/coin-flip-payout` (Coin Flip's payout schedule), `kernel/public/v1/weighted-draw` (the draw over a book table's weights), `kernel/public/v1/book-draw` (a book round's draw and payout), and `kernel/public/v1/book-table-commitment` (a book table's leaves, Merkle root, entry count, and total weight), one file each under `vectors/kernel/v1/`, unchanged, on the test-only entry (`kernelVectors.v1`); `seed` and `shuffle-draw` locked at the contract's source, `steps-derive` and `derive` at the synced version, the next four at the synced version, and `book-table-commitment` at the commit the lock records (`contracts.lock.json` records each set's commit). `kernel/public/v1/steps-payout` (the payout schedule of a steps game of more than one node) is vendored the same way, since the re-vendor of #292, and not replayed yet (#290). `kernel/public/v1/book-seed` (a signed-start book round's seed, RFC-008) is vendored the same way, since the verify page's slice of #320, and replayed by the page's check 7 (V-24). The verify page's unit tests (`apps/verify`) replay `seed`, `shuffle-draw`, `steps-derive`, `derive`, `round-secret-hash`, and `coin-flip-payout` against its kernel derivations (check 7 recomputes Coin Flip's payout); the page does not redraw a book round, recompute its table's commitment, or recompute its payout (the verify API now carries the mode's rows, which the page validates and does not use yet), so no test replays `weighted-draw`, `book-draw`, or `book-table-commitment` yet ([verify page](../verify-page.md#what-the-page-recomputes-v-12-v-13)), and the kit holds no other kernel logic. |
| The recorded verify bodies `verify/v1/<case>`                                          | the verify page's tests                               | in `contracts` since the re-vendor of #292: the five files `verify/v1/steps-cancel`, `steps-cash-out`, `steps-expired`, `steps-full-depth-win`, and `steps-loss`, one file each under `vectors/verify/v1/`, unchanged, on the test-only entry (`verifyBodies.v1`). Each is the verify API's answer for one recorded steps round, as the backend recorded it on a local test stack: the page's body reader reads all five, `closeAuthorization` included (absent from the canceled one). Their `randomness_target` and `onchain_record` checks cannot be reproduced against a cluster, so a test uses a body only where a check's inputs are in it.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| The key-delegation contract `key-delegation/v1`: its notices and their vectors         | `signing`, `shell`, the signing page, the verify page | in `contracts` since slice S2 of #220: the notices (`key-delegation/v1 notices`, `src/schemas/key-delegation/v1/notices.json`) on the runtime entry (`keyDelegationNotices`), read through `signing`'s `readKeyDelegationNotices` by `shell`, the signing page, and the verify page; the vectors (`key-delegation/v1 vectors`, `src/vectors/key-delegation/v1/vectors.json`) on the test-only entry (`keyDelegationVectors`), which `signing`, `shell`, the signing page's and the verify page's tests, and the e2e suite replay. The backend serves both under its published contracts location as `key-delegation/v1/notices.json` and `key-delegation/v1/vectors.json`, named so in its manifest. The notices list keeps every entry, matched by id, as the vectors stay (rule 1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| The signed start `player-start/v1`: its vectors and receipt vectors                    | `signing`                                             | in `contracts` since RFC-008's `signing` slice (#320): the `PlayerStart` vectors (`player-start/v1 vectors`, `src/vectors/player-start/v1/vectors.json`) and the engine's `StartIssued` and `StartReceived` receipt vectors (`player-start/v1 receipt vectors`, `src/vectors/player-start/v1/start-receipts.json`), unchanged, on the test-only entry (`playerStartVectors.v1`, by file name: `vectors` and `start-receipts`), which `signing` replays ([The cryptography](./the-cryptography.md)). The backend serves them under its published contracts location as `player-start/v1/vectors.json` and `player-start/v1/start-receipts.json`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| The environment configuration schema                                                   | the Wrapper                                           | owned by the kit (in `shell`), not copied and not in `contracts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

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
   `verify/v1/steps-expired`, `verify/v1/steps-full-depth-win`, and
   `verify/v1/steps-loss` (the recorded verify bodies),
   `key-delegation/v1 notices` and `key-delegation/v1 vectors`, and
   `player-start/v1 vectors` and `player-start/v1 receipt vectors`, the
   manifest's names): a path inside a private repository is unpublished backend
   layout and is never recorded, and a test fails on a name that is not one of
   these. The local checkouts and the paths in them are given in a file named by
   `--sources`, kept outside this repository. Vectors are append-only: the
   script refuses to change or remove a locked vector unless it is given
   `--allow-vector-change`, which is legitimate only before the first release.
   The key-delegation notices are not vectors, and their file may change, but
   only as the backend's contract lets it, with entries matched by id as the
   backend's own check matches them: the script refuses a notices file that
   removes or renames an entry of the locked one, changes an entry's `text` or
   `keccak256`, moves a status back (a status moves only from `pending` to
   `approved` or `retired`, or from `approved` to `retired`), holds an unknown
   status, or repeats an `id` or a hash; a new entry may appear anywhere in any
   known status, the order does not matter, a file it cannot read fails, and no
   flag lifts this rule. The flag was used six times: for the pre-release
   exception of rule 4, for the signing vectors of contracts release 1.0.0
   (their `_comment` changed), for the kernel's `kernel/public/v1/seed` set at
   the contract's source (its reference vector's description now names the
   `shuffle-draw` set; its inputs and expected values are unchanged), for a book
   round's status flow at the contract's source and its follow-up at the synced
   version, and for the invalid vectors' own-rule sync at the contract's source
   (rule 4). A sync that changes no locked vector needs no flag and is not
   counted here, the one of 2026-11-17 among them (rule 4). Generated files are
   rewritten by `tools/generate-contracts.ts --write`.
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
   with a kit release that syncs the new schema.

   A change of meaning with no change to the schema is still a contract change:
   the kit restates it in its own specs when it syncs the document or vector
   that carries it. **The cancel's answer** (the Play API document and the
   `valid/coinflip-resolving-cancel` vector, synced from the contract's source):
   `canceled` is final, and once a round shows it its status never changes
   again. A cancel the engine has not answered yet is answered, and read back,
   as `resolving`, with no pick, no reveal, and no `closeReason`, on the
   `readyHash` the cancel was signed on. A later read shows the cancel's
   outcome: `canceled`, or `active` again (a move was applied first, or the
   engine refused the cancel); since the synced version (below) a read after the
   round ended keeps showing it. A cancel of a round that is not `active`, one
   still `resolving` included, is a 422 `FAILED_PRECONDITION`. The schema
   already allowed all of these, so no field or status was added.

   **The last round on the Snapshot read** (the Play API document's
   `getSnapshot` and `cancelRound` descriptions, synced from the contract's
   source; no schema, vector, field, or status changed): `GET /play/v1/snapshot`
   answers the session's most recent round, ended rounds included, until the
   next `rounds:start` creates another: an open round, or a `won`, `lost`, or
   `canceled` one with its result (and on `won` and `lost` its `payout`). `idle`
   means that no round is in progress and none has ended since the last
   `rounds:start`: the session has no round yet, or its last round was voided or
   refused. The answer of that `rounds:start` carries the void or refusal
   reason, and the read never repeats it. After a cancel answered `resolving`, a
   read shows `resolving` until the engine answers, then `canceled` or `active`,
   and the round stays the session's last round once it has ended. Before the
   synced version a read after a round ended showed `idle`. The shell's cancel
   already reads `canceled`, `won`, and `lost` as the round's result and keeps
   `idle` as `ended`, a defensive fallback: the backend says `idle` never
   follows `active` (W-25). The Wrapper offers the next bet beside an ended
   round's result, from that Snapshot's `bet` (W-31 in
   [Rendering from the Snapshot](../wrapper/rendering-from-the-snapshot.md)).

   **A cancel that loses to the round's closure** (the Play API document's
   `cancelRound` and `getSnapshot` descriptions, synced from the contract's
   source; no schema, vector, field, or status changed): when the engine had
   already closed the round before the cancel arrived (a final move whose answer
   was lost, or the time limit), the round ends as the engine closed it and the
   cancel is never honored. `rounds:cancel` answers the round's Snapshot with no
   error: `won` or `lost` with its `payout`, or `canceled` with
   `closeReason: "expired"` (the bet refunded). When the engine has not answered
   the cancel yet, the answer is `resolving`, and a later read shows the round's
   result. The Snapshot read now says that the round and `bet.balance` are read
   separately, so `bet.balance` may be newer than the round, and the next read
   shows both as they are. The shell's cancel already reads `won`, `lost`, and
   `canceled` as the round's result (`sent`, W-25), and a round that stays
   `resolving` ends in `check-later`; the Wrapper never shows such a closure as
   canceled by the player (W-33).

   **A cancel that may have been taken, and a round resolved manually** (the
   Play API document's `cancelRound` description, synced from the contract's
   source; no schema, route, vector, field, or status changed): after a lost
   response, `UNAVAILABLE`, or `INTERNAL`, the cancel may already have been
   taken, so read `GET /play/v1/snapshot` before sending it again. A round the
   engine cannot settle on its own stays `resolving` until it is resolved
   manually, and the Snapshot keeps showing `resolving` until the round ends.
   The shell reads a 503 and a 500 `INTERNAL` to the cancel as possibly stored:
   it reads only and never sends the cancel again after either (an `active` read
   gives `not-taken`), more conservative than the document, which allows a
   resend after the read (decided in human review, 2026-10-19; W-25). A round
   that stays `resolving` ends in `check-later` ("still resolving — contact
   support").

   **A start, a move, or a cash-out that may have been taken** (the Play API
   document's `startRound` and `continueRound` descriptions, which
   `cashOutRound` follows, synced from the contract's source; no schema, route,
   vector, field, or status changed): after a lost response, `UNAVAILABLE`, or
   `INTERNAL`, the round may already have been started, or the move taken; the
   same key and body (for a move, the same key and signed action) answer it, so
   sending them again is safe. A resend may fail the same way, and
   `GET /play/v1/snapshot` shows the round either way. The shell sends a start
   again once after those, and after a 503 with no problem body (W-22). For a
   move or a cash-out it stays more conservative (decided in human review,
   2026-10-19; W-16): its one resend follows only a lost send (no answer, or a
   503 not marked `retryable: false`) and a read that shows it not applied;
   after a 500 `INTERNAL`, or a 503 marked `retryable: false`, it resends
   nothing, the action stays pending, and the reads decide.

   **A stale action is a 409, and free-bet grants** (the Play API document,
   synced from the contract's source; no Snapshot schema, vector, error code, or
   existing response status changed): a move or a cash-out with a wrong
   `sequence` or `previous` is now answered 409 `STALE_ACTION`, like another
   action at an accepted sequence, where it was a 400 `INVALID_ARGUMENT`; a
   cancel still answers 400. The shell already resynchronizes after either code
   (W-19), and the Wrapper maps `STALE_ACTION` to out-of-sync, so no behavior
   changed. The document also gained `GET /play/v1/grants` (`listGrants`), its
   `GrantList` and `PlayGrant` schemas, and an optional `grantId` on the
   `rounds:start` request. The kit uses the `grantId` (#280): the shell's
   `start` takes one from its caller and sends it, and its `RoundState` records
   it. The generated types carry the rest, `PLAY_ROUTES` lists the route, and
   `listGrants` is a `play-client` function whose answer the shell validates
   (W-74); the Wrapper offers the grants it lists.

   **The payout** (the Snapshot schema, the Play API document, and the `payout`
   vectors, synced from the contract's source): an additive change, a new
   optional top-level `payout`, an `Amount` computed by the server and never
   pending, that says what the finished round credited the player. The schema
   allows it on `won` and `lost` only, 0 included (`valid/coinflip-won-payout`,
   `valid/coinflip-lost-payout-zero`), and rejects it on `idle`, `starting`,
   `active`, `resolving`, and `canceled` (`invalid/payout-on-*`); the server
   always sends it on `won` and `lost`, but the schema keeps it optional. It is
   always what the round paid: a `lost` round that its time limit closed after a
   cash-out above 0 but below the bet has that credit as `payout` and the last
   multiplier it survived as `currentMultiplier`
   (`valid/steps-lost-expired-payout`); every other `lost` round has `payout` 0.
   The kit takes it as the schema gives it: the shell does not forward it to the
   game (W-38), and the Wrapper shows it as a `won` or a `lost` result, a payout
   of 0 included (W-31 in
   [Rendering from the Snapshot](../wrapper/rendering-from-the-snapshot.md)).
   The `snapshot` package's per-status types say `payout?: never` on every other
   status, as the schema does.

   **The cash-out value** (the Snapshot schema and the `cashOutValue` vectors,
   and the Play API document, whose Snapshot component restates the field,
   synced from the contract's source; no vendored vector changed): an additive
   change to the Snapshot schema, a new optional top-level `cashOutValue`, an
   `Amount` the server computes, that says what `rounds:cashOut` would credit if
   the player cashed out right then (on a free-bet round the winnings only: the
   value less the stake, never below 0, as for `payout`). It is a quote, not
   money held: a losing pick takes it away. It is not `bankedAmount`, which
   stays reserved for partial cash-out and is not served. The schema allows it
   on an `active` round of the `steps` presentation after its first step only,
   by two new root rules (none unless `status` is `active` and `presentation` is
   `steps`; none when `step` is 0), and no existing rule is edited:
   `valid/cashorcrash-active-cash-out-value` (step 1 of the vendored Cash or
   Crash round, 145 base units, €1.45, the payout of the survived step on the
   €1.00 bet), `-row2` (step 2, 217, €2.17), and `-free-bet` (step 1 on a free
   bet, 45, €0.45, the value less the stake; the Snapshot carries no free-bet
   marker), and `invalid/cash-out-value-on-idle`, `-starting`, `-resolving`,
   `-won`, `-lost`, `-canceled`, `-playback`, and `-step-0` (`failsAt` the
   document, `""`) and `-value-number` (`/cashOutValue/value`). A cash-out at
   the same step answers `won` with a `payout` equal to the last `active`
   Snapshot's `cashOutValue`; the value may differ from the bet times
   `currentMultiplier`, and a client shows it and never checks it against the
   multiplier. It changes only with a step, so it adds no `version` churn. The
   kit takes it as the schema gives it: the `snapshot` package's per-status
   types say `cashOutValue?: never` on every status but `active`, where it is an
   optional `Amount`, and on the `playback` presentation; the shell does not
   forward it to the game (W-38); and the Wrapper shows it on the cash-out
   control, "Cash out" with its `formatted` (W-31 in
   [Rendering from the Snapshot](../wrapper/rendering-from-the-snapshot.md), and
   the labels of [The single screen](../wrapper/the-single-screen.md)). The
   generator's structural copy of `Amount` for it is, like `Amount1`, not
   exported. Without the field, the control shows the multiplier.

   **The Cash or Crash cash-out, and a book game's RTP** (the Snapshot vectors
   synced from the contract's source, and the Snapshot schema with them, last
   touched at the synced version; the Play and verify documents stay at the
   synced version; no vendored vector changed): the vectors add one Cash or
   Crash `[3,3,4]` round played to a cash-out, on one signed chain.
   `valid/cashorcrash-cash-out-*` are four Snapshots of that round (one
   `roundId`, `CreateRoundAuth`, and `readyHash`): `active` at step 0 (`version`
   2), `active` after the first pick survived (3), `resolving` (4), and `won` by
   the cash-out (5) with `payout` 145 (€1.45), the Snapshot's own value.
   `typed-data/cashorcrash-pick` (row 0 tile 2, sequence 1, `previous` the
   round's `readyHash`, T_0) and `typed-data/cashorcrash-cash-out` (`cash out`,
   path `[0]`, sequence 2, `previous` the pick's struct hash, T_1) are its
   actions, and `signed-action/cashorcrash-cash-out` is that cash-out as a
   `PlayerCashOut` signed by Foundry `cast` with the same public test key as
   `signed-action/coinflip-cancel` (rule 5). The round was issued for the same
   action key, registry signer, and domain as the vendored Coin Flip round. The
   `resolving` Snapshot is a valid shape, but the Play API answers `resolving`
   only to a cancel, so the fake Play API never answers it on a cash-out. The
   older `typed-data/cash-out` vector (path `[0, 1, 2]`, sequence 4) stays the
   cash-out of `signing.json`'s worked round; the two do not overlap. `signing`
   replays the new signed action (`cash-out-vector.test.ts`), the shell signs
   the same cash-out through its round flow (`cash-out-vector.test.ts`), and the
   Wrapper's T-12 plays the round against the fake Play API
   ([Testing and CI](./testing-and-ci.md)). The same sync brought the book
   game's RTP, since the vectors' directories are synced at one commit: an
   additive change, a new optional `rtp` on a book game's `config` (`BookRtp`:
   `fraction`, the exact RTP as a reduced fraction of 1, and `decimal`, its
   display value rounded down to 4 places, never computed with), with
   `valid/book-playback-won-rtp` and five `invalid/book-rtp-*` vectors. The kit
   validates it as the schema gives it and does not use it yet: the shell
   forwards no `playback` Snapshot's copy to the game (W-38), and the Wrapper
   does not show the RTP (the book game's page and playback are #146, specified
   in [Book playback](../wrapper/book-playback.md), W-56).

   **A Cash or Crash round won on its last row** (the Snapshot vectors synced
   from the contract's source; the Snapshot schema stays at the synced version
   and the Play and verify documents at the synced version, unchanged there; no
   vendored vector changed): the vectors add a second Cash or Crash `[3,3,4]`
   round, played through its last row on one signed chain.
   `valid/cashorcrash-last-row-*` are four Snapshots of that round (one
   `roundId`, `CreateRoundAuth`, and `readyHash`): `active` at steps 0, 1, and 2
   (`version` 2 to 4), each after the pick before it survived, and `won` at step
   3 (5) with no `closeReason`, the seed, `roundSecret`, and whole board
   revealed, and `payout` 289 (€2.89). The kit takes that payout as the Snapshot
   gives it and computes none. `typed-data/cashorcrash-last-row-pick-row0` (row
   0 tile 0, sequence 1, `previous` the round's `readyHash`, T_0), `-row1` (row
   1 tile 2, sequence 2, `previous` T_1, the struct hash of row 0's pick on that
   round), and `-row2` (row 2 tile 1, sequence 3, `previous` T_2) are its
   actions. The last pick ends the round `won`, so no cash-out follows it and no
   signed-action vector belongs to this round. The round was issued for the same
   action key, registry signer, and domain as the vendored Coin Flip round.
   `signing` replays the three picks and their chain
   (`last-row-vector.test.ts`), the shell signs them through its round flow and
   signs nothing after the last (`last-row-vector.test.ts`), and the Wrapper's
   T-12 plays the round against the fake Play API
   ([Testing and CI](./testing-and-ci.md)).

   **The signing vectors of contracts release 1.0.0**
   (`test/vectors/signing.json`, synced from the contracts repository at release
   `1.0.0`, at a commit of the contract's source; the lock records the last
   commit that touched the file; contracts pull request 8): an additive change
   that puts the registry's player cancel in the vectors. The file adds a
   `PlayerCancel` entry in `types` (type hash `0xacaf7a5a…9ce6`, the one the kit
   already encodes), `payoutTerms` (six named terms with their hashes), and
   `closes` (nine full rounds, ending in `closed`, or in `canceled` for the
   player's cancel). Every older field is unchanged; the file's bytes changed
   with its `_comment`, so the sync used `--allow-vector-change`. That is
   allowed only before the first release (`AGENTS.md`: a released version's
   vector files are never edited), and nothing has been released yet (all
   packages `0.0.0`, no tags). It is not the OQ-7 exception below. The registry
   now reverts a payout above `uint128` (`PayoutOverflow`) instead of saturating
   it; the kit computes no payout, so no kit code changes. The `signing` tests
   replay what the kit can encode (`close-vectors.test.ts`; the
   [cryptography spec](./the-cryptography.md) says which parts) and skip
   `payoutTerms` hashes, for which the kit has no encoder.

   **One pre-release exception** (decided with
   [OQ-7](../wrapper.md#decided-questions); nothing had shipped against the old
   shape): `se.snapshot/1` made `proofs.createRoundAuth` required on a config
   Snapshot that carries `proofs` (from a bound `starting` on), a change that is
   not additive. With it the backend changed existing vectors: the config
   `valid/` and `invalid/` vectors that carry `proofs` gained a
   `createRoundAuth`, and `invalid/problem-default-code-retryable-mismatch` was
   removed when `UNAVAILABLE` became retryable by default instead of always
   (`sessions:redeem` sends it with `retryable: false`, now the
   `valid/problem-default-code-unavailable-not-retryable` and
   `valid/problem-redeem-unavailable` vectors). The kit vendored the schema and
   the vectors as they are, with `--allow-vector-change` (rule 1). After the
   first release no such exception exists: `/1` takes additive changes only, and
   a released vector file is never edited or removed.

   **A book round's status flow** (the Snapshot schema, its vectors, and the
   Play API and verify API documents synced from the contract's source; that
   sync recorded the synced version for the Play document and the synced version
   for the verify document, the last commits that touched them, and the
   follow-up below moved the Play document to the synced version; a second
   pre-release change that is not additive, decided in
   [Book playback](../wrapper/book-playback.md), W-54): the schema refuses a
   `playback` Snapshot whose `status` is `active`, `resolving`, or `canceled`,
   so a book round shows `idle`, `starting` (no `proofs`, then `randomnessProof`
   once bound), then `won` or `lost`, and a round voided or refused before its
   draw shows `idle`. Its descriptions state that a session keeps one
   `presentation`, `config.kind`, and `config.model` across its Snapshots (the
   kit's W-53). The backend removed `valid/book-playback-resolving-placeholder`,
   a book round at `resolving` from before its book engine, and added
   `invalid/book-status-active`, `-resolving`, and `-canceled` (`failsAt`
   `/status`); the kit synced the removal with `--allow-vector-change` (rule 1).
   No other vendored vector changed. The vectors add one book round of one
   session: `valid/book-lifecycle-idle` (no round; `config.rtp` 24/25),
   `-starting-funded` (the bet reserved, no `proofs`), `-starting-bound`
   (`randomnessProof` without `roundSecret`), and `-lost` (the draw of row 0,
   multiplier 0, with its events, `roundSecret`, and a `payout` of 0), one
   `roundId`, `version` 4 to 7. The `snapshot` validator takes the status rule
   from the schema, the shell's interim rule is gone, and the Wrapper's T-24
   plays the round against the fake Play API
   ([Testing and CI](./testing-and-ci.md)).

   **Its follow-up** (the Snapshot vectors and the Play API document synced from
   the contract's source; the lock records the synced version for the Play
   document, the last commit that touched it; the schema and the verify document
   stay at the commits above): with the status rule, three older book vectors
   failed at `/status` before their own rule, so their first issue was no longer
   their `failsAt`, which T-5 requires. The backend removed
   `invalid/blindness-draw-before-resolution` and
   `invalid/create-round-auth-on-book` (both on a book round at `resolving`) and
   `invalid/blindness-draw-on-canceled` (a draw on `canceled`, which
   `invalid/book-status-canceled` now covers), and added
   `invalid/blindness-draw-before-resolution-starting` (`failsAt` `/config`) and
   `invalid/create-round-auth-on-book-starting` (`failsAt`
   `/proofs/createRoundAuth`), each on a `starting` book round with that one
   failure. The kit synced the removals with `--allow-vector-change` (rule 1).
   It also added `valid/book-lifecycle-won`, the other ending of the same round:
   `won` at `version` 7, the draw of row 2 (multiplier 2) with its `reveal`,
   `win`, and `end` events, a `payout` of 200 (€2.00), and the balance with it
   credited. T-24 plays both endings. No other vendored vector changed. The Play
   API document adds an optional `gamePath` to the redeem answer
   (`RedeemResponse`): the path of the game's page on `gameOrigin`, an absolute
   path that starts and ends with `/` (`/` is the origin's root), fixed for the
   session; the game is framed at `gameOrigin` followed by `gamePath`, and
   messages are still exchanged by `gameOrigin` only, since the path is not a
   trust boundary. The server always sends it, and an absent one reads as `/`.
   The generated `PlayApiComponents` carries it. The kit did not read it at this
   sync; #164 reads it, and the Wrapper frames the game at `gameOrigin` followed
   by `gamePath` (W-37).

   The Play API document, last synced earlier, catches up with the schema and
   restates it: `BookConfig` gains the optional `rtp` (`BookRtp`, as in the
   schema since the synced version), and its descriptions state the book status
   flow (`getSnapshot`, `RoundStatus`, `BookConfig`) and the one presentation
   per session (`presentation`). One change of meaning: the 422 `Unprocessable`
   response now says that `INSUFFICIENT_FUNDS`, `LIMIT_EXCEEDED`, and
   `PLAYER_RESTRICTED` name a book round's debit the operator refused, while a
   config round's refused debit is still `FAILED_PRECONDITION`. The kit already
   handles each of those codes by its `code` (W-42), so nothing changes. The
   verify API document adds what a verifier reads of a book round: `book`
   (`BookVerification`: the Stake `mode`, the `drawn` row, the mode's `cost`,
   and its table's `merkleRoot`, `entryCount`, and `totalWeight`),
   `recomputed.draw` (`DrawnRow`: `index` and `multiplierMilli`, a base-10
   string), a `packageHash` description that names the keccak256 hash of a book
   game's Stake package, and the `configuration` and `payout` checks of a book
   round. All are optional. The verify page reads no book round yet (#156;
   [Verify page](../verify-page.md)), and its body reader ignores the new
   members (`verify-body.test.ts`). The generated `PlayApiComponents` and
   `VerifyApiComponents` carry them; no public type name is added.

   **Every invalid vector breaks only its own rule** (the Snapshot schema and
   vectors synced from the contract's source; the Play and verify documents, the
   kernel sets, and the signing vectors stay at the commits above; decided by
   the human, 2026-10-29): each vendored `invalid/` vector breaks only its own
   rule, so every issue is at or below its `failsAt`, and the kit's T-5 checks
   that with its own validator, beside the first issue at `failsAt`. The
   schema's `idle` rule rejects `proofs` at `/proofs` only and no longer also at
   the document (`""`); validity is unchanged, and
   `invalid/create-round-auth-on-idle`, unedited, now fails at `/proofs` only.
   The backend removed `invalid/presentation-playback-with-config-model` (a
   config round at `resolving` with a `playback` presentation, which also failed
   at `/status` and `/proofs`) and added
   `invalid/presentation-playback-with-config-model-starting` (`failsAt`
   `/model`), the same rule on a `starting` round with that one failure. The kit
   synced the removal with `--allow-vector-change` (rule 1). No other vendored
   vector changed, and the generated types did not change.

   **The kernel's book, commitment, and payout sets** (the whole
   `kernel/public/v1` bundle and the verify API document synced from the
   contract's source; every other group stays at the commits above; #156): four
   new sets, `kernel/public/v1/round-secret-hash` (9 vectors),
   `kernel/public/v1/coin-flip-payout` (7), `kernel/public/v1/weighted-draw`
   (59), and `kernel/public/v1/book-draw` (38), each a new group of the sync
   (`tools/contracts-groups.ts`). The first four sets are byte for byte
   unchanged and keep their lock entries; no `--allow-vector-change` was needed.
   The verify document's only change is its `kernel.vectorSets` example, which
   now lists the eight sets in the order the API sends them (later sets are
   appended); the generated `verify.ts` differs only in that doc comment.
   kernelVersion stays 1.

   **A book round's `game.terms`** (the verify API document synced from the
   contract's source; every other group stays at the commits above): `terms`
   leaves `Game`'s `required`, and `Game` gains a description: `terms` is set
   for a config-model round and absent exactly when the answer carries `book`.
   `PayoutTerms` is unchanged, `maxMultiplierMilli`'s `minimum: 1` included. In
   the generated `verify.ts`, `Game.terms` is optional and `Game` has that doc
   comment. No vector changed. The verify page reads it under V-18
   ([Verify page](../verify-page.md)).

   **A book mode's table in the verify read** (every backend group synced from
   the backend's `main` on 2026-11-17, decided by the human before the first
   production release, to be synced again from the backend's release commit
   before cutover; the lock records the last commit that touched each file, so
   only the two files below moved; the signing vectors stay at the commit
   above). The verify API document's `BookVerification` gains the optional
   `table`: every row of the mode's table in table order, at most 250,000
   (`maxItems`), set with the table fields except for a larger table, which
   answers its commitments only; each row is a new `BookTableRow` (`id`,
   `weight`, and `multiplierMilli`, each required and a base-10 string matching
   `^(0|[1-9][0-9]*)$`; the Merkle leaf takes the package's hundredths, this
   `multiplierMilli` divided by 10). Its `kernel.vectorSets` example appends
   `kernel/public/v1/book-table-commitment`. In the generated `verify.ts`,
   `BookVerification` has the optional `table` and `components["schemas"]` has
   `BookTableRow`; no public type name is added. One new kernel set,
   `kernel/public/v1/book-table-commitment` (9 vectors: the commitment to a book
   table's rows, each row's leaf, the Merkle root, `entryCount`, and
   `totalWeight`, and the refusal of an empty table), is a new group of the sync
   (`tools/contracts-groups.ts`); no locked file changed, so no
   `--allow-vector-change` was needed. The verify page validates the rows and
   uses none of them yet (V-21; [Verify page](../verify-page.md)), so no test
   replays the new set.

   **The key delegation** (slice S2 of #220; every backend group synced from the
   backend's `main` on 2026-11-20, the lock recording the last commit that
   touched each file: the synced version for the key-delegation files and the
   new Snapshot vectors, the synced version for the Play API document and the
   Snapshot schema, the synced version for the verify API document; the signing
   vectors stay at the commit above). Two new groups,
   `key-delegation/v1 notices` (a runtime file, not a vector) and
   `key-delegation/v1 vectors` (append-only), in `tools/contracts-groups.ts`.
   The notices list holds one entry, `en-draft-1`, with status `pending`: its
   text is a draft waiting for the backend's legal review, so no environment
   that refuses pending notices (production, W-63) offers a delegation until a
   later sync brings an `approved` entry. The vectors are one accepted case (a
   wallet's signature for the `en-draft-1` notice, the signed-action test key's
   address as the action key, one session, and one expiry, with its
   `eth_signTypedData_v4` typed data, struct hash, and digest) and eight refused
   ones with the code the backend answers (the high-`s` twin, `v` as 0, `v` as
   1, another session, another action key, and a zero wallet, each
   `KEY_DELEGATION_INVALID`; an expiry not after the start,
   `KEY_DELEGATION_EXPIRED`; a notice not in the list,
   `KEY_DELEGATION_NOTICE_UNKNOWN`). The documents gain, additively within `/1`:
   - **the Play API document:** `StartRoundRequest.keyDelegation`, a closed
     `KeyDelegationRequest` (`wallet`, `expiry` from 1 to 2^53 − 1,
     `noticeHash`, `signature`, hex of either case; a `null` is the same as
     leaving it out, and the kit always leaves it out rather than send `null`);
     the start's description of the delegation and its codes; and the three
     codes in the `ErrorCode` list;
   - **the Snapshot schema:** `FairnessContext.keyDelegation` (a closed
     `KeyDelegation`: `wallet`, `actionKey`, `sessionId` as `bytes32`, `expiry`,
     `noticeId`, `noticeHash`, `notice`, `signature`, `domain`, and
     `acceptedAt`, every hex value lowercase) and `KeyDelegationDomain`; a rule
     that a `book` round carries none; and `KEY_DELEGATION_INVALID`,
     `KEY_DELEGATION_EXPIRED`, and `KEY_DELEGATION_NOTICE_UNKNOWN` in the closed
     `ErrorCode` list, so the kit accepts the codes from S2 on (W-28; before the
     sync a problem with one of them failed validation and showed the generic
     error, W-42); with one new `valid/` vector,
     `coinflip-active-key-delegation`, and seven new `invalid/` ones
     (`key-delegation-domain-with-chain`, `-empty`, `-missing-notice`, `-null`,
     `-on-book`, `-signature-uppercase`, `-unknown-field`); no locked vector
     changed, so no `--allow-vector-change` was needed;
   - **the verify API document:** `RoundVerification.keyDelegation`, a closed
     `KeyDelegationEvidence` (the Snapshot's fields, present on a config round
     started with a delegation, absent otherwise, never `null` or empty), and
     `key_delegation` in the closed list of check names, with its description:
     `passed` when the delegation names a published notice, `noticeHash` is the
     hash of its `notice`, the signature is canonical and recovers to `wallet`
     over `noticeHash`, the round's `actionKey`, `sessionId`, and `expiry`, and
     `expiry` is after `acceptedAt`; `not_applicable` for a round without a
     delegation and for every book round.

   The same sync brings description-only changes the backend made meanwhile,
   which change no field, status, or code: `suggestedBets` now describes the
   bets offered (the minimum bet's multiples 1, 2, 5, 10, 20, 50, and 100 up to
   `maxBet`, empty when `maxBet` is below `minBet`); and the entropy fields name
   Solana's reading (`entropyChainId` the cluster number 101, 102, or 103; the
   height `N` a slot, not a block height; the value a slot's blockhash,
   base58-decoded, a skipped slot taking the first finalized block's at a later
   slot), as RFC-007 already reads them. The verify API document also says that
   `entropy.value` is absent for a round released before the engine kept the
   value and bound to another source or chain than the engine's current one, and
   that its `seed` check is then `not_applicable`: the verify page already reads
   a round without `entropy.value` (its check 6 reads block N from the chain,
   never the API's value; V-12), so nothing changes there. The kit reads
   `keyDelegation` from S2 on under the kit-first rule (RFC-006): the backend
   emits the verify API's two additions in an environment only once the kit
   release that accepts them (the verify page's S7, which lands in the same pull
   request as S2) is deployed there.

   **The Solana entropy reads and rounds** (RFC-007, slice 6; every backend
   group read at the backend's merge commit; the signing vectors stay at the
   commit above). Four new groups, one per file under `entropy/v1/solana`, in
   `tools/contracts-groups.ts`, and two new `valid/` Snapshot vectors,
   `coinflip-won-solana` and `coinflip-won-solana-skipped-slot`: 6 new lock
   entries, no other entry's content changed, and no locked vector changed, so
   no `--allow-vector-change` was needed (the lock keeps the commits it already
   named for the files that did not change). At that slice the backend had
   published no Solana signature vector (it has since; see the re-vendor below):
   no `signature/` or `signed-action/` vector of a Solana round (and none is
   needed), so those parts of T-42 stay pending: the Wrapper's cancel of a
   Solana round is checked for its round, its `typedData` (the vendored cancel's
   bytes with the Solana round's `T_0`, derived), and a 65-byte signature, never
   byte for byte against a vector, and no pick is replayed. What the two
   Snapshot vectors carry (a `createRoundAuth` signed over the Solana target) is
   replayed in full. The generator gained `entropyVectors` for the catalog.

   **A re-vendor to the published versions** (#244; every backend group read at
   the backend's `main`, the synced version, on 2026-11-30; the lock records the
   last commit that touched each file). The Play API document and the Snapshot
   schema already matched the backend byte for byte (the key-delegation sync
   above brought them), so only the verify API document moved, to the synced
   version: the `Entropy` description now says the height is the block on an EVM
   chain or the slot on Solana. No schema, field, status, code, or vector
   changed; the generated `verify.ts` differs only in that doc comment. The kit
   already accepts `proofs.keyDelegation` (the `snapshot` validator, W-28) and
   the three `KEY_DELEGATION_*` codes (`play-client` and `snapshot` tests), and
   the verify page's body reader ignores what it does not read, so no consumer
   changed. The same read found two Snapshot `signature/` vectors the backend
   added for a Solana round (`create-round-auth-accept-solana` and
   `create-round-auth-entropy-chain-id-solana`, at the synced version); they are
   **not vendored yet**: the shell does not check a Solana round's
   `createRoundAuth` target (RFC-007, T-42 stays pending), so its replay of them
   fails, and they come with that work. The `signature/` lock entries keep their
   old commits on purpose (deferred until the shell's Solana check lands). The
   `contracts-drift` job warns of them as files not vendored until then. (Both
   vendored by the 2026-12-02 sync below.)

   **The verify document's `status` description names four vectors** (#244; the
   verify API document alone, at the backend's `main`, on 2026-12-01; the Play
   API document, the Snapshot schema and every vector stay at their commits).
   `RoundVerification.status` now says that the `book-draw` vectors
   `payout-zero-multiplier`, `payout-floor-to-zero`, `payout-bet-max` and
   `payout-multiplier-max` pin the multipliers of the won or lost label and
   their payouts: a zero multiplier is `lost`, a payout that floors to zero is
   still `won`, and the bet maximum and the multiplier maximum are `won`. The
   label is not a kernel output (the kernel gives the multiplier and the
   payout). Only that sentence changed; the generated `verify.ts` differs only
   in that doc comment, and no consumer changed. The verify page's test replays
   the four vector rows through check 8.

   **The verify document's closing-rules sentence, the close authorization, and
   the recorded steps bodies** (#292; the verify API document, the five bodies,
   and `kernel/public/v1/steps-payout` synced from the contract's source, which
   the backend serves from its published location; the Play API document, the
   Snapshot schema, and every Snapshot vector stay at the commits above, and the
   signed-start flow that the backend's newer Play and Snapshot documents
   describe is not vendored: the TPO decided on 2026-11-30 to vendor the verify
   document only). The verify document, as vendored, says:
   - `RoundVerification.status`: a book round is `won` when its drawn row's
     multiplier is above 0 (also below ×1, also when the payout floors to 0) and
     `lost` only at 0 (the vectors `payout-zero-multiplier`,
     `payout-floor-to-zero`, `payout-bet-max` and `payout-multiplier-max` of
     `kernel/public/v1/book-draw` pin those multipliers and their payouts); a
     steps round is `lost` on a losing pick, `won` on a surviving last pick or a
     cash-out, and after a time limit `won` at or above the bet and `lost` below
     it; a closed steps round accepts no action after a losing pick, a last
     pick, or a cash-out, and a cancel is its only action.
   - `RoundVerification.payout`: a book round's is
     `floor(baseBet × multiplierMilli / 1000)` with `baseBet` the bet divided by
     `book.cost`; a free-bet round shows the game's full payout, never the
     credit.
   - `SignedAction.path`: node ids; a pick signs the survived node ids and then
     the picked node (entry `j` equals `recomputed.steps[j].node`, the first is
     `nodes[0]`, each next one is in `next` of the one before); the picked
     option is in the action text (`tile <o>`, equal to
     `recomputed.steps[j].option`), never in the path; a cash-out signs the
     survived node ids only; a cancel has none.
   - `closeAuthorization` (`CloseAuthorization`: `payout`, `expired`,
     `resultHash`, `lastActionHash`, `expiry`, `signature`): the engine's signed
     statement of the close; a verifier that recovers the signature to
     `commitment.adminSigner` and finds `lastActionHash` equal to
     `transcriptHash` (32 zero bytes with no action) knows no later action was
     dropped. The verify page reads it and uses it in item 10 of its check 10
     (the signature against the pinned signer, `lastActionHash` against the last
     action's hash, and the payout and `expired`; `resultHash` is not
     recomputed).
   - Additive fields of a signed-start book round, all optional: `signedStart`,
     `receivedStarts`, `startRefusal`, the `startHash` request parameter, the
     `received_starts` check name (the check names are now an
     `x-extensible-enum`, and the generated `name` is a plain `string`), and, on
     `book`, `actionKey`, `resultHash`, `createdHash`, and `registry`. The page
     reads all of them under its closed reading, keeps them, and uses none of
     them; it sends no `startHash`. A signed-start book round is not live yet.
   - `kernel.vectorSets` lists `kernel/public/v1/book-seed` and
     `kernel/public/v1/steps-payout`; the page replays neither, and `book-seed`
     is not vendored.
   - Caching: a closed round is cacheable except a signed-start book round,
     which is always `no-cache`.

   The five recorded bodies `verify/v1/steps-cancel` (a cancel, `canceled`),
   `steps-cash-out` (three actions, `won`), `steps-expired` (one action, `won`,
   `closeReason` `expired`), `steps-full-depth-win` (three actions, `won`), and
   `steps-loss` (two actions, `lost`) are new groups of the sync
   (`tools/contracts-groups.ts`, one file each under `src/vectors/verify/v1/`)
   and are append-only like a vector; the drift job treats a changed one as a
   failure. The lock records each under its manifest name (`verify/v1/<case>`),
   at the synced version. They are the only vendored verify bodies; the e2e
   suite's own recorded rounds are not vendored files. Because the backend
   recorded them on a local test stack, no cluster holds their entropy value, so
   a test uses them only where a check's inputs are in the body (the reader,
   check 5, check 7, and the items of check 10), never to expect `matches` end
   to end on checks 2 and 6 (the verify page's test stands in for them with
   `matches`, #290). `kernel/public/v1/steps-payout` (the payout schedule of a
   steps game of more than one node) is vendored with them, a new group,
   `kernelVectors.v1["steps-payout"]` on the test-only entry; the kit replays
   all of it, with its own values, through the page's schedule, which check 7
   uses for a multi-step round (#290). The generator gained `verifyBodies` for
   the catalog. The sources file of rule 1 needs one entry per new group
   (`verify-body-<case>` and `kernel-vectors-steps-payout`).

   **A book round's signed start in the Snapshot** (RFC-008, #320; every backend
   group read at the backend's `main` on 2026-12-02; the lock records the last
   commit that touched each file, so only the Snapshot schema and the four new
   vectors moved, to the synced version). The Snapshot schema gains, additively
   within `/1`: the optional `start` (a closed `BookStart`: `secretHash`, the
   reserved `stake` in base units, `fallback`, the engine's finalized Solana
   slot and blockhash as a closed `BookStartFallback`, `expiresAt`, the
   submission deadline as an RFC 3339 UTC timestamp, and `issued`, the engine's
   `StartIssued` signature under the draw registry's domain), allowed only on a
   `starting` `playback` Snapshot of a `book` round; the optional `startReceipt`
   (a closed `StartReceipt`: `startHash` and `signature`, the engine's untimed
   acknowledgement of a submitted `PlayerStart` digest), on the Snapshot and on
   `PlayProblem`; and `SECOND_START` in the closed `ErrorCode` list. Four new
   Snapshot vectors: `valid/book-signed-start-awaiting` (a book round at
   `starting` with `start`), `valid/book-signed-start-receipt` (the same round
   with `startReceipt`), `invalid/book-signed-start-on-won` (`failsAt`
   `/status`), and `invalid/book-signed-start-stake-missing` (`failsAt`
   `/start`); no locked vector changed, so no `--allow-vector-change` was
   needed. The runtime entry exports `BookStart`, `BookStartFallback`, and
   `StartReceipt`; the generator's copies `StartReceipt1` and `StartReceipt2`
   are left out like `Amount1`. The `snapshot` validator takes the new members
   from the schema, and every consumer's tests pass on them unchanged, so no
   consumer changed; the shell neither reads `start` nor signs a start yet
   (later slices of RFC-008).

   Held back at their commits on purpose:
   - **the Play API document:** the backend's adds the `submitStart` operation
     (`POST /play/v1/rounds:submitStart`, `SubmitStartRequest` and
     `PlayerStart`), the Snapshot's `start` and `startReceipt`, `startReceipt`
     on a problem, and `SECOND_START`, and drops the sentence that a book game's
     start with a `keyDelegation` is `INVALID_ARGUMENT`. `play-client`'s route
     table must name every operation of the document, so syncing it fails
     `play-client`'s typecheck until that table gains `submitStart`; it comes
     with the `play-client` slice. Until then a problem with `SECOND_START`
     still validates, through the Snapshot schema's list. (Synced with that
     slice; see the next record.)
   - **the Snapshot `signature/` vectors:** still without the two Solana
     vectors, as deferred by the re-vendor above.
   - **the kernel sets:** their files are byte for byte unchanged; the sync read
     them at the commits the lock names, since their path at the source moved.

   The backend also publishes the kernel set `kernel/public/v1/book-seed`. No
   group vendors it yet; it needs a new group, with the verify-page work that
   replays it, and the `contracts-drift` job reports it as a file not vendored
   until then. The signed start's own vectors (`player-start/v1/vectors.json`
   and `player-start/v1/start-receipts.json`) are vendored by the record below.

   **The Play API document's `submitStart`** (RFC-008, #320; the Play API
   document read at the backend's `main` on 2026-12-02; every other group read
   at the commit the lock already named, so only the Play API document moved).
   The document gains, additively within `/play/v1`: the operation
   `submitStart`, `POST /play/v1/rounds:submitStart` (`200` the round's
   Snapshot; `400`, `401`, `404`, `422`, `500`, `503`), with the closed
   `SubmitStartRequest` (`roundId`, `playerStart`, `signature`) and the closed
   `PlayerStart` (`round`, `session`, `currency`, `stake`, `secretHash`,
   `clientSeed`, `cluster`, `slot`, `blockhash`, `slotSource`); its description
   says the identical signed data resent answers the round as it stands, a
   different one is `SECOND_START` and leaves the round unchanged, an invalid
   first start may void the round as `SIGNED_START_FAILED`, an acknowledged
   submission carries `startReceipt`, and a `503` can answer a start taken when
   only the receipt could not be signed. The Snapshot's `start` (`BookStart`,
   `BookStartFallback`) and `startReceipt` (`StartReceipt`), `startReceipt` on
   `PlayProblem`, and `SECOND_START` in `ErrorCode` match the Snapshot schema
   synced above. `startRound`'s description drops the sentence that a book
   game's start with a `keyDelegation` is `INVALID_ARGUMENT` and adds that a
   `starting` Snapshot with `start` asks the client to sign and submit a
   `PlayerStart` before `start.expiresAt`: the kit never sends a delegation with
   a book game's start ([W-70](../wrapper/the-wallet-delegation.md)), so no kit
   rule changes. The redeem answer gains the optional `previousRound`
   (`PreviousRound`: `roundId`, `status`, `verifyPath`, and the optional
   `closeReason` and `payout`), the member W-40a's design waits for;
   `play-client` does not read it yet, and `redeemLaunchCode` drops it as it
   drops any member it does not name. These types are on the runtime entry
   through `PlayApiComponents` and `PlayApiOperations`; `PlayApiOperationRoutes`
   gains `submitStart`, which `play-client`'s route table and the e2e suite's
   fake Play API now name. No locked vector changed.

   Still held back at their commits: the Snapshot `signature/` vectors (the two
   Solana vectors, as above), the kernel sets (unchanged at the source), and the
   signed start's own vectors and `kernel/public/v1/book-seed` (no group yet).

   **The signed start's own vectors** (RFC-008's `signing` slice, #320; the two
   new groups read at the backend's `main` on 2026-12-02, every other group at
   the commit the lock already named, so no locked file moved). Two new groups
   of the sync, append-only like every vector: `player-start/v1 vectors`
   (`src/vectors/player-start/v1/vectors.json`) and
   `player-start/v1 receipt vectors`
   (`src/vectors/player-start/v1/start-receipts.json`), in
   `tools/contracts-groups.ts`; the lock records both at the synced version. The
   first is one signed `PlayerStart` under a draw registry domain (local chain
   31337), with its `encodeType`, type hash, domain separator, struct hash,
   `startHash` (the start's EIP-712 digest), signature, and signer, a stake and
   a slot beyond 2^53, and the round secret, seed, and result hash that a
   verifier recomputes from it; the second is the engine's `StartIssued` and
   `StartReceived` for that round and start, each with its message, digest, and
   signature, and the runtime signer. `signing` replays both
   ([The cryptography](./the-cryptography.md)); the seed and the result hash are
   the verify page's, which uses none of them yet. The generator gained
   `playerStartVectors` for the catalog, and the sources file of rule 1 needs
   one entry per new group (`player-start-vectors` and
   `player-start-receipt-vectors`). No locked vector changed, so no
   `--allow-vector-change` was needed.

   Still held back at their commits: the Snapshot `signature/` vectors (the two
   Solana vectors, as above), the kernel sets (unchanged at the source), and
   `kernel/public/v1/book-seed` (no group yet; the verify page's slice).

   **The kernel set `kernel/public/v1/book-seed`** (RFC-008's verify page slice,
   #320; the new group read at the backend commit that last touched the file,
   the one the Snapshot schema and the signed start's vectors are locked at, and
   every other group at the commit the lock already named, so no locked file
   moved). One new group, `kernel-vectors-book-seed`
   (`src/vectors/kernel/v1/book-seed.json`), append-only like every vector, on
   the test-only entry as `kernelVectors.v1["book-seed"]`; the lock records it
   under its set id. It pins a signed-start book round's seed,
   `SHA-256("RFC021/seed/v1" ‖ roundId ‖ blockhash ‖ secret ‖ clientSeed)` (the
   tag 14 ASCII bytes, the other inputs 32 bytes each), in two vectors: a signed
   start's inputs, whose seed is the `player-start/v1` vector's, and the same
   inputs under another round id. The verify page replays both through its check
   7's book seed and uses the `player-start/v1` vector's seed and result hash in
   its check 11 (V-24). The sources file of rule 1 needs one entry for the new
   group. No locked vector changed, so no `--allow-vector-change` was needed.

   Still held back at their commits: the Snapshot `signature/` vectors (the two
   Solana vectors, as above; the verify page's V-24 checks need neither), and
   the other kernel sets (unchanged at the source).

   **The two Solana `signature/` vectors** (#244; every group at the backend's
   `main` on 2026-12-02, the signing vectors at their locked commit). Every
   locked file already matched its source byte for byte, so no entry moved; the
   sync adds `signature/create-round-auth-accept-solana` and
   `signature/create-round-auth-entropy-chain-id-solana`, 2 new lock entries
   with the commit that published them. The shell's Solana check had landed
   since the deferral above (its `create-round-auth-solana-vectors` test passes
   checks 1 to 4 for the two vendored Solana rounds), so the accept vector
   passes as it is. The `signature/` replay used to configure each vector's
   source with the vector's own `entropyChainId`; that cannot hold a vector
   whose point is a changed chain id (a production configuration refuses cluster
   102), so the replay now configures each source with the chain id its accepted
   vector carries (Ethereum 1, Solana 101), which leaves every EVM vector's
   replay unchanged and makes `create-round-auth-entropy-chain-id-solana` check
   3's wrong-chain case, refused as `cross-field`. No locked vector changed, so
   no `--allow-vector-change` was needed.

5. **Review before publish.** Every file copied into this public repository is
   reviewed as
   [Never in the public repository](../client-kit.md#never-in-the-public-repository)
   says. The signing vectors use a well-known local test key and are public by
   design; the review still happens. The `signed-action/` vectors also carry
   that kind of key in their own bytes (`testKey.privateKey`, and the `cast`
   commands in `generatedWith` that use it): the well-known account 3 of the
   default local development mnemonic, the same key as `PLAYER_KEY` in
   `signing`'s fixtures, labelled test-only in the vector. They name no host,
   token, or URL other than the public Foundry image. Decided (human review,
   2026-10-17): the vendored `signed-action/` vectors are, with
   `packages/signing/src/fixtures/keys.ts`, the only files that may hold that
   public development key (the AGENTS.md exception). The key is test-only and
   never funded, and the copies stay byte for byte (vectors are append-only), so
   it is never removed or reworded here; any other key in a copied file is
   refused in review.

   Decided (TPO, 2026-12-02): the `player-start/v1` vectors name only their
   signers' addresses, those of the secp256k1 secret keys 1 (the start's action
   key) and 2 (the runtime signer of the receipts), the smallest scalars. They
   are public by construction, test-only and never funded, and they live in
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

   The Solana entropy reads hold JSON-RPC requests and responses made for the
   vectors: round numbers (slots, block heights, a block time), base58 block
   hashes, a JSON-RPC error's code and public message, and, in the two Solana
   Snapshot vectors, the same made-up values as the other Coin Flip vectors (a
   made-up session id, round id, round secret, and seed, the registry's public
   test signer and its signature). They name no host, person, or path (the
   explorer URL is the vectors' `explorer.example.com`), and their descriptions
   say the values are synthetic test values and not mainnet blocks.

   The recorded verify bodies hold the verify API's answers for five rounds of a
   local test stack: made-up round and session ids, hashes, a stub commitment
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
   ASCII currency `USD`, a Solana cluster's public genesis hash, a slot and a
   blockhash made for the vectors, a round secret made for the vectors, hashes,
   signatures, the local chain id 31337 and the made-up verifying contract
   `0x1111…1111`, and the addresses of their two signers, those of the secp256k1
   secret keys 1 and 2 (the smallest scalars, public by construction; no key is
   in the files, and `signing`'s fixtures hold the two for its re-signing test).
   They name no host, person, or path.

   Accepted (human review, 2026-10-16): the signing vectors' `_comment` fields
   name the contracts repository's test tooling. These are names, not contents;
   copies stay byte for byte, so any rewording comes from the source. The
   Snapshot vectors' descriptions that named backend decisions, documents, or
   components were reworded at the source and copied again under the one-time
   pre-release exception (rule 4).

   Issue #4's drift requirement is met by the `contracts` job verifying the lock
   against the committed copies and by the `contracts-drift` job comparing the
   lock with what each environment serves.

## Amended 2026-12-08: the player-seeded start's sets and retiring a set (RFC-009, ADR-015)

- **New sets**, vendored by the rules above and named in the backend's manifest:
  the Snapshot schema `se.snapshot/2` and its vectors, the vectors
  `round-commitment/v1`, `player-start/v2 vectors` and
  `player-start/v2 receipt vectors`, and the kernel's `round-seed` file in the
  existing `kernel/public/v1` group. Their consumers: `signing` (the commitment,
  start, and receipt vectors, T-62), `snapshot` (version 2's vectors), the shell
  and the verify page (through the same files), and the e2e suite's fake Play
  API, which answers from them (it cannot sign for the engine).
- **The Play API and verify API documents** are re-vendored with the bet's new
  field, the sessionless start route, and the new verify data (`startRule`, the
  commitment, the start, and the receipt).
- **Retiring a set** (ADR-015, decision 6): only in the step that deletes the
  code that reads it, only after the backend has stopped publishing it (so the
  `contracts-drift` job's manifests agree), in one release, never by editing a
  file in place, and a retired name is never reused. Sets the verify page needs
  for old rounds stay. **Retired** in the step that deleted the kit's chain
  reads: `entropy/v1/solana/*` (the four reads); the Solana Snapshot vectors
  stay with `se.snapshot/1`.
- **Before the sync**: the sync reads committed files at a ref, so the backend's
  contract files must be committed there; the lock names a commit on the
  backend's main branch once its change has merged.

## Amended 2026-12-09: the operator's autoplay policy in the Snapshot (W-61)

- **What the sync brings**, vendored by the rules above: the `se.snapshot/2`
  schema's `AutoplayPolicy`, an optional `context.autoplay` (`counts`,
  `minIntervalMs`, `requireLossLimit`; the backend's operator autoplay policy
  change, ADR-072, named only), and its vectors under
  `packages/contracts/src/vectors/snapshot-v2/`: 4 valid
  (`context-autoplay-book`, `context-autoplay-on`, `edge-autoplay-one-count`,
  `edge-autoplay-widest`) and 11 invalid (`autoplay-count-above-max`,
  `-count-fraction`, `-count-string`, `-count-zero`, `-counts-empty`,
  `-counts-nine`, `-interval-above-max`, `-interval-negative`,
  `-loss-limit-missing`, `-null`, `-unknown-member`). The schema's copy and each
  new file are pinned in the lock at source commit
  `35bd74388c5a9ea4d208a68fc3d47e540799cc04`, the backend's commit that last
  touched that file, as the lock's convention is. Their consumers: `snapshot`
  (version 2's vectors), the shell (`autoplayPolicyOf`), the Wrapper's component
  tests, and the e2e suite's fake Play API, which lays the policy from
  `context-autoplay-book` over its Snapshots.
- **The Play API document is deliberately not synced**: the backend's newer one
  carries an unrelated, description-only change, and auto play does not need it.
  It stays at its pinned commit.
- **Rule 5, the review of the new vectors** (checked on the 15 files by this
  change's documenter, to be confirmed in human review): the only hosts are
  `example.com` names (`luckybet.example.com` for the lobby and the deposit,
  `assets.superengine.example.com` for the avatar); the other values are made up
  (the session id, the display name `Kai`, `EUR`, the amounts, the language and
  country codes, the counts and intervals). No credential, key, person, email,
  path, or internal name appears; the descriptions name no backend component.
- **Exception.** Decided by the maintainers on 2026-12-09: the kit ships before
  the backend change merges, because the field is optional and auto play is off
  without it. The pinned commit is on the backend's unmerged pull request for
  the operator autoplay policy change (ADR-072), not on its main branch,
  contrary to "Before the sync" above.
  - **Why:** the field is optional and fail-closed. Without `context.autoplay`
    auto play is off, so shipping the kit first is safe, and the backend's own
    rollout keeps the field off behind its switch until the kit release is out.
  - **The tracked re-sync:** after the backend's change merges, the kit re-syncs
    from its main commit. If the merged files differ from the pinned ones, the
    vectors already released stay as they are (append-only), and the difference
    comes as new vectors or a new schema version.
  - **A known consequence:** the `contracts-drift` job reports the new vectors
    as missing on each environment until that environment serves them.

## Amended 2026-12-14: every loser of a played step in the Snapshot

- **What the sync brings**, vendored by the rules above: the `se.snapshot/2`
  schema's optional `config.steps[].losingIndices` (every losing option of a
  played step, at least one, each an integer of at least 0; the backend's
  `losingIndices` change, decided by its owner on 2026-12-11, named only), and
  its vectors under `packages/contracts/src/vectors/snapshot-v2/`: 3 valid
  (`losing-indices-one-loser`, `mines-active-row2`, `mines-lost-row2`) and 5
  invalid (`losing-indices-empty`, `-negative`, `-not-array`,
  `-of-unplayed-step`, `-while-starting`). The schema lists the member in the
  same blindness rules as `losingIndex`: never on `idle` or `starting`, and on
  `active` and `resolving` only on a step with `selectedIndex`. `losingIndex`
  stays, but the backend now sends it only on a step with exactly one loser,
  equal to the one item of `losingIndices`; a step with several losers (a Mines
  board) has `losingIndices` alone. The backend promises the items distinct,
  ascending, and below the step's `optionCount`; the schema checks none of
  these, and neither does the kit. The schema's copy and the 8 new files are
  pinned at source commit `2f46fcbb64b8d47bf2bb2fe5fa21469d220503b1`. Their
  consumers: `snapshot` (version 2's vectors, and a bound on the new member:
  [the snapshot package](./the-snapshot-package.md), "Bounds"). The game's copy
  of the Snapshot does not carry the member: the controller allow-list (W-38)
  does not name it, so a game still sees a step's losers only through
  `losingIndex`, as before.
- **Every other group was read again**, at the same backend commit, the signing
  vectors at their locked commit, and the Play API document at
  `3107e333089618bf372022fca710bd760c895e17`, a commit on the backend's main
  branch whose document is byte for byte the locked one. No other file's content
  changed, and no flag was needed. 56 lock entries whose content did not change
  now name the main-branch commit that last touched them, where they named a
  commit of a pull request since merged (or, for the Play API document, a commit
  no longer in the backend's history): 40 at the player-seeded start's merge
  commit `42b65916c484227463f70604124478f781e003f9` (34 `se.snapshot/2`
  vectors, the `se.snapshot/1` schema, the verify API document, the kernel's
  `round-seed`, `round-commitment/v1`, and both `player-start/v2` files), 15 at
  the operator autoplay policy's merge commit
  `c75a8a234519cbfcc07c208f11a3d4a2bd924a36` (its `se.snapshot/2` vectors),
  and the Play API document at the commit named above. This is the tracked
  re-sync of the 2026-12-09 exception above: the merged files are the pinned
  ones.
- **The Play API document is deliberately not synced**: the backend's newer one
  carries unrelated changes, and the kit validates a Snapshot against the
  Snapshot schema, never against that document (only `play-client`'s test
  fixtures type their bodies by it).
- **Rule 5, the review of the new vectors** (checked on the 8 files, to be
  confirmed in human review): the only hosts are `example.com` names
  (`luckybet.example.com` for the lobby and the deposit,
  `assets.superengine.example.com` for the avatar); the other values are made up
  (the session id, the round id, the display name `Kai`, `EUR`, the amounts, the
  language and country codes, the steps). No credential, key, person, email,
  path, or internal name appears; the descriptions name no backend component.
- **Exception.** Decided in human review on 2026-12-14: the kit ships before
  the backend change merges. The pinned commit is on the backend's unmerged
  pull request for the `losingIndices` change, not on its main branch, contrary
  to "Before the sync" above.
  - **Why:** the backend serves the member with no setting from the deploy that
    carries it, and the kit refuses a Snapshot with a member its schema does not
    know (rule 4). So the order is fixed: this sync is released to a Wrapper
    first, and the backend merges after it. A tab open on an older Wrapper at
    that deploy refuses its next Snapshot with a played step until it reloads,
    which the backend's owner accepted.
  - **The tracked re-sync:** after the backend's change merges, the kit re-syncs
    from its main commit. If the merged files differ from the pinned ones, the
    vectors already released stay as they are (append-only), and the difference
    comes as new vectors or a new schema version.
  - **A known consequence:** the `contracts-drift` job reports the new vectors
    as missing, and the schema as changed, on each environment until that
    environment serves them.
