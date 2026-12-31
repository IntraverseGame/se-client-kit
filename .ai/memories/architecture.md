---
description: Package boundaries, key custody, how contracts and vectors flow, and decisions an agent must not "fix". Read before changing structure or adding packages.
---

# Architecture (agent context)

The contract is the kit's [client kit spec](../../specs/client-kit.md) and
[Wrapper spec](../../specs/wrapper.md); this note is the orientation around
them and holds only boundaries and traps. Flag any divergence from it.

## Mental model

- **Packages** under `packages/`, **apps** under `apps/`. A package has one
  public entry point (its `package.json` `exports`); everything else is
  internal.
- **Dependency direction is one way:** `contracts` (data only) ← `snapshot` and
  `play-client` ← `shell` ← `wrapper` (app); `signing` ← `shell`; `contracts`'
  runtime entry ← `shell` for the key-delegation notices alone (read through
  `signing`'s `readKeyDelegationNotices`). `signing`, `play-client`, and
  `contracts`' runtime entry ← `verify` (app; never `shell`, nothing imports it;
  may take `snapshot`). `signing` and `contracts`' runtime entry ←
  `signing-page` (app; never `shell`, nothing imports it; ADR-012).
  `reference-game` depends on nothing but the controller protocol's types
  (`import type` from `@intraverse/se-client-shell/controller`, a `types`-only
  entry; a Vite guard fails its build on any runtime import of a package, and
  lint bans bare specifiers in its non-test sources). `pages-proxy` (ADR-008)
  imports nothing: one self-contained module deployed as each site's
  `_worker.js`, on the path of every signed action (it forwards bodies byte for
  byte, never parses them). No cycles; a package never imports an app;
  `snapshot` and `play-client` never import each other. Enforced by
  `no-restricted-imports` overrides in `.oxlintrc.json` (per package, with a
  separate entry for its test files; the shell's names `keyDelegationNotices`
  as its one binding from `contracts`' runtime entry) and proven by
  `tools/import-direction.test.ts`; a new package updates both.
  `pnpm check:contracts` independently checks that only tests import the
  test-only entry, directly or through relative imports (the Wrapper's local
  design system page, `apps/wrapper/dev/`, never built, is the one exception).
- **`contracts` is data only.** No validator, client, encoder, or helper; a
  function added to it is a defect. Two entries: runtime (schemas, each Snapshot
  schema without its annotations, generated types) and test-only (vectors).
  Bundles read the annotation-free schemas (`snapshotValidationSchema*`), never
  the documents. The build fails if a vector reaches any bundle; the published
  tarball excludes it.
- **The shell is the only code that touches a credential** (action key, play
  token). The UI gets use cases (`start`, `pick`, `cashOut`) and read-only
  state, never a secret; do not let the UI sign or read a token. `play-client`
  sends the token but keeps none: each request takes its `Authorization` value
  from a function the shell passes; redeem and refresh hand the new token to a
  `seal` the shell passes and return only the sealed value. Its operations take
  routes and wire types from the vendored document's generated types, so a
  drifting route does not compile. `cancelRound` has the retry class `never`
  like the redeem, though the shell signs no cancel (W-25 is withdrawn): do not
  make it `idempotent`.

## The shell's boundary

- **Internals stay internal.** The shell's public entry is the redacting logger,
  `REDACTED`, `ShellError`, `validateSessionConfig`, the game bridge
  (`createControllerBridge`) with the `se.controller/1` types, and the UI's
  Snapshot reader (`createSnapshotReader`: validated Snapshots and typed Play
  API errors only; built only by the shell or the Wrapper's composition root).
  The seeded start (`seeded-*.ts`), round flows, and pick use case are reached
  only through the session (`openPlaySession`, `session-play.ts`), whose use
  cases (`read`, `start`, `cashOut`, `mountGame`) and read-only `RoundState` are
  public. The signing session (lock + key) and the per-round transcript state
  are not exported, so the UI cannot sign an arbitrary action text. Every use of
  the key checks the signer lock first (`lock-not-held`). The play token lives
  only in `token-keeper.ts`; a session-ending answer to any call ends the
  session through the transport wrapper in `play-session.ts`.
- **The game bridge holds no secret.** The pick use case is injected; the
  game's copy of a Snapshot is built from an allow-list (W-38), never by
  deleting fields; do not "simplify" it into forwarding the Snapshot. The
  bridge's pick pre-check is an early filter: the pick use case must re-check
  W-23 against the shell's own latest Snapshot and refuse a step already signed
  (W-15). A pick needs both a `ready` verdict and an `open` or `adopted` round
  state: keep both guards. A failed verdict puts the transcript state in
  `failed`. The protocol types are on the main entry and, as types only, at the
  `controller` subpath (no value; `check:build-output` proves the emitted module
  is empty): do not add a value to it.
- **The `hello`'s `capabilities` is a closed list** (`inset`, `turbo`,
  `overlap`, `reveal`, `sound`; an unknown one fails the `hello`). `layout` goes only to a
  game that declared `inset` (the value is the Wrapper's own, never a game's);
  `settings` (`{ turbo }`) only to `turbo` games, and is a hint, never
  autoplay's interval or a check; `rounds` (`{ depth }`) once, after the first
  `snapshot` that follows the accepted `hello`, only to `overlap` games (depth
  8 in a book session, else 1); `sound` (`{ on }`, both directions, ADR-020)
  goes to `sound` games after `settings` and before `rounds`, on change only
  except as the answer to a game's request, which the bridge only hands to the
  shell's `onSoundRequest`. Only the first valid `hello` counts. Without a
  capability every path is the one-round path unchanged: keep it so. The
  optional `controller` is an open name (1 to 32 of `[a-z0-9-]`): an unknown one
  is accepted and means the default bar, never a failed `hello`. The optional
  `multiBet` (`{ unit, counts }`: a unit name the Wrapper has its own word for,
  and counts) is checked and kept, never an error. Specs:
  RFC-005/010/011/012, ADR-014/017/018/019/020/022/023.
- **Overlapping book rounds** (W-100): manual bets go beside the rounds in
  flight, each held by round id; results reach the UI and game in bet order;
  autoplay stays serial; the evidence store never evicts a round in flight or
  one whose result has not shown yet. A round that is not the newest open round
  with no commitment after W-84's 30 s wait (decided only at events, never by a
  read), and every unsigned round after a failed check (W-88), is given up for
  good (`givenUp`: never signed afterwards).
- **Reveal hold** (W-38, W-101): the bridge begins a reveal when it sends a
  `reveal` game a result, once per round; the game's `revealed` ends it. The
  hold only gates what is shown; it never gates a check, a place of the depth,
  or money. Autoplay's next start waits on `afterReveal`.
- **Demo mode** (W-102): `context.mode` is `"demo"` only (absent is real) and is
  read from the Snapshot alone. The shell checks a demo round against
  `demoSigner` and the derived demo domain (chainId 0x44454D4F,
  verifyingContract = `demoSigner`), never the registry pins.
- **Autoplay's run lives in the shell** (`autoplay-run.ts`, wired in
  `session-play.ts`): the Wrapper only begins it and reports the stops the page
  sees (`player`, `hidden`); do not move a stop rule into the Wrapper. Run
  limits (`autoplay-net.ts`) use `bigint`. The policy is the Snapshot's
  (`autoplayPolicyOf`, from `context.autoplay`): the shell refuses and stops a
  run when it does not allow it, and the Wrapper reads the same function; the
  environment document's `autoplay` is deprecated and ignored.
- **The session's close** (W-103): the token keeper owns it (`close` over
  play-client's `closeSession`); the Wrapper's `close-on-leave.ts` only triggers
  it.
- **Game origin D** is the redeem answer's `gameOrigin`, fixed at open; no
  session option gives it (W-37). `gamePath` is not a trust boundary: every
  check stays on D. W-37's registrable-domain rule is the last-two-labels
  comparison of ADR-007: do not add a public suffix list. The bridge takes the
  configuration's `environment` from the session (the loopback exemption is
  `local` only). The session runs one start or cash-out at a time (`busy`) and
  refuses a start beside an open held round (`round-exists`). A launch code that
  will not be redeemed is forgotten with `discardLaunchCode`.
- **W-38's hold is the session's, never the bridge's** (`game-hold.ts`'s
  `givenToGame`: an `active` Snapshot only of the current round with the verdict
  `ready` and not out of sync, at both hand-offs). Do not move it into the
  bridge or add a bridge input.
- **The operator channel** (`operator-channel.ts`) records an early `hello`,
  accepts or refuses it, accepts a single listed `ancestorOrigins` entry with no
  `hello` (ADR-011), or times out after 10 s on the injected clock; it posts
  only `welcome` and `resize` to the fixed origin. Do not add operator messages
  beyond `hello`, `welcome`, `resize` (a change is `se.operator/2`), and never
  take a URL or a capability from one.
- **The `typedData` the flows send** is `signing`'s `encodeTypedData` in base64;
  no options type carries an encoder (a test passes one only as the separate
  `FlowTestHooks` argument of the internal constructors). Do not move it back.
- The environment configuration, never a Snapshot or a response, pins the
  backend signer and the registry domains; the shell reads no chain.

## Round state and reads

- Whether a round is over is decided only by `isRoundOver`
  (`snapshot-reading.ts`) from a Snapshot (`canceled` is final); the Wrapper
  keeps no status list. The one other source is a book start's answer (W-86):
  when the receipt accepts the start and `validateStartResult` passes its `draw`
  and `payout`, the round's own `over()` is true and `RoundState.result` holds
  `won`/`lost` with the answer's payout. No balance is ever derived: the Wrapper
  shows the latest balance read and tells assistive technology "updating" until
  the read lands (W-34).
- `seeded-result.ts` compares the start's answer with the first `won`/`lost`
  read (`checkAgreement`: payout value, currency, draw index; never a status).
  The session's `follow` reads the Snapshot in the background with W-35's
  backoff. Once another round is current it reads no more; a read in flight is
  checked by the earlier round only and reaches the UI only when it shows that
  round over. An earlier round that fails after the next is current reaches the
  Wrapper through `onRoundFailed`.
- From a start's answer (W-86): a book result goes to the game and the bar (not
  for a game with `reveal` and no `overlap`: the read gives it, as
  `session-reads.ts`'s `waits` says), and a steps board opens `active` at step 0
  on the `starting` copy's `version` (`seeded-open.ts`), read in the background
  until a read is taken.
- A higher `version` can carry an older state, so `seeded-take.ts`'s `behind`
  also keeps: not over after over, `starting` after play, a lower `step`, and
  the same step while a move is being sent. The bridge leaves out copies that
  only repeat (`bridge-rules.ts`'s `repeated`).
- A response can carry a lower `version` than the one last shown; the Wrapper
  drops it (W-29). Where no poll runs (an action's answer to an `active` round,
  a start's answer from an ended round), the Wrapper re-reads
  (`snapshot-reread.ts`, W-35): 4 reads at the backoff, then one every 30 s,
  until one is not dropped. At `idle` and on a round's result, the page becoming
  visible again (not `focus`) reads once after a 1 s debounce
  (`balance-refresh.ts`, a quiet read).
- **Resend:** a move or cash-out whose send had an unknown outcome (no answer, or
  a 503 not marked `retryable: false`) is resent once, from the flow's `observe`,
  when a read shows the round `active` at the step before it (`resendLost`): the
  recorded body, never re-signed. The once-only state is the delivery's
  (`resendOnce`), shared with the manual `resend`: never a third send.
  `isUnknownOutcome` is the one definition of a lost send. The bet is never
  resent: a lost answer is recovered by polling (W-83, W-84). The kit is
  deliberately more conservative than the Play API document: no resend after a
  500 `INTERNAL` or a 503 marked `retryable: false`; the reads decide. Keep
  `isUnknownOutcome` and `mayBeStored` as they are. Only the newest read by
  `version` triggers the resend. A resend lost too is `unconfirmed()`
  (`RoundState.unconfirmed`): the Wrapper's not-confirmed view reads only, on
  "check again" and every 30 s, until a read settles the round.
- After a 400 `INVALID_ARGUMENT` or 409 `STALE_ACTION` a round holds and reads
  the Snapshot; it signs again, from the next sequence, only when the Snapshot
  shows its own action applied (W-19). The shell signs no cancel: a round the
  engine cannot settle stays `resolving`.
- The Snapshot read keeps answering the session's ended round until the next
  start, so the Wrapper offers the next bet beside a round's result with no
  separate "new round" step.
- The redeem answer's optional `previousRound` (W-40a): its type in `play-client`
  (`previous-round.ts`), the shell's `PlaySession.previousRound()` (an inline
  structural copy, as `session-types.ts` is at the dependency limit), and the
  e2e fake's `redeemNaming` are hand-written; replace all three with the
  generated type. `localStorage` is refused (W-11, W-12).

## The single screen

The frame is mounted once and never hidden or moved by a state (only final
states hide it); what changes is `inert` (W-58, `stage-plan.ts`'s `playable`)
and the overlay over it. Do not hide the frame, write a measured height into a
style, or let a state change a slot's height (`--se-hidden-below`, the page's
bottom out of the operator's window, only moves the vertical controller's
toasts). The page keeps exactly one
`role="alert"`. No text in the bar is cut short. The bar floats over the stage
from 62rem (and from 40rem over an `inset` game); `stage-layout.ts` sets
`data-bar` and computes the `inset` band and `H_min` per capability; `resize`
reports `H_min = ceil(B') + S`, never the body's box (ADR-010). The bar is
hidden (`data-controller="pending"`) until the game's `hello` is answered, 5 s
at most (`game-controller.ts`); a `hello` naming `vertical` puts it in a column
at the inline start from 62rem, never floating (W-104); `split` groups the same
ledger and controls at opposite ends of the bottom band from 62rem, with W-57's
dock and inset rules and the book round's start labelled Play. Loading and the
final states, which show no game, use the default bar whatever the name; any
other cover keeps the controller, or the frame would resize (`render.ts`). A
`hello` offering
`multiBet` with `overlap` shows the counts the depth holds; one press starts that
many rounds, 80 ms apart; the start control shows the total (`bigint` base units,
`stake-total.ts`), and a count the balance cannot pay is disabled (`multi-bet.ts`;
ADR-023). Paper
(`--se-accent`) is the action colour and mint (`--se-win`) means a checked proof
or a win only. Rules:
[the single screen](../../specs/wrapper/the-single-screen.md),
[the hold](../../specs/wrapper/the-game-iframe-and-the-controller-boundary.md),
[W-49d](../../specs/wrapper/operator-embedding.md).

## Untrusted data

- **A Snapshot is untrusted until validated.** `play-client` returns it as
  `unknown`; only `snapshot`'s validator produces a typed value. The evaluator is
  hand-written over the schema's keyword profile and fails closed on a keyword
  outside it; do not swap in `ajv` (it needs `unsafe-eval`) or let an unknown
  keyword pass. It is strict as the schema is (closed objects); tolerance (W-29)
  applies only within what the schema allows, so a new Snapshot field needs a
  kit sync.
- **Free-bet grants are untrusted too** (W-74): `listGrants` returns `unknown`;
  the shell's `grant-list.ts` is the only code that types it (a bad member
  refuses the whole list; `normalized` dropped so no stake is a `number`). The
  read follows `nextPageToken` within a fixed bound and never logs the page
  token. `PlaySession.grants()` answers `[]`, never an error, for a failed first
  page. The Wrapper holds grants in memory, reads them at connect, once after
  each round, and after a refused free-bet start (never on a poll). Autoplay
  stays balance-paid. Do not move the grant read into the UI or poll it.

## Signing

Hand-written, fixed-type EIP-712 encoder; 65-byte `r ‖ s ‖ v` with `v` in
`{27, 28}` and low `s`; deterministic (RFC 6979); the zero address rejected on
recovery; checked against the same vectors as the backend's verifier. Do not
swap in a general EIP-712 library. The key lives only in the closure of the
signer `createSigner` returns; `createTranscript` refuses a second, different
message at one sequence; `encodeTypedData` builds the canonical bytes
independently of the grammar module; the action grammar (`actionGrammar`) is
the signed-action spec's (row `r = len(path) - 1`). `hashPlayerCancel` exists
for the verify page; the shell signs no cancel. `KeyDelegation` has its own
chainless domain; `recoverKeyDelegation` is the one place a wallet's signature
is normalized before the strict `recoverAddress`; its `expiry` is a decimal
string, not the backend's JSON number. Rules:
[the cryptography spec](../../specs/client-kit/the-cryptography.md).

## Contracts and vectors

- The kit shares **documents, never code** with the backend. Each contract file
  lives in `contracts`, pinned in its lock file with its source commit and
  SHA-256; a sync touches that one package. CI recomputes the hashes offline,
  holds no credential for any private repository, and fails on a mismatch. The
  scheduled `contracts-drift` job compares the lock per file with each
  environment's `/swagger/` manifest and never rewrites the lock
  ([spec](../../specs/client-kit/the-contracts-drift-job.md)); it never covers
  the signing vectors, a by-hand check at the sync.
- Vectors are **append-only**; a vendored file records the commit it came from.
- Changes within `/play/v1` and `se.snapshot/2` are additive; a breaking change
  is a new surface or schema version and a new major of the affected packages.
- `payout` is an optional server-computed `Amount` on `won` and `lost` only;
  `cashOutValue` is the same kind of field on an `active` steps round after its
  first step (`narrowing.ts` types both `?: never` elsewhere). The Wrapper shows
  them as served (`shownPayout`, `shownCashOutValue` in `round-amounts.ts`),
  never computed (W-34), as the figure and then the currency code
  (`amountParts`, `amountText`, `amountNodes`), and the game's copy drops
  `cashOutValue` (W-38). Never
  derive it from `currentMultiplier`. The generator emits `Amount1`, a structural
  copy that, like `Snapshot1`, is not exported
  (`tools/contracts-public-types.test.ts`).
- The two Solana Snapshot vectors (`valid/coinflip-won-solana*`) stay with
  `se.snapshot/1`, which old rounds' evidence needs.
- The recorded verify bodies (`verify/v1/<case>`) are test data on the test-only entry (`verifyBodies.v1`), read only by the verify page's tests. They come from a local test stack. The two `batched-*` ones run through the whole page with the contracts' recorded answers (`apps/verify/src/fixtures/recorded-chain/`). The five `steps-*` ones have no such answers, so their `randomness_target` and
  `onchain_record` checks cannot be reproduced against a cluster: use a body only
  where a check's inputs are in it (no e2e row serves one). Check 3 matches
  under the body's own registry pair, never the page's.
- The fairness kernel's public vector sets (`kernel/public/v1/*`) are vendored
  as data only, locked under their set ids. The only kernel logic is the verify
  page's (`apps/verify`), keyed on the kernel version (`kernels.ts`, version 1
  only), with SHA-256 from Web Crypto and `signing`'s raw `keccak256`. The
  table commitment hashes in blocks of 4,096 with a yield and an abort check
  between them. The bundle's path in its source repository lives only in the
  sync's sources file, outside the repository.

## Book playback in the shell

- The session holds a `SeededRound` (config or book) through the one
  `player-seed` start. A book round signs only its `PlayerSeedStart`: a pick or
  cash-out on it is `not_legal` with no request.
- **The W-53 guard runs before every round rule.** `session-presentation.ts`
  fixes the session's `presentation`, `model`, `config.kind`, and `config.model`
  from its first validated Snapshot; `session-reads.ts` admits every Snapshot
  through it. The first refusal closes the game's bridge; every use case then
  answers `session-changed` and reads, starts, signs, and forwards nothing.
- A book round's statuses are the schema's rule: `validateSnapshotV2` and
  `validatePlayProblem` refuse a `playback` Snapshot at `active`, `resolving`, or
  `canceled`. The shell has no book-status rule of its own; do not add one.
- The bridge builds each Snapshot's copy on receipt (`bridge-rules.ts`,
  `playback-copy.ts`), before the `hello` too; a `playback` copy that fails
  closed is never held or sent (`onCopy(false)`). It sends only the
  presentations the game declared; another makes the game incompatible. A
  `hello` needs all seven statuses, not `steps`.
- The verify page's side of the old `block` signed start (V-24): a book body with
  `signedStart`, `receivedStarts`, or `startRefusal` is a signed-start round;
  `book-checks.ts` keeps V-19's numbering and adds check 11
  (`start-signature-check.ts`). The session is never verified and the on-chain
  draw record is pending; neither is a failure.

## The player-seeded start (RFC-009, ADR-015)

One rule set in the kit's flow: `player-seed`. The `block` rule set (old rounds)
is the verify page's alone.

- `signing`: `player-seed.ts`, `seeded-start.ts` (the `player-start/v2` and
  `round-commitment/v1` formulas), `evidence-fragment.ts` (the verify link's
  fragment). `snapshot`: `se.snapshot/2` only (`validateSnapshotV2`).
- `shell`: `seeded-*.ts` and `session-seeded.ts` run the flow; the evidence sits
  behind a port the shell owns. The Wrapper injects `sessionStorage` (memory when
  blocked) in `apps/wrapper/src/evidence-storage.ts`, the only storage it
  touches, under `se.evidence.v1.*` and `se.evidence.index.v1`; the key and the
  token never enter it.
- `apps/verify`: `verify-rule-set.ts` picks the rule set; `player-seed-*.ts`
  hold its checks; `contract-record.ts` reads the registry (the record
  endpoint, V-40), and `batched-*.ts` check a record the registry does not hold
  (V-46 to V-48): the registry's answer decides, never the served form.
- The shell refuses a Snapshot of the old rule set (`old-rule-refused`, W-82),
  and the Wrapper refuses `se.snapshot/1`.

## Things not to "fix"

- **Packages build with tsdown, not tsc.** `exports` point at `dist/`, so a
  package that imports another sees its built `dist/`: the wireit `build`,
  `typecheck`, and `test` scripts depend on the `build` of the kit packages they
  import. `contracts` builds two entries so the test-only entry is a separate
  chunk the runtime graph never reaches. `isolatedDeclarations` is on for
  libraries; do not turn it off to avoid writing a return type.
- **Lifecycle scripts are off** (no `true` entry in `allowBuilds`; `esbuild`,
  brought by `tsx`, is denied explicitly) and a version must be seven days old
  (`minimumReleaseAge`). Do not add a build script to the allow-list or lower
  the age to get a fix in.
- **wireit scripts declare their inputs.** Do not replace a script by an ad-hoc
  command or widen `output` / drop `files` to make a task "always green"; a
  script without `files` is deliberately uncached.
- No UI framework in the Wrapper (a framework's dependency graph would sit in
  the code that holds the key); changing it needs an ADR. The runtime-dependency
  allow-list is deliberately tiny (the two noble cryptography libraries, in
  `signing` only). No git submodules; no importing backend code; no fetching
  private contracts in CI.
- **The Wrapper's build:** `boot.ts` reads and validates the environment
  configuration document (`environment-config.ts`, reusing the shell's
  `validateSessionConfig`); `main.ts` takes the launch code first; `boot.ts`
  opens the session; `session-wiring.ts` connects the session and mounts the game
  frame (sandboxed, `src` set only after the bridge accepted D, with
  `?parentOrigin=`) into a host `render.ts` builds once and never re-renders. The
  UI reads only its input types (`round-input.ts`), handed over already
  validated, and imports only `shell` (lint). The operator contract
  (`specs/wrapper/operator-embedding.md`, ADR-006): `message-dispatch.ts` is the
  page's one `message` listener, installed at boot before the configuration is
  read, routing by `source`; `operator-gate.ts` opens to a single listed
  ancestor, or awaits the handshake where the list is missing, before the
  session opens, so nothing is redeemed, signed, mounted, or offered before
  `welcome`. Never relax a refusal to "allow when unknown", never navigate from
  script, and keep the configuration's disjoint-origins rule
  (`overlapping-origins`) checked against the page's own origin.
- The build adds SRI, a `<meta>` CSP, the headers file, and the integrity
  manifest, then verifies the output directory against the manifest. There is no
  `publicDir` and no dynamic `import()` (its chunk would get no SRI). The bundle
  is one script with SRI, never split: in Firefox and WebKit an `import` of a
  split chunk is fetched again without the chunk tag's integrity, and
  `modulepreload` does not reach Safari 16.
- The Wrapper bundle is built identically for every environment; values come
  from one configuration document. Do not add per-environment builds or a test
  build: the e2e tests the unmodified release bundle and stubs
  `crypto.getRandomValues` from outside with Playwright's `addInitScript`.

## The verify page and the wallet delegation

- **The verify page** (`apps/verify`, private; `specs/verify-page.md`) never
  imports `shell`, holds no credential, and reads no chain: an old round is
  checked from the block value stored with it. The Wrapper's build copies
  `apps/verify/dist/` into its release under `verify/` with its own `<meta>`
  policy, SRI, and manifest entries; `headers.json` is keyed by path (`/*`,
  `/verify/*`), and the size budget measures `verify/` apart. The test-only-entry
  guard (`tools/test-only-entry-guard.ts`) is shared by both builds from
  `tools/`, so neither app imports the other. The verify app is ignored by
  changesets (its notes go in the Wrapper's).
- **The verify API** is read through `play-client`'s `getRoundVerification` (no
  credential, body `unknown`); `verify-api.ts` maps errors to states and
  `verify-body.ts` is the only code that turns the body into evidence. It sends
  no CORS headers, so `verifyApiBaseUrl` is always the page's own origin plus
  `/verify/v1`, and both validators refuse a field whose origin is not the
  page's own (V-3a).
- **The verifier status page** (`/verify/status`, V-42 to V-45) is the same
  bundle and document: `start-page.ts` picks the page from the path, and the two
  link with plain links. `status-page.ts` polls, `status-api.ts` reads the
  route the vendored verify document names (`VERIFY_ROUTES.getVerifierStatus`),
  and `status-body.ts` is its closed reader, held to the document's fields by
  `tools/verify-api-fields.test.ts`.
  It shows SuperEngine's report, never a result of the browser: a reported `ok`
  takes the information look, not the proof's, and is shown as out of date once
  its last full check is 48 hours old by the reader's clock (V-43), so a test of
  an `ok` pins its clock.
- **Served on the Wrapper's origin, the page is that origin's trusted code** and
  MUST NOT use `navigator.locks`, `BroadcastChannel`, storage, or workers
  (`tools/shared-origin.test.ts`). Derivations are keyed on the `kernel.version`
  the verify response carries; an unknown version is "not recomputable". A Coin
  Flip pick outside `[0, n)` fails check 7's status.
- **Book rounds** (V-18 to V-21): a body with `book` is a book round
  (`contradictsBook`, `hasNoRoundKind`; `parseEvidence` refuses a body either
  holds for). `verifyBookRound` recomputes checks 1, 5, 6, 7 and 8 and marks 2 to
  4 `not-applicable`. Check 8 redraws the row from `reveal.seed`, recomputes the
  table's commitment, and compares the payout (`floor(baseBet × multiplierMilli
  / 1000)`, `baseBet = bet / book.cost`, `bigint` only; a bet not divisible is a
  mismatch) and the won or lost label. No table: check 8 is not checked.
- **The signed actions** (check 10, V-23): item 8 checks only the closing rules
  the verify API document states; any other stays unchecked until the document
  states it (`TODO(#292)` in the spec). Item 8 is never run over the `closes`
  signing vectors. Check 7 reads the signed path only when check 10's items 5 to
  9 pass.
- **The view** (V-25 to V-35, `specs/verify-page/the-look.md`): header, footer,
  and `<noscript>` card are static HTML; the script renders only into
  `#verify-root`. A check's reason stays outside its panel, and so does whatever
  it did not establish: `CheckResult.unchecked` and `CheckResult.caveats` carry
  that apart from `comparisons` and `details`, so a closed row never reads as
  more than it checked; a new line of that kind goes in one of the two, never in
  a detail. Heights and states are classes, never an inline style (the policy).
  The dark tokens apply on screens only, so paper is light.
- **The wallet-delegated action key**
  (`specs/wrapper/the-wallet-delegation.md`, W-62 to W-73;
  `specs/signing-page.md`; V-22; ADR-012). The player may sign once per session a
  `KeyDelegation` naming the shell's own action key (drawn at the session's open,
  W-9); every start carries it. All wallet code is in `apps/signing-page`, on its
  own origin on another registrable domain, shipped under `signer/` in the
  Wrapper's artifact, never served on the Wrapper's site; `connect-src 'self'`,
  no API, no COOP. The Wrapper opens it under the click and talks `se.delegation/1`
  (a third route of the one listener; same-window messages dropped); the shell
  checks the signature itself. Production offers nothing until a release vendors
  an `approved` notice, and `acceptPendingNotices` is refused in production. One
  configuration input builds `signingPageOrigin`, both pending flags, and the
  signing page's document. In the Wrapper, `delegation-wiring.ts` owns the
  consent dialog (a `<dialog>` opened with `showModal()`) and calls
  `openSigningWindow` in the confirm's click; the two configuration fields are
  spelled again in `apps/verify` and held alike by `tools/config-parity.test.ts`.
  Do not add a wallet call, a `window.ethereum` read, or wallet storage to the
  Wrapper or the shell.
