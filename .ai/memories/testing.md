---
description: How tests are organized and how to add one. Read before writing or changing tests.
last-verified: 2026-11-30 (the verify page's check 10, items 1 to 7 and 9: unit tests over the signing vectors, page-written lists on the vendored `derive` terms, and an ephemeral `createSigner` key, the verdict requiring check 10 to match, #292; the `contracts-drift` job built, #138: its rule, its origin secrets; earlier: 2026-11-30 (a stub store kept across runs for the release tests, #192; two Firefox e2e specs marked slow with their reasons, #233; earlier: 2026-11-24 (the wallet-linked staging round run by an agent, relayed or headless, its pitfalls and pass criteria; a voided staging round from a backend delay; earlier: 2026-11-23 (Playwright 1.65: its Firefox build moves the focus out of a focused frame on a parent's `focus()`, `FOCUS_FROM_FRAME` all "moves to the element"; earlier: 2026-11-21 (RFC-007 slice 7: the `prod-check` scripts test's production pins are Solana-only, as production's first document; #220 S7: VT-16 on the verify page, the closed body reader; #220 S6b: T-47 in apps/signing-page, T-50's signing-page half in two specs, the WebKit-on-macOS keyboard note; earlier: 2026-11-20 (#220: T-43 to T-51 and VT-16 for the wallet delegation, the replay wallet over the vendored key-delegation vectors; earlier the same day: 2026-11-20 (RFC-007 slice 4, VT-13 and VT-14: base58's vectors, the verify page's Solana chain read on a fake endpoint set and a manual clock; slices 2 and 3, T-40 and T-41: the Solana tip check against `fixtures/fake-solana-rpc.ts`, the Wrapper transport's Solana calls; RFC-007 slice 1, T-39: the chain kind's parity cases, `production-cluster` in both validators, `tools/solana-clusters.test.ts`, the fail-closed guards' tests over self-consistent rounds (the verify page's `fixtures/issued-round.ts`); earlier: 2026-11-18, `tools/commit-msg-hook.test.ts` over `.githooks/commit-msg`, a `test:tools` input; 2026-11-17, T-36: the play token's lifecycle in the browser, `t36-token-lifecycle.spec.ts`, on a page clock paused before load; the fake's `advanceServerTime`, `setTokenLifetime` (`harness/fake-play-time.ts`), and `Served.tokenIndex`; the paused-clock caveat re-checked in Chromium, WebKit, and Firefox, and corrected; RFC-006 slice S3: T-37 and T-38, `signing`'s `key-delegation*.test.ts` and `same-hex.test.ts` over the provisional constants in `fixtures/provisional-key-delegation.ts` until S2 vendors the `key-delegation/v1` vectors; the production check before publish: `tools/pages-prod-check-workflow.test.ts`, `tools/pages-prod-check-scripts.test.ts`, `tools/pages-config-origins.test.ts`, `apps/wrapper/src/pages-config-rules.test.ts`; contracts sync: `book-table.test.ts` validates `book.table`, `verify-api-patterns.test.ts` holds `BookTableRow` and the 250,000-row cap to the document, `contracts-lock.test.ts`'s `KERNEL_SETS` gains `book-table-commitment`, the e2e fakes list nine kernel sets and carry a made-up `table`; 2026-11-13, RFC-005: T-29 to T-35; the shell's `controller-layout.test.ts`, `autoplay-run.test.ts` over `fixtures/autoplay.ts`, `play-session-autoplay.test.ts`; the Wrapper's `bet-stepper.test.ts`, `fairness.test.ts`, `fairness-view.test.ts`, `autoplay-bar.test.ts`, `bar-controls.test.ts`, `stage-layout.test.ts`, `environment-config-autoplay.test.ts`, the rewritten `stylesheet-contrast.test.ts`; `fixtures/screen.ts`'s `controls` leaves out the bar's furniture; `wired` takes a document and a stage layout; earlier: 2026-11-10, ADR-011: a framed Wrapper whose `location.ancestorOrigins` proves a single listed parent opens with no `hello`, still required where the list is missing; earlier: 2026-11-09, the Snapshot schema's `cashOutValue` and its vectors synced from se-backend `c4a4801`, the Wrapper's rendering of it now live; T-12 and `t27-cash-out-amount.spec.ts` over the vendored quote vector; earlier: 2026-11-03, VT-12, `earlierPins`: `tools/config-parity.test.ts` holds the page and the Pages tool to one rule for the field the Wrapper refuses; check 3's tests use the vector's pair as the earlier pair, since it is the only pair with a signature; 2026-10-30, cash-out-value.test.ts, the cash-out value on the bar's control; earlier: 2026-10-30, the single screen, RFC-004: the readiness signal of the e2e helpers, `fixtures/screen.ts`, T-25, T-27, T-28's Wrapper half, `t14a-inert-frame.spec.ts`; earlier: 2026-10-29, kernel sets of se-backend bc4f4adf, #156: check 5 replays `round-secret-hash`; earlier: verify book rounds, #156: VT-11's `book-*.test.ts` over `fixtures/book-body.ts` and `fixtures/book-run.ts`, check 5 and 7 replaying `kernel/public/v1/seed`, the canned book rounds and `verifyRounds: "book"`, `verify-page-book.spec.ts`, VT-6's book round; Snapshot contract re-vendor at se-backend `80ac5b8`: T-5 also checks that every issue of an `invalid/` vector is at or below its `failsAt`; 2026-10-28, #133: the release and production workflow tests of ADR-009; #146 book contract re-vendor: the placeholder filters removed, T-24's `won` and `lost` runs on `valid/book-lifecycle-*` in all three projects, at se-backend `65f9086`; 2026-10-27, preview run evidence: the run at the pin, the browser names not yet measured on the job runner; preview mode of the e2e suite pull request, RFC-002: the `preview` project, `preview-support/`, `preview-guard/`, `tools/e2e-preview-*.test.ts`, the reference game plays any `steps` round; verify e2e rows VT-6 to VT-8 pull request: the link, accessibility, and policy and SRI specs, the `verifyPolicy` option; recorded verify rounds pull request: the backend's won and lost rounds in the e2e fake; verify API document pull request: the verify API document vendored into `contracts`, `apps/verify` reads its `RoundVerification`; verify e2e fake pull request: the fake verify API, the canned rounds, VT-5's rows; verify page states pull request: the states, view, checks 1 to 4, and verify API read tests of `apps/verify`; operator launch contract pull request, #42: T-9a's unit, component, and e2e cases, the fake operator page, the mutation checks; verify kernel pull request: `apps/verify` replays `kernelVectors.v1`; re-read after a drop pull request: T-20, `snapshot-reread.test.ts`, the fake's `snapshot-version`; fairness kernel vectors pull request: `kernelVectors.v1`, replayed by no test until the verify page; e2e fake round pull request: the round harness, the fake RPC, the round rows; reference game import guard pull request: the exact Vite helper ids and the copied-asset cases of `build.test.ts`; shell cancel fold-in pull request: the session cancel tests over disagreeing RPC endpoints, the Wrapper's cancel-states tests, the mutation checks; Wrapper session pull request: the session's tests on a manual wall clock, the Wrapper's fake session, the browser rows on the release bundle, `redeemAgain`; reference game pull request: the game's unit, component, and build tests, the game-page e2e smoke, the type-only subpath check; release dry run pull request: the tarball check, the tar module, the Wrapper artifact; shell round flows pull request: the scripted Play API transport and the typedData vectors through the flow; e2e harness pull request: the fake Play API, the secret scan, axe, the network control; Wrapper configuration and rendering pull request: the component tests; play-client cancel pull request: the cancel cases; shell entropy chain id pull request: the tip check's chain id; play-client operations pull request: the fake Play API server)))))))
---

# Testing (agent context)

Rules: [specs/client-kit/testing-and-ci.md](../../specs/client-kit/testing-and-ci.md) and the
[Wrapper test plan](../../specs/wrapper.md#test-plan); procedure for adding
tests: [write-tests skill](../skills/write-tests/SKILL.md).

## Orientation

- **Unit** (Vitest) beside the code of each package: no real network, disk,
  timers, or clock; inject a clock and a random source; one behavior per test.
- **Vector replay:** wire and crypto formats are tested by replaying vendored
  vector files (signing vectors, Snapshot `valid/`, `invalid/`, `signature/`,
  and `typed-data/` vectors) read through the test-only entry of the `contracts`
  package. The `signed-action/` vectors (`snapshotVectors.signedAction`) are
  replayed by `signing`'s and the shell's `cancel-vector.test.ts` (the Coin
  Flip `PlayerCancel`) and `cash-out-vector.test.ts` (the Cash or Crash
  `PlayerCashOut`, with its pick's chain from the round's `readyHash`). The
  Cash or Crash round won on its last row has no `signed-action/` vector (nothing
  is signed after its last pick): `signing`'s and the shell's
  `last-row-vector.test.ts` replay its three `typed-data/` picks and their chain,
  and the shell's also that nothing is offered or signed after the last;
  `tools/contracts-signed-action.test.ts` checks their pairing with `typed-data/` and `valid/` and that their embedded
  key is signing's `PLAYER_KEY`. The fairness kernel's public vectors
  (`kernelVectors.v1`) are replayed by the verify page's unit tests
  (`apps/verify/src/*.test.ts`, VT-2, through `src/fixtures/kernel-vectors.ts`;
  each set's vector count is asserted so none is skipped), with StepsDerive
  written there, never in `contracts`; `signing`'s `keccak.test.ts` checks the
  seeds they name as `keccak256` of a text. Checks 5 and 7 are tested with
  evidence built from those vectors (the reference seed, and Coin Flip's
  (2, 1) from the n = 2, k = 1 derive chain); `roundSecretHash` replays
  `kernel/public/v1/round-secret-hash` (`kernel-v1.test.ts`, its
  `secret-length` refusals included), and check 5's evidence takes the
  reference secret's commitment from that set. `coin-flip-payout` is replayed
  in full by `coin-flip-payout.test.ts` (plus the input checks no vector
  reaches), and check 7's payout comparison by `outcome-payout.test.ts`
  (OQ-B9); `fairness-checks.test.ts`'s Coin Flip evidence takes its bet and
  terms from that set. `fairness-run-steps.test.ts` replays every `derive`
  vector as a played path (the seven under the reference seed through
  `recomputeFairness`, with `seed/reference` and `round-secret-hash/reference`
  as reveals, the other two seeds through `compareLosers`), and holds a
  page-written Cash or Crash `[3, 3, 4]` glue round that reaches V-8's
  `payout-not-recomputed`, never "matches" (#290). `weighted-draw` and `book-draw` (its draw half; the three vectors whose
  error is the payout's are replayed for their draw) are replayed by
  `weighted-draw.test.ts`, `book-table-commitment` by `table-commitment.test.ts`,
  and `steps-payout` (vendored, not replayed: #290) by `steps-payout-vectors.test.ts`
  (its shape only); the five recorded verify bodies by
  `recorded-steps-bodies.test.ts` (the body reader, `closeAuthorization`
  included; their `randomness_target` and `onchain_record` checks cannot be
  reproduced against a cluster); and check 8 end to end by `book-draw-check.test.ts` over page-written glue
  fixtures (a vendored draw with the page's commitments, vendored commitments
  with the page's draw: each half is pinned by the vectors). `book-table.test.ts`
  validates `book.table`. The kit has no rule that a vendored set must be replayed: the catalog
  imports every set, and `tools/contracts-lock.test.ts`'s `KERNEL_SETS` checks
  each is locked under its set id. The e2e recorded rounds have a `payout` tamper (check
  7). A book round's
  checks 5 and 7 (`book-verdict.test.ts`) replay the `seed` set through the
  page's whole run: the seed from each vector's block value and secret, and
  `roundSecretHash` as SHA-256 of each vector's seed against its `seedHash`. ShuffleDraw's
  rejection limit, which the `shuffle-draw` set states, has its own unit tests
  (`drawLimit`, `acceptDraw`), since no vector rejects. VT-10, the verify page's shared-origin rule, is a text scan
  in `tools/shared-origin.test.ts` over `apps/verify`'s non-test sources and
  HTML (comments and strings included). Checks 1 to 4 replay the Snapshot
  `signature/` vectors (`src/fixtures/rounds.ts` writes them as the verify API's
  `RoundVerification` body, `fixtures/verify-body.ts`, since no vendored vector
  is a verify API body, and parses that through the page's own verify API
  read; `tools/verify-api-patterns.test.ts` holds the reader's patterns to the
  vendored document). A case that needs a round signed for another source or
  chain (a `solana` round on 101, staging's `anvil`) issues it again with a
  registry key drawn at run time from a seeded source
  (`fixtures/issued-round.ts`, the shell's `issueRound` approach, since the
  page cannot import the shell), so checks 1 to 5 hold and only the check
  under test fails; never rewrite a signed field of a vector and leave the
  signature stale. The page's states are tested on an injected `fetch`,
  clock, and address bar (`page-state.test.ts`, `page-state-config.test.ts`, and the driver `fixtures/page-controller.ts`), and its view in jsdom
  (`render*.test.ts`, with `// @vitest-environment jsdom`, VT-4; axe, keyboard,
  and zoom are the browser rows, not built). The stylesheet's V-14 rules are
  checked from `tools/verify-page-styles.test.ts`, since `apps/verify` has no
  Node types. `tools/config-parity.test.ts` runs one shared set of
  configuration documents (`tools/fixtures/config-documents.ts`) through the
  Wrapper's and the verify page's validators and requires the same verdict and
  issues (V-3), the chain kind's cases (RFC-007) included;
  `tools/solana-clusters.test.ts` loads both Solana genesis tables by path and
  holds them to the shell spec's table; the verify page's Solana chain read
  (VT-13, VT-14) runs on `fixtures/solana-rpc.ts`, a scripted fake endpoint set
  on a manual clock (`advance` fires due timers in order, so a test can place an
  answer just before a 15 s deadline), with synthetic answers (RFC-007's base58
  vectors as `blockhash` texts, a synthetic Solana book round for check 7); the
  vendored `entropy/v1/solana` reads (`entropyVectors.solana`) replay in
  `chain-read-solana-vectors.test.ts` through `fixtures/entropy-vectors.ts`
  (the calls the vector records, in order, and its value or `ledger-gap`); the
  shell's `create-round-auth-solana-vectors.test.ts` replays the two vendored
  Solana Snapshot rounds through W-26's checks 1 to 4; `earlierPins` (V-3b) is the one field
  apart, with its own cases there that also run the Pages tool; `test:tools` builds `contracts`, `signing`, and `shell` first
  for it. Only tests may import that entry, and no
  vector may reach a bundle (a lint rule and a build check). Prefer adding a
  vector to adding a one-off assertion.
  Released vector files are never edited. The vectors were produced by an
  independent implementation in another language; that independence is the
  point, so do not regenerate them from this repository's code.
- **Component** (Vitest with jsdom): the Wrapper renders every valid Snapshot;
  accessibility checks on components. The reference game's tests
  (`apps/reference-game/src/*.test.ts`) drive the controller and the page with
  a fake parent (`src/fixtures/parent.ts`: records posts, delivers a message
  from the parent or any other source and origin) and hand-written game copies
  of the Coin Flip Snapshots (`src/fixtures/snapshots.ts`): the game's tests may
  import only types from the kit, so no vector and no shell code. `build.test.ts`
  (Node environment) runs the real Vite build of the app in memory and the
  package-import guard over scratch sources under `tmpdir()` (a kit or
  third-party package fails a build, `vite/module-runner` included; the dev
  server still resolves a third-party one, so tests may import `vitest`).
  `package-import-guard.test.ts` holds the copied-asset cases (`new URL`, CSS
  `url()`, HTML `<img src>`, a file under 4 KiB, a symlinked `<img src>`), the
  worker cases (a worker importing a kit file or a third-party package; the
  guard is in `worker.plugins`), the `packagesDirFor` path cases (a space, a
  non-ASCII character), and runs the guard's `generateBundle` hook on its own.
  The scratch root has a stand-in package `node_modules/scratch-dep`, so an
  unguarded bare import would resolve and build. Both use `src/fixtures/scratch-build.ts`:
  scratch builds with the game's own `vite.config.ts` (its guard and
  `assetsInlineLimit: 0`), in a real-path scratch directory (Vite resolves a
  relative URL from its importer's real path, and macOS's `tmpdir()` is a
  symlink), treating `*.md` as an asset because the kit packages hold no
  image. `plain-data.test.ts` and the
  accessor and sparse-array cases of `protocol.test.ts` exist because those
  parser mutants survived the message-level tests; keep them.
  `tools/type-re-exports.test.ts` runs the inline-type re-export check over the
  repository (oxlint has no non-type-aware rule for it).
- **Signing tests** (`packages/signing/src/*.test.ts`) read vectors through
  `src/fixtures/vectors.ts` and `src/fixtures/typed-data-vectors.ts` (the only
  importers of the test-only entry there; `typed-data.test.ts` replays every
  `typed-data/` vector byte for byte in hex and base64)
  and use the two public development keys in `src/fixtures/keys.ts` via an
  injected random source. Tests are typechecked by `tsconfig.test.json` (Node
  and Vitest types); `tsconfig.json` covers the shipped source only, so the
  source cannot use Node or DOM globals. oxlint forbids conditionals in test
  bodies: put branching in module-level helpers. `KeyDelegation`'s tests (T-37,
  T-38, T-51) replay the vendored `key-delegation/v1 vectors` from
  `contracts`' test-only entry (S2 deleted
  `src/fixtures/provisional-key-delegation.ts`; `src/fixtures/key-delegation-vectors.ts`
  narrows the file): the accepted case, the refused high-`s` twin and `v` 0
  normalized to its canonical signature, `v` 1 read as 28 (another wallet),
  and the refused cases a caller refuses (`key-delegation-vectors.test.ts`);
  `readKeyDelegationNotices` on `contracts`' runtime entry and refused variants
  (`key-delegation-notices.test.ts`); the zero-address case mocks Keccak-256 in
  its own file, as `zero-address.test.ts` does. The sync's notices rule:
  `tools/contracts-notices.test.ts` (matched by id) and
  `tools/contracts-notices-closed.test.ts` (fail-closed cases), over
  `tools/fixtures/contracts-sync.ts`; `snapshot`'s
  `key-delegation-codes.test.ts` holds the three `KEY_DELEGATION_*` codes.
- **The wallet delegation** (#220; T-43 to T-51, VT-16): no real wallet and
  no key. The accepted key-delegation vector's action key is the
  signed-action test key the seeded random source already gives, so a fake
  redeem of the vector's session and expiry makes the shell's typed data the
  vector's own. That expiry, 1795000000 (2026-11-18 11:06:40 UTC), is
  already past, so unit tests start their injected clock before it, and T-50
  fixes the browser clock before it with `page.clock` before the page loads,
  as the round rows do. A **replay wallet** (a stub EIP-1193 provider announced
  through EIP-6963) answers the vector's `wallet` and, only for exactly the
  vector's `typedData`, its signature. Waits (10 s for `ready`, 500 ms
  `closed` polling, the signing page's 10 s, 1 s discovery, and 3 s revoke)
  run on injected clocks. T-50 serves the release's `signer/` at its own e2e
  origin under its real `headers.json` policy. T-43 (S4) spans three suites:
  `play-client`'s `operations-start-delegation.test.ts` and its fake's strict
  `keyDelegation` decoding, the e2e fake's (`fake-play-key-delegation.spec.ts`,
  vectors read by `harness/key-delegation-vectors.ts`), and the Wrapper's alert
  for the three codes (`key-delegation-errors.test.ts`). T-44 and T-45 (S5)
  are the shell's: `fixtures/delegation.ts` opens a session keyed with the
  signed-action test key (its bytes read from `contracts`' test-only entry at
  run time into `scriptedRandom`, never written down), a redeem of the
  vector's session and expiry, `signingPageOrigin`, and pending notices
  accepted, and gives a fake window that records `postMessage` and `close`;
  `delegation-*.test.ts`, `session-delegation*.test.ts`,
  `round-verification-delegation.test.ts`, and `round-flow-delegation.test.ts`
  hold them. A 422 the shell reads must be a valid `PlayProblem`
  (`retryable: false` outside 503), or it is `rejected`, not a refusal. Since
  S5 the key is drawn at the session's open, so a test that counts draws sees
  one right after the open (T-3, T-13). T-46 (S6) is the Wrapper's:
  `fixtures/fake-delegation.ts` scripts the use case on the fake session and
  gives jsdom's `HTMLDialogElement` the `showModal` and `close` it lacks
  (`installDialog`; jsdom has no `matchMedia` either, so the media queries are
  injected); `fixtures/delegation-ui.ts` wires the UI with a recording
  `window.open`; `delegation-*.test.ts`, `consent-dialog.test.ts`, and
  `environment-config-delegation.test.ts` hold it, and the shared documents of
  `tools/fixtures/config-delegation-documents.ts` hold the verify page to the
  same verdicts. The dialog's axe audit runs in the browser: T-50's Wrapper
  half (`t50-delegation.spec.ts`, S6: the dialog, and a blocked window with
  `window.open` stubbed to record its call and the click's
  `navigator.userActivation`). T-47 (S6b) is the page's own Vitest suite in
  `apps/signing-page/src/`: a manual clock (`fixtures/fake-clock.ts`), a stub
  provider (`fixtures/stub-wallet.ts`), the accepted vector read at run time
  (`fixtures/accepted-vector.ts`), a jsdom host whose fetch settles in
  microtasks (`fixtures/page-host.ts`), the wallet port's zero-call test, and
  a text scan of the page's sources (`page-sources.test.ts`). The vector
  spells the action key in lowercase and the expiry as a number, the page
  sends EIP-55 and a decimal string: compare them as signing's own vector
  test does. T-50's signing-page half (S6b) is two specs:
  `t50-signing-page.spec.ts` opens the page from a click on a stand-in at
  `PAGES_ORIGIN` (`harness/signer-opener.ts`) and audits each state, and a
  COOP header leaves it without its opener (skipped in Playwright's WebKit,
  which keeps the opener); `t50-delegation-signed.spec.ts`
  runs the Wrapper on the round harness (`harness/delegation-round.ts`: the
  fake's `redeemAs` answers the vector's session, `page.clock` is installed at
  `FAKE_NOW`, before the vector's expiry). `harness/signing-page.ts` serves
  `signer/` as the deploy lays it out, `harness/replay-wallet.ts` is the
  wallet (`hold` keeps its signature or revoke back for the waiting states).
  The 1 s of looking for a wallet is too short to audit. Once it answers,
  the page closes its own window (SP-9: Chromium and WebKit do not let the
  Wrapper close a window that dropped its opener), so a test reads the
  window's state (the wallet's calls) before releasing the answer. No T-50
  test waits in real time: the states spec installs `context.clock` at
  `FAKE_NOW` (one clock for the stand-in and the popup) and runs it forward
  (`runFor` 10 s and 1 s); the round harness's `openSigningWindow` and the
  window-closed case use `advanceUntil` and `runFor`. VT-16 (S7) is the
  verify page's: check 9 reads no clock (the expiry is compared with
  `acceptedAt`, never the time), so its tests inject none.
  `key-delegation-check.test.ts` reads the vendored
  `coinflip-active-key-delegation` vector's object from a body
  (`fixtures/verify-body.ts`' `delegatedBody`: the won body, the same round
  and `newRound`) and passes the check a test list of notices for the
  unlisted and retired cases; the refused `key-delegation/v1` vectors give the
  high-`s` and `v` 0 or 1 signatures, and the whole set replays through the
  check in `key-delegation-vectors.test.ts`, each refused vector pinned to the
  comparisons it fails (`a notice not in the list` fails on `noticeHash`: the
  vector carries no notice text). The shared helpers (`run`, `failing`) are in
  `fixtures/delegation-check.ts`. A changed `noticeHash`, `sessionId`, `expiry`,
  or `actionKey` makes the canonical signature recover another wallet (`wallet`
  fails, `signature` still matches). `verify-body-closed.test.ts` adds a field
  at every closed object of the document; it deep-copies the base body first,
  since the book fixture shares `BOOK_TABLE`'s rows between bodies. The default
  `bookBody` carries no `book.table` (so check 8 is not checked and its made-up
  commitments are only shown); a test that needs a table sets one.
  `tools/verify-api-fields.test.ts` holds each reader's exported `*_FIELDS`
  object to its schema's `properties` in the vendored document (a line-based
  read of the YAML, no parser, shared in `tools/verify-api-document.ts`) and
  fails on a nested object other than `KeyDelegationEvidence.domain`;
  `verify-body-maximal.test.ts` reads a body with every optional field, the list
  derived from the document (`properties` less `required`). A signature that
  recovers to the zero address cannot be made for the page's `signing` build, so
  `key-delegation-check-zero-address.test.ts` replaces `recoverKeyDelegation`
  with `signing`'s `zero-address` refusal (proven in `signing`'s own test). The
  browser rows (`verify-page-key-delegation.spec.ts`, axe included) serve
  `harness/verify-delegated-rounds.ts`, the canned matching round plus the
  vector's `proofs.keyDelegation`.
- **WebKit on macOS does not Tab onto buttons** (its default keyboard
  setting), so local `SE_E2E_PROJECT=webkit` runs of the keyboard specs fail
  on a Mac (14 known failures, also on `main`); CI's Linux WebKit is the
  reference.
- **The wallet-linked staging round, run by an agent** (the manual part of
  step 5 of the release runbook's
  [Turning on the wallet delegation](../../runbook/client-kit-release.md#turning-on-the-wallet-delegation)).
  Preferred: the human's own Chrome through the agent's browser relay; the
  human signs in to the tester lobby and approves the connection and the
  signature in their own test wallet, the agent drives the lobby, the Wrapper,
  the bet, and the verify page (this also runs SP-8's EIP-6963 discovery
  against a real wallet extension). Headless: the e2e package's Playwright
  Chromium with a throwaway EIP-6963 wallet injected by a context-level init
  script guarded to the signing page's origin (a page-level script does not
  reach the popup); its key is fresh and random, made in the page, never
  written anywhere, and holds no funds. Self-test it first: its EIP-712
  signature of the vendored accepted key-delegation vector must recover to its
  own account through `signing`'s `recoverAddress`. The lobby credential is
  the human's to enter, never in chat, a repository file, or a log. Pitfalls:
  Playwright's headless WebKit opens no popup (the Wrapper says the signing
  window could not connect), so use Chromium; listen for the signing window's
  `close` before the wallet click (it closes itself right after answering,
  SP-9); `getByText` on the Wrapper's status text also matches its hidden
  live-region copy, so wait on `document.body.innerText`; Chromium's "Unsafe
  attempt to initiate navigation", when the shell's `close()` runs after the
  page closed itself, is expected. It passes when the Wrapper says the wallet
  is linked, `rounds:start` carries `keyDelegation`, the round ends, and its
  verify page shows checks 1 to 7 and 9 matching (9 is the wallet link; the
  notice `en-draft-1` reads `pending` on staging).
- **A voided staging round is often a backend delay, not the kit.** A round
  that stays on "Preparing the round" past "taking longer than expected", is
  voided with its stake returned, and whose verify page shows checks 4, 5, and
  7 not checked (never ready), while `rounds:start` and every snapshot poll
  answer 200, failed inside the backend. Timing alone can make a linked round
  fail beside a plain one that passes. Ask the backend team to check the round
  before suspecting the kit.
- **e2e** (Playwright): win, loss, cash-out, offline, typed errors, two tabs,
  the sandbox, accessibility, the play token's lifecycle, and a scan that no
  secret reaches the page, logs, or storage. They run against an in-repo
  **fake Play API** that answers from the contract's vectors, so a public CI
  job needs no private service.
  Preview-stack e2e runs elsewhere, against a pinned commit of this repository:
  the `preview` project (RFC-002, `e2e/tests/preview/`, support in
  `e2e/tests/preview-support/`) is defined only under the launcher's entry
  marker, reachable only through `pnpm test:e2e:preview`, refused by the generic
  routes, and never part of `pnpm check`; its hermetic tests live in
  `e2e/tests/preview-guard/` (they run in every fake project; the ones that need
  a socket use a loopback test server, in a browser of their own with the
  preview flags, Chromium only), and `tools/e2e-preview-*.test.ts` prove the
  boundary (script closure, config, imports, launcher, and that every preview spec awaits `secretScan.expectClean()`, `e2e-preview-specs.test.ts`). The test's own verify API read (`verify-read.ts`) checks the allow-list first and follows no redirect. Chromium applies
  `--host-resolver-rules` to IP literals too: an IP-literal host needs its own
  `EXCLUDE` (IPv6 without brackets). Playwright 1.64.0 loads the config in the
  runner and in every worker. Preview specs never import the fake Play API, the
  fake verify API, the fake RPC, or the round checks; no `harness/` module
  imports `preview-support/`. The backend's first real run (kit commit `9c305bbd`)
  passed T-10, T-11, and T-12 and the preview-guard specs in 19.1 s; its one
  failure was the checkout path having a `preview` directory in it: Playwright
  matches a string `testMatch`/`testIgnore` against the absolute path, so
  `preview/**` selected every spec under the preview project (and would have
  ignored every spec in the fake ones). The config now uses one regular expression
  anchored to the tests directory (`previewSpecPattern`), and
  `tools/e2e-preview-checkout-path.test.ts` lists specs with the real Playwright
  in a copy whose path has a `preview` directory. Timeouts are set from that run
  (test 2 minutes, run 15 minutes, hook 15 s, step 30 s). The run at the pin
  (`0693bc79`, 2026-10-26, not in the backend's CI job) selected exactly T-10 to T-12 and passed in
  about 1.5 s; the backend's job has not run in CI yet, so the browser's four
  environment names are not yet measured on its runner. Runbook:
  `runbook/preview-e2e.md`.
  The harness is `e2e/tests/harness/` (spec: testing-and-ci.md, "The e2e
  harness"); import `test` and `expect` from `harness/fixtures.ts`, never from
  `@playwright/test`. Every test is hermetic automatically (all origins are
  context routes under `.test`; any other request fails the test) and has the
  seeded `crypto.getRandomValues` (`randomDraws`). On request: `fakePlayApi`
  (script answers with `answer`/`answerEvery`: `valid/` vectors by name,
  `snapshot-version` (a `valid/` Snapshot with only its `version` replaced,
  checked against the schema's `version`; T-20's dropped answer),
  `network-failure`, `hang`; an unscripted call fails the test, clear expected
  ones with `takeUnexpected`), `secretScan` (call `allowLaunchNavigation` for
  the launch URL, then `expectClean`; a channel it cannot read is an
  `unreadable` finding, only a `SecurityError` in an opaque frame is excused;
  WebSocket URLs come from the hermetic guard, which closes every socket), and
  `network`. A test that makes a refused request or socket on purpose clears
  it with `hermetic.takeRefused()`. Behind the routes, the Chromium project
  runs with `--host-resolver-rules=MAP * ~NOTFOUND` (`harness/browser-flags.ts`):
  worker sockets and other unrouted traffic reach no host by name, unrecorded
  (`hermetic-workers.spec.ts` proves it with a loopback listener and a control
  launch). **Projects:** `chromium`, `firefox`, `webkit`
  (`e2e/playwright.config.ts`). `pnpm test:e2e` runs one,
  `SE_E2E_PROJECT` (default `chromium`, so local runs need Chromium only); CI's
  `e2e-fake` is a matrix with one job per project, each installing only its
  browser. Firefox and WebKit block traffic outside the routes with a dead-port
  proxy (`http://127.0.0.1:9`, no bypass), Firefox also with
  `media.peerconnection.enabled: false` and
  `network.proxy.allow_hijacking_localhost: true` (`harness/browser-flags.ts`),
  and WebKit with an init script that deletes every `RTC…`/`webkitRTC…` global
  in every frame and clears new windows handed out by `contentWindow`,
  `contentDocument`, and `window.open` (`harness/context-blocks.ts`,
  `applyContextBlocks`: wraps the browser's `newContext`, applied to the
  worker's browser in `worker-browser.ts` and to the proofs' own launches;
  Playwright's context reuse bypasses `newContext`, so the worker fixture
  throws in WebKit when `_reuseContext` is on).
  Proofs, Firefox and WebKit only: `hermetic-proxy.spec.ts` (TCP cases; the
  service worker's socket in WebKit; in Firefox the registration itself fails,
  since Playwright does not route a service worker's script fetch there, and a
  probe shows the route sees the page's fetch of the script but never the
  registration's; a control points the proxy at `listenAsProxy`, which records
  request lines, and counts the `CONNECT` to the pages' host just before and
  after the registration, since the browser sends some of its own) and
  `hermetic-webrtc.spec.ts` (no `RTCPeerConnection` in the worker's browser or
  in a new window, the eight ways `freshWindowsWebRtc` lists, its `<object>`
  document per browser from `OBJECT_ROUTING`, the table `objectRouting`'s test
  asserts: a page-made `blob:` URL in Firefox, which does not route the
  object's request (it fails), the routed `/blank.html` in WebKit, which routes
  it, so the guard would refuse a `blob:` URL; no event in 5 s is "not
  loaded"; STUN probe `no RTCPeerConnection` with 0 datagrams; a control
  without the removal and
  without the proxy gathers and its datagrams arrive, Firefox's with
  `media.peerconnection.ice.loopback: true`, since Firefox otherwise sends no
  STUN to loopback). WebRTC probes in `harness/webrtc-probes.ts`. Shared launch helpers in `harness/blocked-launch.ts`
  (every launch through `startBrowser`; `proxy: undefined` drops the proxy,
  `contextBlocks: false` drops the init script), page helpers in
  `harness/outside-routes.ts`, a UDP counter on both loopbacks in
  `harness/loopback-datagrams.ts`. `hermetic-workers.spec.ts` is Chromium only;
  each proof skips in-file with a reason. Counts are read after the browser
  closes; probe outcomes are `stun-probe` annotations and one stdout line each
  (`stun-probe …`, `object-routing …`; data only), so the CI log shows them. A `beforeAll` fails each
  proof file if anything accepts on `127.0.0.1:9` (`expectNothingAccepts`).
  Leak-channel tests skipped per browser, with reasons: `service-worker` in
  Firefox, `origin-private-file-system` in WebKit. The scan's second excuse:
  WebKit only, an OPFS read failing with `UnknownError` whose same-frame write
  probe fails too (every call through a frozen start-time capture of
  `Reflect.apply`, the root access, and the handle methods,
  `harness/origin-capture.ts`) (`isExcusedOpfs` in `harness/secret-scan.ts`; `secret-scan-opfs.spec.ts`).
  The opaque-frame excuse reads the origin an init script recorded
  (`harness/origin-capture.ts`), never `self.origin`. The hermetic fixture
  also serves the Wrapper's environment configuration document
  (`harness/environment-config.ts`, a valid `preview` document pointing at the
  fakes); a test can override that route to serve another document. `secret-needles.spec.ts` is Node-only
  (imports `@playwright/test` directly, no page). The fake answers only listed
  statuses: a self-written problem the operation does not list becomes an
  unexpected call. `auditAccessibility` is a
  plain function. `harness/vectors.ts` is the suite's only importer of the
  test-only entry. Test pages live in `e2e/tests/pages/` (the leaking page for
  the scan's negative tests). The Wrapper's browser rows drive the release
  bundle through `harness/wrapper-page.ts` (`launch`, `launchAndStart`,
  `scriptStartingRound`, the English texts); a launch must be a new navigation
  (a fragment-only change does not reload the page). With the shared `test`,
  the vectors are not issued for the session's key, so a round never passes
  W-26: use `coinflip-starting-created` (no `CreateRoundAuth`, W-26 waits) to
  keep a round `starting`, and a vector with one to show the failed
  verification. A round that passes W-26 needs `harness/round-play.ts`'s `test`:
  it overrides `randomDraws` so the Wrapper's key draw is the
  `signed-action/coinflip-cancel` vector's test key (read at run time from
  `vectors.ts`, never written into a file, not even a comment), serves the
  round configuration, and installs the fake RPC endpoints (`fakeRpc`, whose
  `behave` fails the tip check on purpose). Script it with `scriptRound` /
  `toReady` / `callTails` (the move is tails, the vector's), or `scriptCancel`
  for the cancel (the start answers the round `active`, so the cancel's reads
  are the next reads, in order). T-12 (`t12-cash-out.spec.ts`) plays the
  vendored Cash or Crash round (`CASH_OR_CRASH` in `round-vector.ts`, issued for
  the same action key, signer, domain, entropy source, entropy chain id, and
  randomness block, which the module checks at load and names any value that
  differs): the
  start answers `active` step 0, the pick (row 1 tile 3) `active` step 1, and
  the cash-out `won`, each read moved to the same vector before the click; its
  `resolving` vector is never answered (the Play API answers `resolving` only
  to a cancel). The same file's second test plays the round won on its last
  row (`LAST_ROW`, checked at load the same way): three picks (row 1 tile 1,
  row 2 tile 3, row 3 tile 2), each answered with the next vector, the last
  `won`; it asserts the payout is the Snapshot's own `formatted`, three
  `continueRound` calls, and no `cashOutRound` or any other call but reads
  after the last pick. The fake checks bodies through an answer's `expect`
  (`startCheck`, `pickCheck`, `cancelCheck`, `cashOrCrashPickCheck`,
  `cashOutCheck`, `lastRowPickCheck(row)`). Mind W-29: the vectors'
  versions are fixed, so never answer a later read with an equal version
  (`coinflip-canceled` after `coinflip-resolving-cancel`, both v3, is
  ignored). One round per session (the transcript refuses a second open of the
  round id). The round `test` installs `page.clock` before every page loads
  (`pageClock`), unpaused: the Wrapper's timers still run in real time, and
  `advanceUntil` or `page.clock.runFor` moves them forward so a poll or a retry
  comes at once. Keep it running there. A clock paused before load does not
  stop the Wrapper: the session opens and `t10-win` plays to its result on it
  in Chromium, WebKit, and Firefox (checked 2026-11-17 by making `pageClock`
  pause at install; Firefox in the `mcr.microsoft.com/playwright:v1.64.1-noble`
  container, since Playwright's Firefox does not start on the macOS 27 dev
  host). What it stops is anything waiting on a page timer the test does not
  move: every axe audit (33 of the 39 round tests that failed with it paused,
  in Chromium), and the waits the round rows leave to real time (the other 6:
  T-14's keyboard play waiting for the `starting` poll, T-27's typed error
  and its resize). T-36 pauses it on purpose (below). Write no
  assertion that needs a timer not to fire (T-19 counts reads up to
  `check-later`, which no extra real-time poll changes). `advanceUntil` gives up
  after 15 s of real time, about 10 s of the page's clock, so before waiting on
  a 30 s background read (`check-later`, a move not confirmed) run
  `page.clock.runFor(30_500)` first (t15-unconfirmed). axe resolves each rule
  with a page `setTimeout(…, 0)`, so an audit under `page.clock` needs that
  clock moving: paused, it never finishes. `auditAccessibility` is bounded at
  `AUDIT_LIMIT_MS` (20 s, the runner's real timer) and fails past it; one
  unexplained hang after a `runFor` was seen once in 58 Chrome runs of
  t15-unconfirmed. On CI (`CI` set) `playwright.config.ts` also sets
  `globalTimeout` to 10 minutes (a normal `test:e2e` step takes at most about
  92 s, build included; the job's own timeout is 30 minutes); a local run has
  none. Tracing stays off (the key's bytes are an init-script argument; the
  round fixture fails a traced test). In T-15 offline, read the attempts from `network.sent(id)` (the context's
  `request` event), not from `fakePlayApi.served`: Chromium and WebKit route
  an offline request (recorded, then aborted), Playwright's Firefox fails it
  with `NS_ERROR_OFFLINE` before any route (`OFFLINE_ROUTED`, proven in
  `network.spec.ts`). The first call after `goOnline` is a `getSnapshot`;
  W-16's one resend after it is `t15-resend-lost.spec.ts`: script every move
  the fake may take after the read (`answer` for the resend, checked to be
  the first attempt's body field for field, then `answerEvery` with a check
  that refuses anything more, so a third send fails the fake's teardown), and
  count a send's attempts from `network.sent`: a lost send is the transport's
  attempts (as many offline as online), so a lost resend doubles the count.
  `network.sent` sees a request before the fake's route records it (the
  route's record waits on a round trip), and Chromium fails an offline request
  before the fake records it: read `fakePlayApi.served` only after the answer
  it records shows on the page, and poll a count that includes offline
  requests (`expect.poll`), as `t15-resend-lost.spec.ts` does. `goOnline`
  sets the browser online, then restores the fake: the reconnect read can hit
  the still-cut fake, fail, and be repeated by the transport, so the record
  may show two `getSnapshot` before the resend (WebKit on CI, reproduced by
  delaying the restore 200 ms). Assert "reads only, at least one, then the
  one resend", never an exact list of reads.
  The resend's answer is what the Wrapper and the game show (test 1 asserts
  "You won" in both). A resend lost too leads to the not-confirmed state, whose
  later reads ("check again", the 30 s background read) send no move:
  `t15-unconfirmed.spec.ts`. The Wrapper calls no `resend`, so the player's own
  resend sharing the one resend is the shell's unit test
  (`round-resend-lost.test.ts`).
  After a move in the game, the focus is on the Wrapper's result heading: the
  reference game moves focus only while its own document has focus (#73);
  `t14-every-state.spec.ts` waits for the game's own result heading before
  asserting it stays. Whether a parent's `focus()` moves the focus out of a
  focused frame differs by browser: Playwright 1.64's Firefox build (157.0)
  kept it in the frame; from Playwright 1.65 its Firefox build (159.0) moves it,
  as Chromium and WebKit do (both builds run frames in-process,
  `fission.webContentIsolationStrategy` 0; a release Firefox 159 moves it,
  checked by hand; running the 1.64 project with
  `fission.webContentIsolationStrategy: 1` moved it but broke clicks into the
  game frame). The Wrapper keeps blurring the focused game iframe element
  before focusing the result or error heading, so the move does not depend on
  the browser (W-46, `render.ts`, component tests in
  `game-frame-focus.test.ts`); `focus-from-frame.spec.ts` (`FOCUS_FROM_FRAME`)
  pins each project's outcome and proves the blur moves it in every project.
  T-14 asserts the full rule everywhere: the heading focused, the game's
  heading not focused, the game's document without focus.
  The single screen (W-57, W-58): the game frame shows from its mount, so
  "iframe visible" says nothing. A ready round is the frame without `inert`
  and the status "Your round is in play": `playableFrame` / `isPlayable` in
  `harness/wrapper-page.ts`, `toReady` in `round-play.ts`, and
  `awaitActive` in `preview-support/preview-rounds.ts` (the backend's preview
  job runs it at its pin). A state that stops the round is the stage's cover
  (`coverHeading`), not the status heading; the start control reads "Place
  bet" at `idle` and "Play again" on a result (`TEXT.placeBet`,
  `TEXT.playAgain`). The component tests read the screen through
  `fixtures/screen.ts` (`shownOf`), with a frame in place and the session's
  intents connected. `t27-filling-the-box.spec.ts` embeds the Wrapper in
  fixed operator boxes (`EmbedOptions.box`; the fake operator page uses
  `resize` as `min-height`) and tries scrolling rather than reading
  `scrollWidth`, which counts the stable gutter in Chromium;
  `t14a-inert-frame.spec.ts` sets `inert` on a playable game to check that it
  blocks a click and the Tab key into the frame's document.
  `fakePlayApi.redeemAgain()` allows one more redeem for the cloned tab of
  T-17. T-9a's e2e cases embed the bundle from the fake operator page
  (`tests/operator`, `harness/operator-page.ts`) on `OPERATOR_ORIGIN` (listed
  by `serveListing`) or `UNLISTED_ORIGIN`; it says `hello` every 250 ms until
  `welcome` and records what it received. `startEmbedding` does not wait for
  the frame: Firefox gives a frame refused by `frame-ancestors` no name. A
  Snapshot answer's `links` replaces the vector's `context.links`. Every
  project's browser has `ancestorOrigins` (Firefox's too), which a test
  asserts, so a listed operator that sends no `hello` opens there (ADR-011);
  the path without the list, where `hello` is required and a silent operator
  times out, is a component test (`operator-gate.test.ts`,
  on `fixtures/framed-boot.ts`, whose default framing is that path,
  `UNPROVEN`, and `DIRECT` the proven one: a fake parent and a configuration read the
  test releases; it also has a switchable online state and an opening the
  test can hold, for the one-read, one-redeem guard). Under
  `referrerpolicy="no-referrer"` Playwright 1.64's Firefox masks the entry,
  its WebKit and an installed Chrome 155 (`SE_E2E_BROWSER_CHANNEL=chrome`) do
  not (the test annotates it per run). Rows that cannot run yet stay `test.fixme` in
  `pending.spec.ts`, never a body that passes; it lists none now (T-12's
  last surviving move was the last). The reference game's build is
  served at D, `https://game.e2e-games.test` (`GAME_ORIGIN`, origins.ts), for
  every test (`serve-origins.ts`): the fake's redeem answers it as `gameOrigin`
  and it is the configuration's only `gameOrigins` entry, so every Wrapper
  session mounts it; a test that serves another game at D registers its route
  after. `reference-game-smoke.spec.ts` runs it in a stand-in host page
  (`pages/game-host.html`), not the Wrapper. Locally,
  `SE_E2E_BROWSER_CHANNEL=chrome` runs on an installed Chrome when Playwright's
  download is unavailable. Every browser starts through
  `harness/browser-start.ts` (`startBrowser`): one start (launch and first
  context) at a time per user on the machine (`harness/start-lock.ts`, a
  uid-named lock file in the temp directory; a dead holder's lock is taken over
  at once, any after 60 s), each part with 10 s. A part that times out has
  deadlocked: the browser's process group is killed, one `[browser-start]`
  line goes to stderr, and one new browser starts under the same hold (a second
  timeout fails; other errors are never retried; a browser whose first context
  failed is closed after the lock is released). It retries the start only,
  never a test or an assertion, so it hides no failure of the code under test.
  The kill lists processes with `ps` and signals in one synchronous turn, only
  groups led by this process's own new children (`ppid`, `pgid === pid`, not in
  the "before" set), never a bare pid: keep it that way, a free or reused pid
  would be some other process (`browser-start-kill.spec.ts` proves it on real
  `sleep` processes, behind a guard so a broken filter signals nothing). The
  worker browser does it through `harness/worker-browser.ts`, the base `test` of
  `fixtures.ts` (`hermetic-workers.spec.ts` checks the real worker browser:
  `startedAlone`, and the block on its `ps` command line); a test that launches
  a browser of its own passes its launch to `startBrowser`. Why: on macOS, a
  Chrome whose start overlaps another's can deadlock for good (RunningBoard's
  App Nap assertion, seen with `sample`) and never answer CDP. A test that
  hangs at `browser.newContext`, or a launch that times out before any test, is
  this; `test.slow()` or a longer timeout cannot fix it. Stand-ins for these
  tests: `harness/stand-in-starts.ts`.
  A test whose own work is long is `test.slow(true, reason)`, the reason on
  the call: it triples the 30 s default for that test alone, and no assertion
  or wait changes. T-19's 30 reads (13 s in Firefox alone: 30 clock ticks, each
  waiting for its read, and two audits) and `hermetic-proxy.spec.ts` (one or two
  browsers of the test's own, behind the start lock) ran past 30 s in Firefox
  on a busy host (#233).
- **The Solana e2e** (RFC-007, T-42, VT-15): `harness/fake-solana-rpc.ts` is a
  Playwright route per Solana endpoint (`environment-config.ts`'s
  `SOLANA_RPC_ENDPOINTS`, `s1` and `s2`), answering from `harness/solana-ledger.ts`,
  one vendored `entropy/v1/solana` read as a list of recorded exchanges: only a
  request with a recorded method and parameters is answered, anything else is
  `unexpected` and fails the test; `behave(provider, ...)` sets `agree`,
  `other-cluster`, `error`, `lagging`, `skip`, `gap`, or `pruned`. The Wrapper's
  round tests for it use `harness/solana-round-play.ts`'s `test` (the
  `roundSession` of `round-play.ts`: the scripted key and the page clock, no
  chain) with `solanaDocument` (`solana-only` or `evm-and-solana`) and
  `solanaCase` options; the round is `harness/solana-round.ts`'s `solanaRound`,
  the vendored Solana Snapshot's `createRoundAuth`, round id, and slot laid over
  the Coin Flip `active` or `resolving` Snapshot and answered as
  `snapshot-document`; its `readyHash` is the one constant the harness holds,
  and a wrong value fails check 5 so the round never reaches `ready`. The verify
  page's rows use `harness/verify-solana-page.ts`'s `test` (`solanaCase`,
  `solanaDocument`, `solanaRpc`, `solanaVerifyPage`) and `solanaBookRound`. The
  two Solana `signature/` vectors are published and not vendored yet (they wait
  for the shell's Solana `createRoundAuth` target check); no Solana
  `signed-action/` vector exists or is needed. A Solana cancel is
  checked for its round, its `typedData`, and a 65-byte signature, and the
  byte-for-byte row is pending in `pending.spec.ts`.
- **The verify page's e2e** uses `harness/verify-page.ts`'s `test` (the shared
  fixtures plus `fakeVerifyApi`, `verifyRpc`, `verifyPage`): script a round id
  with `fakeVerifyApi.answerEvery` / `answer` (queued, used once) from
  `harness/verify-rounds.ts` (`matchingRound`, `tamperedRound(check)`,
  `notEndedRound`, `unknownKernelRound`), open it with `verifyPage.open`, and
  fail check 6 with `verifyRpc.behave`. The browser rows (`verify-page.spec.ts`)
  run against `apps/wrapper/dist/verify/index.html` (the page, `#verify-root`)
  and fail, with a message, if the bundle lacks it (they never skip). The
  page's headings start with their icon's text, so match a name by what it
  contains. A matching `won` or `lost` round cannot be built from the vectors;
  `harness/recorded-rounds.ts` serves two the backend recorded
  (`harness/recorded-rounds/*.json`, 2026-10-20, anvil; fixtures, not `contracts`
  vectors, kept as recorded and ignored by the formatter): set
  `test.use({ verifyRounds: "recorded" })` to pin their signer, registry, and
  entropy source and give block N its recorded hash on `verifyRpc`; the rows are
  `verify-page-recorded.spec.ts` (checks 5 and 7 recomputed and matching, a
  tampered loser names check 7, a tampered round secret check 5; check 10
  matches for the recorded action (its path, tile, and the replay agree), so the
  round reads "matches" end to end, and a tampered action text, signature,
  `transcriptHash`, or replay option names check 10, V-23).
  `harness/verify-rounds.ts`' matching round carries the vendored
  `signed-action/coinflip-cancel` vector's own signed cancel (a canned round
  with no signed action is V-8's `actions-not-checked`: `noActionRound`,
  `harness/verify-actions-rounds.ts`; `verify-page-actions.spec.ts`). The unit
  tests of check 10 (`signed-actions-check.test.ts` over `signing.json`'s
  rounds, `signed-actions-limits.test.ts`, `render-actions.test.ts`, and, for
  items 5 to 7 and 9, `signed-grammar.test.ts`, `signed-path.test.ts`,
  `signed-replay.test.ts`, `fairness-run-signed-path.test.ts` over
  page-written lists, fixture `fixtures/signed-lists.ts`) take signatures from
  the vendored vectors and sign any other list with an ephemeral `createSigner`
  key made in the test, never a key in a file (OQ-SA15; fixture
  `fixtures/signed-actions.ts`). `fixtures/verify-body.ts` gives the vendored
  round's canceled copy the vendored signed cancel, so the unit tests that need
  a round to match (check 9, `earlierPins`) keep it. Book rounds
  (#156): `harness/verify-book-rounds.ts` builds `bookRound(ending)` and
  `tamperedBookRound(ending, check)` (5 to 8) from `valid/book-lifecycle-won`
  and `-lost`, computing `commitment.roundSecretHash` and `reveal.seed` with
  SHA-256 (the vector's `roundSecretHash` is a placeholder); set
  `test.use({ verifyRounds: "book" })` so `verifyRpc` gives block N the
  vector's `blockValue` (`harness/verify-round-sets.ts` resolves each
  `verifyRounds` value's pins and block). The rows are
  `verify-page-book.spec.ts` (V-8's book reason, a tampered copy per check,
  axe) and `fake-verify-book-rounds.spec.ts`;
  `verify-page-earlier-pins.spec.ts` is VT-12's browser rows, serving its own
  document over the fixture's; `harness/json-paths.ts`'s
  `changedPaths` holds a tampered copy to one changed field. In the unit
  tests, `fixtures/book-body.ts` writes the same rounds as a body (Web Crypto
  SHA-256) and `fixtures/book-run.ts` runs `verifyRound` over them.
  VT-6 to VT-8 are built: `verify-link.spec.ts` uses `round-play.ts`'s `test`
  (the Wrapper plays a win) and installs the verify page, fake verify API, and a
  configuration with `verifyBaseUrl` on the Wrapper's origin itself (a later
  route wins), then follows the verify link into a new page; its book round
  (T-24's, won) is built over the hash the round fixtures' fake RPC gives
  block N (`bookRound(ending, blockHash(N, "a"))`).
  `verify-page-accessibility.spec.ts` (axe per state) and
  `verify-page-keyboard.spec.ts` (keyboard, focus, live regions, 200 % zoom) are
  VT-7; the form error is announced by the polite region, a failure by
  `role="alert"`. `verify-page-policy.spec.ts` (VT-8) sets
  `test.use({ verifyPolicy: true })`: `verify-page.ts` then serves the page with
  the built `apps/wrapper/dist/headers.json` `/verify/*` entry, its placeholder
  filled with the API and RPC origins (`verifyPolicyHeaders`), and the test
  records `securitypolicyviolation` events from an init script. A route cannot
  `fetch()` a fake origin: serve changed bytes from `WRAPPER_DIST` instead.
- **Contracts check:** CI recomputes the hash of every file in the `contracts` package
  against its lock file, and regenerates the types to fail on a diff.
- **Build output:** `pnpm check:build-output` (after `pnpm build`) inspects every
  `dist/`: only `.js` (with its `.js.map`) and `.d.ts` (no declaration map, no `sourceMappingURL` comment), no test file or build state, and no
  vector reachable from the `contracts` runtime entry (import graph plus source
  maps), covered by `tools/build-output.test.ts`. The Vite apps (`wrapper`,
  `reference-game`) may hold other file types. `tools/build-output-type-only.ts`
  (tests beside it) proves shell's `./controller` subpath is type-only (a
  `types` condition only, a declaration of type re-exports, an empty module with
  no map) and that the reference game's bundle names no kit package.
- **Package files:** `pnpm check:package-files` (after the library builds) holds
  each library's `files` to its `dist/`: everything the runtime entry loads is
  selected, and in `contracts` nothing else (no test-only entry or chunk);
  covered by `tools/package-files.test.ts`, which also checks the manifests.
- **Size budget:** `pnpm check:size-budget` (after the Wrapper's build) holds
  `apps/wrapper/dist/` to `WRAPPER_BUDGET`; the measuring and judging are pure
  (`tools/size-budget.ts`, covered by `tools/size-budget.test.ts`, which also
  keeps the limits equal to the testing spec's list). The release dry run and
  the release `publish` job's `tools/release-publish.ts` call `checkReleaseSize` directly, so a problem is listed
  once; an output without `index.html` (an empty `dist/` too) is a problem.
  **Known gap:** nothing tests that the dry-run and release-build CLIs still call
  `checkReleaseSize` (mutants S8a/S8b survive): they are CLI glue, and a test
  would mean a full dry run in `pnpm check`. On `main` the required `build`
  job runs `check:size-budget` on the same commit; the release `publish` job's
  digest check does not enforce size by itself.
- **Workflows:** `tools/workflow-text.ts` is a small block-style reader (no
  YAML parser in the repository); `tools/release-workflow-lines.ts` reads
  `release.yml`, `pages-prod-check.yml`, and `pages-prod.yml` and shares
  helpers.
  `tools/release-workflow.test.ts` compares `release.yml`'s layout whole (the
  push trigger, no concurrency group, every job `if:`, exact permissions per
  job, no job with both the pull-request write and the OIDC token, the
  environments, the job graph, checkouts, the `production` and `prod-check`
  calls (no input, no secret, `publish` needing `prod-check`) and their
  permissions equal to what `pages-prod.yml`'s and `pages-prod-check.yml`'s
  jobs ask, every `run:` step of
  both workflows `shell: bash` with `set -euo pipefail` first, the publish
  re-check first and every later publish step gated on it); it also checks
  ci.yml's `check:size-budget` step. `tools/release-workflow-split.test.ts`
  holds what each job runs (no repository tooling in `changesets-mode`,
  `attest`, `wrapper-assets`; the action's inputs; who gets the job token; the
  14-day uploads; the attest inputs; digest checks before `gh release upload`;
  no script tags, pushes, or creates a release). `tools/release-mode.test.ts`
  runs `changesets-mode`'s decision, `publish`'s tag re-check, and the Wrapper
  release name with stub `gh` (jq on the pull requests) and `git` (ls-remote
  with git's tail matching): pending changesets, the squash-merge detection
  (fork, deleted head repository, other head, base, unmerged, other merge
  commit), 0.0.0, lightweight and annotated tags, exact tag comparison, the
  "nothing to release" and "publishing was off" notices, and API and git
  errors failing (shared checkout and stubs:
  `tools/fixtures/release-mode-checkout.ts`, refs with per-ref commits, a
  test's own `gh`). `tools/release-publish-steps.test.ts` runs `publish`'s tag
  re-check. `tools/release-github-releases.test.ts` runs `publish`'s "Create
  the GitHub releases": a tag on another commit or a missing tag fails with no
  release, an annotated tag is peeled, existing releases are skipped and the
  rest created, every create passes `--verify-tag` and `--target`, the notes
  are the version's CHANGELOG section (a heading inside a code fence is not a
  section), a prerelease gets `--prerelease`, `wrapper-tag` only while the
  Wrapper's release has no tar, and the step's place after the action.
  `tools/release-publish-run.test.ts` runs the `--publish` path of
  `tools/release-publish.ts` (moved to the pure `tools/release-publish-run.ts`
  with an injected runner): exact npm argv, only planned tarballs in plan
  order, every tarball checked against the plan's SHA-256 before any publish,
  the first failure stops it, and `pnpm exec changeset git-tag` last with the
  same env (CHANGESETS_OUTPUT). `tools/release-notes-step.test.ts` runs
  `wrapper-assets`' notes step (after the upload, appends to the changelog,
  exact tag, a failing `gh` fails). `tools/workflow-shell.test.ts` holds every
  `run:` step of `release.yml`, `pages-prod-check.yml`, and `pages-prod.yml`
  to `shell: bash` with
  `set -euo pipefail` first. `tools/release-version-guard.test.ts` runs
  `tools/release-version-guard.sh` with bash in temporary git repositories (no
  user or system git configuration) and checks the index is left unstaged.
  The tests that run a workflow step's script use
  `tools/fixtures/workflow-step.ts`, which runs it as Actions runs
  `shell: bash` (`bash --noprofile --norc -eo pipefail`): a test without `-e`
  once missed a step that failed in Actions. Their stub executables come from
  `tools/fixtures/stub-bin.ts` (`installStub`): each distinct stub body is
  written once, to a store of the user's in the temporary directory that
  lasts across test files and runs (named for the user's id, refused if
  another user owns it), and hard-linked into each test's
  directory, read-only (0o555) so no test can write through a link into the
  shared file, its data in files beside it or in its environment (`STUB_DIR`,
  `NPM_STUB_VERSION`), never in a new body per test. macOS assesses every new
  executable file on its first exec (140 to 560 ms idle, seconds under
  `pnpm check`'s load, one system daemon for all processes), so a fresh stub
  per test, or per test file, made these files time out at Vitest's 5 s
  (#192): a test file's first test was 0.5 to 2 s under load, after the
  store it is 0.1 to 0.3 s, and only the first run on a machine pays the
  check, once for each body. A test that needs an executable takes it from
  the store, never from a `chmod` of its own file (`pages-signer-upload`'s
  wrangler stub did). The store directory holds nothing but those files and is safe to
  delete; the next run makes it again (and pays the first-exec check once).
  `tools/release-assets-guard.test.ts` runs the wrapper-assets job's release
  guard with a stub `gh` serving pages of releases through jq (exactly one
  release with the tag and neither file goes on; files already attached, no
  release, two releases across pages, or an API error refuse).
  `tools/release-npm-version.test.ts` runs the publish job's npm version
  step with a stub `npm` (11.5.1 and later pass, older and malformed fail).
  `tools/pages-prod-workflow.test.ts` checks `pages-prod.yml` (triggers, jobs,
  `prod-worker` and `config-prod` needing `prod-verify`, permissions, environments, `pages-prod` concurrency on `deploy-prod` only,
  secrets, no production value written, staging's worker and headers scripts
  reused verbatim, digest checks, `--production` in `config-prod` and not in
  staging's `config-stage`); `tools/pages-prod-check-workflow.test.ts` checks
  `pages-prod-check.yml` (`workflow_call` only; `config-check` in
  `pages-prod-config` with `contents: read`, the default checkout, no upload,
  `config-prod`'s two steps verbatim, the Wrapper's build, and the deploy's
  headers step verbatim; `deploy-check` in `pages-prod` with
  `permissions: {}`, no `uses:`, `deploy-prod`'s settings step verbatim; each
  job's secrets only), and `tools/pages-prod-check-scripts.test.ts` runs the
  settings step (missing settings, project-name rule, same project, no value
  printed) and `config-check`'s layout and headers steps on the built
  `headers.json` with production's first document's shape (one `solana`
  source, cluster 101, RFC-007 step 9; 100 RPC origins fail the
  2000-character line limit, naming the site and header);
  `tools/pages-prod-scripts.test.ts` runs
  `release-check` (refusal while a
  release run is requested, queued, pending, waiting, or in progress; tag shape;
  peeled commit; the call path's commit check) and `prod-verify` (the
  `.sha256` name and bytes, `gh attestation verify` arguments, a failed
  verification) with stubs.
  `tools/release-tag-peel.test.ts` runs real git against a local bare
  repository (`file://`, no user or system git configuration): `ls-remote`
  lists an annotated tag's `^{}` line only when the `<ref>^{}` pattern is
  passed (so the peeling scripts pass both patterns), and `release-check`
  resolves an annotated and a lightweight tag to the commit. The stub `git` of
  `tools/pages-prod-scripts.test.ts` and
  `tools/fixtures/release-mode-checkout.ts` answers per pattern the same way;
  a stub that listed `^{}` for the bare ref once hid an unpeeled annotated tag.
  `tools/actions-allow-list.test.ts` holds every `uses:` under `.github/` to
  the Actions allow-list table in `specs/client-kit/supply-chain.md`. `tools/pages-workflow.test.ts` checks
  `pages.yml` (gates, permissions, the `pages-stage` environment, the project
  names, pins, which steps see the token, the worker build and digests, the
  routes, `--no-bundle`, the config job's secrets, no repository script in
  `deploy-stage`), and
  `tools/pages-headers.test.ts` runs its headers step's script with bash and
  `jq` (both needed locally; macOS ships `jq` since 15). Every `.github/**/*.yml` is a
  `test:tools` input. The Pages API proxy's unit tests
  (`apps/pages-proxy/src/*.test.ts`) call its handler with an injected `fetch`
  and a fake `ASSETS` binding: byte-exact streamed bodies and `duplex`, the
  path allow-list, each site's prefixes, refused paths, dropped request
  headers, `X-Forwarded-For`, the security headers on every answer, the
  upstream origin, and the 502s. `tools/pages-headers.test.ts` reads the built
  `apps/wrapper/dist/headers.json` (tools may not import an app's source; the
  lint forbids it), and the Pages configuration builder is tested in the
  Wrapper app (`apps/wrapper/src/pages-config.test.ts`; the tool's own rules
  in `pages-config-rules.test.ts`: `preview`/`local` refused in production mode
  only, a quorum of 1 refused, an uppercase, `_`, IPv6, or loopback-`http` RPC
  host and `_` in the origin lists refused in both modes).
  `tools/pages-config-origins.test.ts` loads the builder by path (as
  `tools/config-parity.test.ts` does), requires its origin pattern to be the
  headers step's `origin='...'` character for character, and runs the step's
  own script on a document with each case's values: the step fails exactly
  when the tool, in either mode, refuses.
- **Release dry run:** `pnpm release:dry-run` (and the `release-dry-run` CI
  job; not part of `pnpm check`, it takes about 15 seconds) packs the five
  libraries in a scratch copy and checks the tarballs
  (`tools/package-tarball.ts`, covered by `tools/package-tarball.test.ts` with
  synthetic tarballs written by `tools/tar.ts`), imports them as a consumer,
  and builds the Wrapper artifact twice (`tools/wrapper-artifact.ts`, covered
  by `tools/wrapper-artifact.test.ts`); `tools/tar.test.ts` covers the strict
  tar reader and the deterministic writer, `tools/release-steps.test.ts` the
  scratch environment's name filter and the `--out` rule,
  `tools/release-readiness.test.ts` every refusal of the publish gate and the
  registry comparison, and `tools/release-consumer.test.ts` which `exports`
  entries the consumer check imports, which it treats as type-only, and that
  each one's declaration file is among the tarball's paths;
  `tools/type-only-outcome.test.ts` judges each type-only entry's run-time
  import outcome as the consumer script prints it (only
  `ERR_PACKAGE_PATH_NOT_EXPORTED` passes; a missing or unreadable outcome is a
  problem). The CLI itself is exercised by running it, not by a unit test.
- **Static:** lint, format check, `tsc --noEmit`, and the import-direction
  rules.

- **Shell tests** (`packages/shell/src/*.test.ts`) inject everything: a
  recording seeded random source (its first draw is the key, so leak scans
  know the key's bytes), seeded UUIDs, and an in-memory lock manager shared
  between sessions to stand for tabs (`src/fixtures/`). Snapshots are the
  golden `valid/` vectors with `roundId` and `step` replaced and validated;
  the worked round of the signing vectors is replayed through a round's
  state. `no-secret.test.ts` replaces storage, cookie, URL, network, and
  messaging globals with recording getters for a whole session. The tip check
  runs against a scripted JSON-RPC transport and a manual clock
  (`fixtures/fake-rpc.ts`): each provider's chain id and answer, a silence, a
  rejection, or a late answer is scripted, and timeouts fire only when the test
  fires them. A `solana` source's tip check (T-40) runs against its own
  scripted transport (`fixtures/fake-solana-rpc.ts`: each provider's genesis
  hash and final slot, with the same behaviors, a deferred answer keyed by
  provider and method) and the same clock; `runScripted` returns only an EVM
  (or unlisted) record and `runSolanaScripted` only a Solana one. Its answers
  are synthetic: the vendored `entropy/v1/solana` reads hold no genesis hash and
  no shell call.
  The `signature/` vectors replay their verdicts through the W-26 checks
  (`create-round-auth-vectors.test.ts`). They do not pin the entropy chain
  id, so the wrong-chain cases are unit tests. A case that needs a signed
  change issues the round with a registry key drawn at run time from a seeded
  source (`fixtures/round-auth.ts`; one seed per call, never a module-level
  counter), which the configuration then pins: never write a key down to sign
  a test round. The round flows run against a scripted Play API transport
  (`fixtures/fake-play.ts`: queued answers per operation, a lost response, a
  problem, or a deferred answer to hold a call in flight) and a round issued
  for the session's own key (`fixtures/round-flow.ts`). The typedData encoder
  there is the canonical one, wrapped to record what it got;
  `typed-data-vectors.test.ts` checks that the shell's move, cash-out, and
  cancel carry the vendored `typed-data/` vectors' base64, through the flow
  with no encoder passed (the production default) and through the request
  builder. `signing`'s `close-vectors.test.ts` replays the signing vectors'
  `closes` (nine rounds, read through `fixtures/close-vectors.ts`) with the
  kit's encoders: struct hashes, digests, signatures, signers, `CloseRoundAuth`,
  and the `closed` and `canceled` hashes; the `payoutTerms` hashes are only
  checked against each round's `payoutTermsHash` (no `PayoutTerms` encoder).
  The `PlayerCancel` vector (`signed-action/coinflip-cancel`) is
  replayed twice: `signing`'s `cancel-vector.test.ts` reproduces every hash and
  the exact signature with the `player` fixture key (its test key; never read
  the key from the vector), and the shell's `cancel-vector.test.ts` checks that
  the flow's cancel has its struct hash and digest. A scripted `cancelRound`
  answer of `resolving` needs a `getSnapshot` answer too: the flow reads once at
  once, and further reads go through `refresh` (`round-cancel-settle.test.ts`,
  `round-cancel-answers.test.ts`, `round-cancel-check-later.test.ts`, and
  `round-cancel-failures.test.ts`, over `fixtures/cancel-settle.ts`; they pin
  the gate before the tracking, the in-flight hold, the stale read, `canceled`
  as final, `idle` as `ended`, another round, `active` as `not-taken`, the
  reads after each kind of failed call, the joined counted read, the 30-read
  limit and `check-later`; their mutants were checked).
  `round-cancel-over.test.ts` pins the flow's `over()` per cancel state. The
  session's cancel tests (`play-session-cancel-hold.test.ts`,
  `play-session-cancel-settled.test.ts`, over `fixtures/session-cancel.ts`)
  open a session whose RPC endpoints disagree (`disagreeingRpc` in
  `fixtures/session-round.ts`), so only the tip check fails and the cancel is
  required. The cancel is in flight through the session in two ways: a round
  started `starting` (no cancel yet) and then read `active` puts it in flight
  inside a `read()`; and a start whose own answer requires the cancel puts it
  in flight inside `start()`, where the flow is already the session's round
  (`startRoundFlow`'s `onFlow`), so a deferred cancel answer and concurrent
  reads show the hold during the start. Snapshots meant to reach the game need a higher `version`
  than the round's (`later`), or the bridge drops them and a hold test passes
  vacuously. `issuedOther` (`fixtures/session-round.ts`) is a second round
  for the session's key, for a read of one round that another round's start
  overtakes. The Wrapper's are `cancel-states.test.ts` and
  `cancel-ended.test.ts` (views, polling, and the one read after `ended`, over
  `fixtures/cancel.ts` and the fake session, which counts `served()` reads and
  `checks()`) and the
  poller's cancel cases; a focus assertion checks the focused element's id,
  since `body`'s text contains every heading. Their mutants were checked; one
  shell mutant is equivalent: dropping `over()`'s hold clause, which is
  defensive (the guard checks the hold first, and the latest Snapshot is not
  over while held).
  `resolving-cancel-vector.test.ts` replays the golden
  `valid/coinflip-resolving-cancel`. The flow layers its guards, so
  `round-actions.test.ts` pins each one alone with stand-ins for the tracking
  and the transcript state; a mutation run (one mutant per guard) checks that
  each guard is tested on its own.
- **The session's tests** (`packages/shell/src/play-session-*.test.ts`,
  `token-keeper.test.ts`, `launch-code.test.ts`) open a session over the
  scripted Play API with `openSessionOver` (`fixtures/play-session.ts`) and a
  manual wall clock (`fixtures/wall-clock.ts`, timers fire in due order only on
  `advance`); the round is issued for the key `recordingRandom(1)` draws, with
  agreeing RPC endpoints (`fixtures/session-round.ts`), so W-26 passes. Token
  times come from fixture timestamps, never from numbers in the test. A
  responder that records `request.authorization?.()` when called sees the token
  each attempt presented (reading it later sees the current one). The play
  token's disposal is observed in `play-session-token.test.ts`, which wraps
  the real `redaction.ts` with `vi.mock` only to keep the sealed tokens and
  asks `revealSecret` whether each is still live; a cashable session round is
  `issuedSteps`/`stepsAt` (`fixtures/session-round.ts`). The Wrapper's W-37
  test records every frame `src` (a `MutationObserver`, and the frame's `src`
  inside the fake session's mount) so a refused D is never given one.
- **Play client operations** run against a fake Play API server built from the
  vendored document (`packages/play-client/src/fixtures/fake-play-server.ts`):
  its routes are `PLAY_ROUTES`, its scripted answers are typed by each
  operation's responses in `PlayApiOperations`, and it refuses a call without
  the token where the document requires one. `operation-cases.ts` tables every
  operation's error statuses, and a test holds them equal to the document's;
  its `attempts` is 1 for the operations of class `never` (the redeem and the
  cancel), so the shared failure tests assert they are not repeated.
  The e2e suite's fake Play API (`e2e/tests/harness/`) is separate (e2e may
  not import `play-client`) but follows the same design: tables held to the
  document's generated types, strict bodies, and the token rule.
- **Property tests** use a seeded generator, never `Math.random`: the
  `snapshot` package's `src/test/arbitrary.ts` (mulberry32, arbitrary JSON and
  one-change mutations of a document). A package's tests that need types from
  `vitest` typecheck through a `tsconfig.test.json` with `types: ["node"]`,
  so the library's own `tsconfig.json` keeps Node globals out of `src`.

- **Free bets (W-74, T-53 to T-55).** The e2e fake Play API answers
  `listGrants` with `{ grants: [] }` when nothing is scripted (a session with no
  grants, so every other spec is unchanged), serves `{ kind: "grants", grants }`
  answers, and remembers their stakes: a start with a served grant's id must
  carry its stake as `bet` (else an unexpected call and a 400), and a stale or
  never-served grant is answered 422 `FAILED_PRECONDITION`
  (`fakePlayApi.staleGrant(id)`). `harness/free-bet-grants.ts` builds grants
  whose stake is the Coin Flip idle Snapshot's own default bet. The vectors
  share one round id, so a second round of one test cannot become playable
  (the Wrapper drops a Snapshot of the same round at the same `version`):
  `t55-free-bet.spec.ts` plays one round per test. The shell's `grants()` runs
  on `fixtures/fake-play.ts`; the Wrapper's component tests give the fake
  session `grantAnswers` (a queue, the last repeats) and count `grantReads()`.
  Every Wrapper session now reads the grants after its redeem and before its
  first Snapshot read, and once after each round ends: a spec that lists the
  fake's calls in order (`t36`'s `OPENING_CALLS`) includes `listGrants`, and one
  that asserts "only reads after the last move" (t12, t15) allows it.

## Rules of thumb

- Deterministic and hermetic; no secrets; tests never import another package's
  internals. The one exception to hermetic is the preview-stack e2e (Wrapper
  tests T-10 to T-12), which runs from the backend-owned job and is never part
  of `pnpm check`.
- A test must survive `pnpm check`'s load (everything at once, a load average
  of 20 to 60 on a dev machine), where Vitest gives a test 5 s and Playwright
  30 s. Setup that is the same for every test is made once and shared
  read-only: the stub executables (`tools/fixtures/stub-bin.ts`), and the 150
  seeded sessions of `packages/shell/src/transcript-property.test.ts`, which
  the refusals test reads from the per-seed tests instead of running again
  (1.4 s in one test under load, 0 ms shared; #232). A timeout or
  `test.slow(true, reason)` is the last lever, with its reason on the same
  line, never a way to hide setup that can be shared.
- Assert on typed error `code`s, not messages; on money as strings or `bigint`.
- The payout display (W-31) is tested over the `valid/` vectors that carry
  one (`apps/wrapper/src/payout.test.ts`, and the cancel closures in
  `cancel-closure.test.ts`); read the amount from the vector, never write it
  down. T-10 answers the move with `coinflip-won-payout` (identical to
  `coinflip-won` but for `payout`) and asserts "Payout" with its `formatted`.
  The field-access test's allow-list (`render-snapshots.test.ts`) includes
  `payout` and `cashOutValue`.
- **The bar, version 2 (RFC-005).** `fixtures/screen.ts`'s `Shown.controls`
  lists the round's controls only: the bar's furniture (the menu button, the
  fairness chip and its popover, the stepper, autoplay's segment) is left
  out, and the menu's links are in (its popover keeps them in the closed
  panel, `prefill`); `balance` is the balance slot; `barShown` is the bar's
  text with its popovers' panels removed (the own-numbers guard of W-34). The
  chip's popover builds its content only while open, so the round id is not
  in the page twice (strict Playwright text locators). A change of a call in
  flight or of a run re-renders only the stepper and the start control, never
  the status heading that holds the focus. jsdom has no layout: the stage
  layout's rule is `layoutOf`'s pure tests, and the DOM follower runs on
  stubbed boxes (`stage-layout.test.ts`). The e2e specs that need the menu
  open it (`TEXT.menu`); the stepper is driven with `TEXT.raiseBet`.
  `pnpm check:size-budget` fails with this change (over by about 27 KB raw,
  8 KB gzip): a decision for the human. The reference game declares `inset`
  (decided 2026-11-13), so every e2e Wrapper session gets `layout` and, from
  66rem, a floating bar over the whole frame; `H_min` changes once after the
  game's `hello` (t27's below-the-minimum test and t9a's resize count allow
  it). Its fallback is `inset.test.ts` on fake timers; the browser rows are
  `t33-inset.spec.ts` (game frame via `wrapperFrame.childFrames()`),
  `t31-autoplay.spec.ts` (the config served over the round's with `autoplay`),
  and `t27-status-slot-tab-stop.spec.ts` (a loss and a typed error at 320
  pixels, which surely overflows). T-27's layout helpers moved to
  `harness/box-layout.ts`. None of these e2e rows has run yet: they were
  written on Windows, where the suite cannot run. **The round receipt**
  (W-59, decided 2026-11-13) holds the ended round's id, copy control, and
  verify link in a popover built only while open: component tests open it
  with `fixtures/app.ts`'s `openReceipt` (or read the id with
  `receiptRoundId`), e2e with `harness/wrapper-page.ts`'s `openReceipt`; a
  result's payout is `.se-status .se-amount` (its "Payout" label visually
  hidden), not a round-line field. `receipt.test.ts` and
  `t30-receipt.spec.ts` are its rows.
- The cash-out value on the bar's control (W-31, W-57) is
  `apps/wrapper/src/cash-out-value.test.ts`: the vendored Cash or Crash
  cash-out round's `active` step-1 Snapshot given the amount its `won`
  Snapshot's `payout` carries (the amount the
  `cashorcrash-active-cash-out-value` vector has), every `active` vector as it
  is (the `cashorcrash-active-cash-out-value*` vectors among them, which show
  their amount in place of the multiplier), a value of 0 shown as served (the
  zero `payout` of `coinflip-lost-payout-zero` as the value), the own-numbers
  guard (W-34) over the quoted Snapshot and every `active` vector, the
  close-agreement test (the vendored `cashorcrash-active-cash-out-value`, whose
  value must deep-equal the `won` Snapshot's `payout`), and
  `shownCashOutValue`'s guards. The W-38 copy dropping the field is the shell's
  `controller-protocol.test.ts`, over that vendored vector. T-12's fake run
  answers the pick with it and asserts the control's amount and the close's
  payout; T-27 fits it on the bar at every box size. Read the amount from a
  vector, never write it down.
- Never weaken a vector assertion to go green.
- **Every vendored `valid/` Snapshot vector is valid to the kit**, book rounds
  included: no consumer filters one out (the Wrapper's `SNAPSHOT_VECTORS`, the
  shell's allow-list pool). The #146 re-vendor removed the
  `book-playback-resolving-placeholder` filters #161 had added; a book round at
  `active`, `resolving`, or `canceled` is now `invalid/book-status-*`.
- **Every vendored `invalid/` vector breaks only its own rule** (se-backend
  `80ac5b8`): T-5 (`packages/snapshot/src/vectors.test.ts`) checks that the
  first issue is at `failsAt` and, separately, that every issue the validator
  reports (it collects all of them) is at `failsAt` or below it. A vector that
  also fails elsewhere is the backend's to replace (as
  `invalid/presentation-playback-with-config-model` became `-starting`), never
  a reason to loosen the check.
- **T-24 plays the backend's book round of one session**
  (`valid/book-lifecycle-*`, `e2e/tests/t24-book-round.spec.ts`) on the round
  fixture (`harness/round-play.ts`: the scripted key is the start's
  `actionKey`; a book round has no `CreateRoundAuth`), once to `won` and once
  to `lost` (`book-lifecycle-won` and `-lost` are alternative endings of one
  `roundId`), plus a start answered 401 `SESSION_REVOKED`.
  `pending.spec.ts` lists nothing.
- **T-36 times the play token in the browser** (`t36-token-lifecycle.spec.ts`).
  It audits nothing, so unlike the round rows it pauses `page.clock` before
  load on purpose (`install` a minute before the session's open, then
  `pauseAt` the open; `pauseAt` the install time itself throws "Cannot
  fast-forward to the past" once real time has passed). Never read
  `fakePlayApi.served` right after a `runFor`: the fake records a request a
  round trip later (that check let a refresh 60 ms early pass) and before it
  answers it, so read "nothing before" and "nothing after" from the page's own
  record of its calls, and wait for the recorder's mark
  (`untilEveryAnswerRead`) before the clock moves past an answer the test
  needs. Retry defaults are provisional: assert the refresh is still tried in
  the second half of the old token's remaining life, not an attempt count. The
  fake's controls are `advanceServerTime` and `setTokenLifetime`
  (`harness/fake-play-time.ts`) and `Served.tokenIndex`. The procedure is in
  [Testing and CI](../../specs/client-kit/testing-and-ci.md#the-e2e-harness)
  and T-36's row of [wrapper.md](../../specs/wrapper.md#test-plan).
- A test never prints or snapshots a key or token.

## Commands and CI jobs

- `pnpm test` runs the `vitest run` of every workspace that has tests (today `apps/wrapper`, `apps/reference-game`, `packages/signing`, `packages/snapshot`, `packages/play-client`, and `packages/shell`; each must be listed in the root `test` dependencies; a package gets a `test` script with its first real test) plus the tooling tests in
  `tools/` (`test:tools`); `pnpm test:e2e` runs the Playwright suite (the
  harness's tests, the preview mode's hermetic tests, a smoke run on the
  Wrapper's bundle, one on the reference game's build, and the pending T-rows
  as skipped). `pnpm check` is everything below.
- `tools/import-direction.test.ts` is the proof that the dependency-direction
  and other lint rules fail on a violation: it runs the real oxlint binary and
  `.oxlintrc.json` over scratch files, with the cases in
  `tools/fixtures/` (`import-direction-cases.ts`, `shell-contracts-cases.ts`,
  `lint-rule-cases.ts`, `style-rule-cases.ts`, merged by the test). Add a case there with every new
  package or rule; write the expectation from the spec, not from the config.
- `tools/css-lint.test.ts` does the same for `stylelint.config.mjs` with CSS
  snippets (the stylelint API with the real config). Add a case with a new CSS
  rule.
- `tools/dependency-allowlist.test.ts` covers the allow-list check and keeps
  `tools/allowed-dependencies.json` equal to the ADR-001 table.
  `tools/test-only-entry.test.ts` covers the `contracts` test-only entry check.
  `tools/index-files.test.ts` covers the index-file rule (only entries, only
  re-exports) and runs it over the repository.
  `tools/commit-msg-hook.test.ts` runs `.githooks/commit-msg` on refused and
  passed messages (`C` and `C.UTF-8` locales; a bare `noreply@anthropic.com`,
  an "AI Assistant" co-author, and a 20,000-line body refused; the human
  co-authors "Kai Smith" and "Haider Ali" passed), refuses a missing message
  file (the hook fails closed), runs in a real `git commit -v`, and checks the
  exec bit (100755 once tracked; an untracked hook is accepted) and the plain
  `hooks` script; `.githooks/**` is a `test:tools` input. The hook is local
  only: CI checks no commit message.
- The jsdom smoke test is `apps/wrapper/src/environment.test.ts`; component
  tests set `environment: "jsdom"` through `apps/wrapper/vite.config.ts`.
- **Wrapper component tests** (`apps/wrapper/src/*.test.ts`) mount the UI with
  `src/fixtures/app.ts`: a manual clock (`fixtures/manual-timers.ts`, timers
  fire only on `advance`), a scripted Snapshot read port, a recording
  clipboard, and a switchable online state; `fixtures/flush.ts` settles
  promises without a timer. Snapshots and typed errors are the golden `valid/`
  vectors (`fixtures/vectors.ts`), typed by the contract's `Snapshot` and
  `PlayProblem` and assigned to the UI's input types, which proves those are a
  subset of the contract. The Wrapper's tests cannot import `snapshot` (lint),
  so the vectors stand for validated input (T-5 validates them). A deep
  recording proxy checks the UI reads no field outside its input type and never
  `normalized`. The session's wiring runs against a scripted stand-in of the
  shell's `PlaySession` (`fixtures/fake-session.ts`, mounted with
  `fixtures/wired.ts`): its reads, start and cash-out answers, `RoundState`,
  game origin, and mount answer are set by the test. `src/release.test.ts` covers the recommended
  headers and the filled CSP; `src/release-integrity.test.ts` (Node
  environment) drives the release integrity plugin's `generateBundle` over a
  fake bundle (`src/fixtures/release-bundle.ts`) and runs the on-disk output
  check (`verifyOutput`: manifest, hashes, the type allow-list, SRI-loaded
  scripts) on the files it would write; `src/read-tree.test.ts` runs
  `readTree` on a real temporary directory with symbolic links to a file and to
  a directory. Wrapper tests write their own files only under `tmpdir()` and
  remove them: `read-tree` (per test), `release-verify` (a fake verify build in
  each test that needs one, one with a symbolic link), `release-signer` (the
  same for the signing page, S6b; `release-signer-headers` holds the
  `/signer/*` rule and the COOP refusal, T-49), `build-refusals` (planted
  env files), and the test-only entry guard's scratch project
  (`fixtures/guard-scratch.ts`, per file; its Vite build uses `write: false`).
  Loading the real `vite.config.ts` (`build-refusals`, the guard) also makes
  Vite write and delete a bundled config file under
  `apps/wrapper/node_modules/.vite-temp/`. axe is not a component-test
  dependency: the axe scan of every state is the e2e suite's (T-14).
- **Cache.** Tests are wireit scripts; a passing run is cached by its declared
  `files`. A test that reads a file outside the package's `files` (a vector, a
  schema, an ADR) must list it, or depend on the task that produces it. `e2e`
  has no `files`, so it always runs. `pnpm clean:cache` forgets every
  cached result.
- CI jobs (`.github/workflows/ci.yml`): `lint`, `format`, `typecheck`, `unit`,
  `allow-list`, `contracts`, `build`, `e2e-fake` (a matrix, so its checks are
  `e2e-fake (chromium)`, `e2e-fake (firefox)`, `e2e-fake (webkit)`), `audit` (fails only on high and critical advisories; the weekly `audit.yml` reports every severity), `dependency-review` (pull requests only),
  and the aggregate `ci-ok`. `release` is its own workflow (`release.yml`).
  `contracts-drift` ([the spec](../../specs/client-kit/the-contracts-drift-job.md))
  is its own workflow (schedule and on demand), never in `ci-ok` or
  `pnpm check`; its manifest reader, comparison, request layer, and report are
  tested in `tools/contracts-drift*.test.ts` over a fake `fetch` and `sleep`
  (`tools/fixtures/contracts-drift.ts`), with no network and no wait.
