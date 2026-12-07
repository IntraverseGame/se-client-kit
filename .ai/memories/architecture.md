---
description: Package boundaries, key custody, how contracts and vectors flow, and decisions an agent must not "fix". Read before changing structure or adding packages.
last-verified: 2026-12-01 (the verify API document re-vendored with the four book-draw vectors named in the status description, #244; the verify page's book payout and won or lost label in check 8, #291, OQ-B12; the verify page's check 10, items 1 to 10 (`signed-closing.ts`: item 8 checks the closing-rules sentence the vendored document carries and no more; `signed-close-authorization.ts`: item 10 checks the engine's signed close statement, #292); architecture, package map, and contracts sections reviewed against the code)
---

# Architecture (agent context)

The contract is the kit's [client kit spec](../../specs/client-kit.md) and
[Wrapper spec](../../specs/wrapper.md); this note is the orientation around
them. `contracts`, `signing`, `snapshot`, and `play-client` have code; `shell`
has five slices (redaction, logger, key custody, the signer lock, the
transcript state; the chain configuration and tip check; the W-26
`CreateRoundAuth` checks and the round's verdict; the `se.controller/1` game
bridge; the round flows, the pick use case, and the UI's Snapshot reader; the
session: the launch code, the redeem, the token keeper, and the UI's use cases);
the Wrapper app opens a session and renders from it (configuration, rendering,
accessibility, the release check, the session wiring) and `reference-game` is
the `steps` sample: Coin Flip, and any other `steps` round as rows of tiles
(Cash or Crash `[3,3,4]` is the second configuration it is tested on, RFC-002;
types only from `shell`'s `controller` subpath). Flag any
divergence from the
structure below.

## Mental model

- **Packages** under `packages/`, **apps** under `apps/`. A package has one
  public entry point (its `package.json` `exports`); everything else is
  internal.
- **Dependency direction is one way:** `contracts` (data only) ← `snapshot` and
  `play-client` ← `shell` ← `wrapper` (app); `signing` ← `shell`; `signing`'s and
  `snapshot`'s tests read vectors from `contracts`' test-only entry (read only by
  tests; the consumers are listed in `specs/client-kit.md`);
  `signing`, `play-client` and `contracts`' runtime entry ← `verify` (app; never `shell`, and
  nothing imports it; it reads the Snapshot schema's patterns from the runtime
  entry, reads the verify API through `play-client`, and may take `snapshot`; its tests read the
  vectors from the test-only entry);
  `reference-game` depends on nothing but the controller protocol's types
  (`import type` from `@intraverse/se-client-shell/controller`, a `types`-only
  `exports` entry; a Vite guard fails its build on a runtime import of any package, kit or
  third-party, and the lint bans bare specifiers in its non-test sources);
  `contracts`' runtime entry ← `shell` for the key-delegation notices alone
  (read through `signing`'s `readKeyDelegationNotices`); `signing` and
  `contracts`' runtime entry ← `signing-page` (app, the wallet signing page;
  never `shell`, nothing imports it; RFC-006 and ADR-012, accepted
  2026-11-20);
  `pages-proxy` (app, ADR-008) imports nothing at all: one self-contained
  module, the Pages sites' same-origin API proxy, deployed as each site's
  `_worker.js` and on the path of every signed action (it forwards bodies
  byte for byte, never parses them). No
  cycles; a package never imports an app; `snapshot` and `play-client` never
  import each other. Enforced by `no-restricted-imports` overrides in
  `.oxlintrc.json` (per package, with a separate entry for its test files;
  the shell's names `keyDelegationNotices` as its one binding from
  `contracts`' runtime entry, `allowImportNames`, decided by the human,
  2026-11-21) and proven by `tools/import-direction.test.ts` (cases in
  `tools/fixtures/`), which runs the real config over scratch files; a new
  package updates both. `pnpm check:contracts` is a second,
  independent check that only tests import the test-only entry.
- **`contracts` is data only.** No validator, client, encoder, or helper in it.
  Two entry points: runtime (schemas, generated types) and test-only (vectors).
  Only tests import the test-only entry; the build fails if a vector reaches any
  bundle; the published tarball excludes it. A function added to `contracts` is a
  defect. If the backend publishes a package, `contracts` is what it replaces.
- **The shell is the only code that touches a credential** (action key, play
  token). The UI gets use cases (`start`, `pick`, `cashOut`) and read-only
  state, never a secret. Do not "simplify" this by letting the UI sign or read
  a token. `play-client` sends the token but keeps none: each request takes its
  `Authorization` value from a function the shell passes. Its operations (one
  function per `operationId` of the vendored Play API document) take their
  routes and wire types from the document's generated types; a route that
  drifts from the document does not compile. The redeem and refresh hand the
  new token to a `seal` the shell passes and return only the sealed value.
  `cancelRound` has the retry class `never`, like the redeem: the document
  does not answer a repeated cancel from a log, so after a lost response or a
  `503` the caller reads the Snapshot first. Do not make it `idempotent`. A
  round signs at most one cancel: after a refused one (a 400 included) the
  shell reads the Snapshot and never signs at sequence 1 again (W-15, W-25).
- **Shell internals stay internal.** The shell's public entry is the redacting
  logger, `REDACTED`, `ShellError`, and the chain configuration's validation
  (`validateChainConfig`, for W-26a's boot rule) with the RPC transport types
  the Wrapper implements, and the game bridge (`createControllerBridge`) with
  the `se.controller/1` message types, and the UI's Snapshot reader
  (`createSnapshotReader`: validated Snapshots and typed Play API errors only,
  decided in human review 2026-10-17; never a key, a token, or a signing
  capability). The bridge holds no secret: the pick use
  case is injected, and the game's copy of a Snapshot is built from an
  allow-list (W-38), never by deleting fields; do not "simplify" it into
  forwarding the Snapshot. The bridge's pick pre-check is an early filter, not
  the gate: the pick use case must re-check W-23 against the shell's own latest
  Snapshot and refuse a step already signed (W-15). The `hello`'s optional
  `capabilities` is a closed list (today `inset`; an unknown one fails the
  `hello`), and `layout` goes only to a game that declared `inset`, first
  right after its `hello` (after the `snapshot` due), then on a change
  (`controller-layout.ts`, RFC-005, ADR-014); the value is the Wrapper's own,
  derived, never a game's. **Autoplay's run lives in the shell** (RFC-005 Q10,
  decided 2026-11-30; `autoplay-run.ts` over the session's own start use
  case, wired in `session-play.ts`, which taps every answer for it): the
  Wrapper only begins it, shows `onAutoplay`, and reports the stops the page
  sees (`player`, `hidden`); do not move a stop rule into the Wrapper. The run
  waits only on the round its start's own answer names and arms one timer
  per result; its answers reach the UI marked `autoplay` (`ChangeSource`),
  which the Wrapper shows with cause `poll`. The reference game declares
  `inset` (`apps/reference-game/src/inset.ts`), with its plain-`hello`
  fallback after 2 s. The protocol types are on
  the main entry and, as types only, at the `controller` subpath
  (`src/controller.ts`: type re-exports, no value; `exports` has `types` only,
  and `check:build-output` proves the emitted module is empty). That subpath is
  the working rule until a second consumer appears; then the types split into
  a `controller` package. Do not add a value to it. The reference game takes its
  parent's origin from its `parentOrigin` URL parameter (checked against
  `location.ancestorOrigins`): the Wrapper's mount appends it
  (`gameUrlOf(gameOrigin, gamePath, ownOrigin)` in `session-wiring.ts`, which
  frames the page at the redeem answer's `gamePath` on D, `/` when absent). The tip check and its pass-or-fail decision, the
  W-26 `CreateRoundAuth` checks, and the round's verdict
  (`round-verification.ts`, which alone settles `T_0`, typed
  `SettledInitial`, and says when a `PlayerCancel` must be signed), the round
  flows (`round-flow.ts`), and the pick use case (`pick-use-case.ts`) are
  internal: the UI reaches them only through the session (`openPlaySession`,
  `session-play.ts`), whose use cases (`read`, `start`, `cashOut`, `mountGame`
  with the session's pick use case) and read-only `RoundState` are public.
  The session runs one start or cash-out at a time (`busy`) and refuses a
  start beside an open held round (`round-exists`); the game allow-list and
  the own origin are `SessionParts`, fixed at open, so `GameMountOptions` is
  only the frame, its listener, and the incompatible notice. A launch code
  that will not be redeemed is forgotten with `discardLaunchCode`. The
  play token lives only in `token-keeper.ts` (sealed, refreshed there); a
  session-ending answer to any call ends the session through the transport
  wrapper in `play-session.ts`. Whether a round is over is decided only by
  `isRoundOver` (`snapshot-reading.ts`) from a Snapshot (`canceled` is final,
  per b27afc5), and, while the shell's own cancel has not settled, by the round
  flow's cancel state (`cancel-state.ts`); the Wrapper keeps no status list. The
  launch code is taken by `takeLaunchCode`, which the Wrapper's entry calls
  before any request. The environment configuration, never a Snapshot or a
  response, pins the backend signer, the registry domain, and each entropy
  source's chain id (an `evm` source's endpoints report it with `eth_chainId`, a
  `solana` source's the pinned genesis hash; another chain or cluster fails the
  check). Each source also pins its kind, `entropyChainKind` (`evm` or `solana`,
  RFC-007 slice 1), cross-checked with its key and chain id; the shell's
  `SourceConfig` is a union on `kind`, and a `solana` source carries its
  cluster's genesis hash, pinned in code (`solana-clusters.ts`; the verify page
  holds a copy, held to the shell spec's table by
  `tools/solana-clusters.test.ts`). The tip check reads each round's source by
  its kind (RFC-007 slices 2 and 3): `tip-check-evm.ts` with Ethereum JSON-RPC,
  `tip-check-solana.ts` with `getGenesisHash` and `getSlot` at `finalized` (no
  `h_low` pass, no base58 decoding: genesis hashes compared as strings), reusing
  W-26b's failure codes; the record is a union on `kind` (`null` for
  `unknown-source`). The public `RpcCall` holds the four calls, and the
  Wrapper's transport sends any of them unchanged. The verify page's check 6
  reads a `solana` source by RFC-007's section 4 (slice 4: `chain-read-solana.ts`
  beside the unchanged EVM `chain-read.ts`, picked by kind in `block-check.ts`,
  with the page's own base58 decoder and no library). Slice 1's interim
  fail-closed guards are gone from both reads. The rest of the Solana work is
  RFC-007's slices 5 to 7, then the rollout in section 9's steps 8 and 9
  (staging on mainnet-beta, then production's first document; RFC-007 active;
  ADR-013 accepted 2026-11-20): build it by that RFC's slice plan, not ad hoc.
  The signing session (lock + key) and
  the per-round transcript state are not exported, so the UI cannot sign an
  arbitrary action text; they are reached through the round flows. Every use of
  the key checks the signer lock first (no lock, no Web Locks API, a lost lock:
  `lock-not-held`). Its injected seams are listed in
  `specs/client-kit/the-shell-package.md` ("Provisional items"): the domain, the
  tip check with the bind mode, and the Snapshot-reading rule, which is the
  shell's own. Do not hard-code them. After a 400 `INVALID_ARGUMENT` or a
  409 `STALE_ACTION` a round holds and reads the Snapshot; it signs again, from
  the next sequence, only when the Snapshot shows its own action applied
  (W-19). A round signs at most one cancel, and a cancel is never resent
  blindly: only after a lost response or a 503, and a read that shows the
  round still `active` with no move, are the same bytes sent again, once. Per `se.snapshot/1` as vendored from the backend's b27afc5, `canceled` is
  final and a cancel not yet answered shows `resolving`: a `resolving` answer (or a `resolving` read after any failed cancel call, a failed read after an unknown outcome or a 422, or an unknown outcome and an `active` read with no move when no resend is
  allowed) puts the cancel in `settling` (no
  `unconfirmed` state: nothing leaves a possibly stored cancel unread); the flow's `observe` holds back every Snapshot of the round from
  signing until it settles (`in-flight`, `settling`, `check-later`; the gate is
  before the tracking), and only the flow's own counted reads (`refresh`,
  `checkAgain`, one at a time) settle it: `canceled`, `won`, `lost` give `sent`,
  `active` (also as the answer, or after a 400/422) gives `not-taken`, `idle`
  gives `ended` (neutral "round ended"; since 726f0a2 not expected, as `idle`
  never follows `active`: a defensive fallback); after 30 reads it is `check-later`
  ("still resolving — contact support"). Since b47b286 a cancel that arrives
  after the round had closed settles by that closure (`won`/`lost` with its
  `payout`, or `canceled` with `closeReason: "expired"`, the cancel never
  honored; the shell reads it as `sent`). The Wrapper shows such a `canceled`
  `expired` as "This round failed verification." (not "and was canceled"),
  and such a `won`/`lost` with "…; it closed before the cancel arrived." A 500
  `INTERNAL` to the cancel is "may be stored" like a 503 (`mayBeStored` in
  `round-request.ts`; the Play API document since 65504f5: after a lost
  response, `UNAVAILABLE`, or `INTERNAL` the cancel may already have been
  taken), so a failed read after it keeps settling. After either, the shell
  reads only and never resends the cancel (an `active` read is `not-taken`),
  more conservative than the document, which allows a resend after the read
  (human review, 2026-10-19). A 400, or a 500 with another code, is a
  refusal. A round the engine cannot settle on its own stays
  `resolving` until resolved manually (65504f5): `check-later`. Cancel refusals go to the evidence.
  No new round while `in-flight`, `settling`, or `check-later`; `ended` does
  not block one. The Snapshot read keeps answering the session's ended round
  until the next start (726f0a2), so the Wrapper offers the next bet (bet
  selector and start, from that Snapshot's `bet`) beside a round's result, with
  no separate "new round" step; the ended round's id and verify link go once
  the round the player started from them shows (W-31, W-40). An earlier
  session's round after a relaunch (OQ-9, #247, decided 2026-11-30): the
  session-ended cover (`session-lapsed`, only for a session that was open) says a round in play still ends by its rules and its
  result reaches the balance, naming none (W-40a). The backend accepted, on
  2026-12-01, an optional `previousRound` on the redeem answer only (the
  player's latest earlier round of the game, while open and 24 hours after it
  closes; status as of launch; `verifyPath` checked, not followed), in the
  vendored Play API document since the `submitStart` sync: the kit's view,
  wording, and the reader that drops a malformed member without failing the
  redeem are specified and decided (OQ-12 to OQ-18, TPO 2026-12-01; the verify
  link is the verify page's, T-56a to T-56c) and built against the fake:
  `previous-round.ts` in `play-client` (its type still hand-written, not yet the
  generated one), `PlaySession.previousRound()` in the shell (its type an inline
  structural copy of play-client's, as `session-types.ts` is at the dependency
  limit), `earlier-round-view.ts` and `bar-parts.ts` in the Wrapper, and the e2e
  fake's `redeemNaming` writes the member from a hand-written type; replace all
  three with the generated type; `localStorage` was rejected, and OQ-1, W-11,
  and W-12 stand. A
  response can arrive carrying a lower `version` than the one last shown (a
  stale or overlapping one; the preview run on a real stack saw the counter
  never go down among responses that did not overlap); the Wrapper drops it
  (W-29). Where a poll
  runs, the next read shows the state; where none runs (an action's answer to
  an `active` round, the start's answer from an ended round), the Wrapper
  re-reads (`snapshot-reread.ts`, W-35): 4 reads at the backoff, then one
  every 30 s, until one is not dropped for a lower `version`; reads only, no
  notice, never in `settling` or `check-later`, nor after `ended`. At `idle`
  and on a round's result, where nothing polls, the page becoming visible
  again (not `focus`) reads once after a 1 s debounce (`balance-refresh.ts`, wired in
  `boot.ts`; RFC-001 Q16): a quiet read (`readQuietly`) that drops a failure. The
  rules change only with a vendored contract change
  (W-25, W-35). The session folds them in (`session-reads.ts`): the round
  guard keys on the cancel state first (whatever the session read), a read
  from elsewhere is replaced by the round's latest Snapshot for the UI, and not
  sent to the game, while the cancel holds the round (the flow is the session's
  round before its first observe, `startRoundFlow`'s `onFlow`), `read()` is the counted read while
  `settling` and `checkAgain` from `check-later`, and an action whose cancel
  moved to a read-decided state answers with the round, not the cancel call's
  failure (`lastError` is never cleared: compare it by identity and compare the
  cancel state). `RoundState.cancel` carries the state to the UI. A
  re-issue stops every new signature while a W-16 resend still goes out. A
  move or cash-out whose send had an unknown outcome (no answer, or a 503 not
  marked `retryable: false`) is resent once, from the flow's `observe`, when a
  read shows the round `active` at the step before it (`round-flow.ts`,
  `resendLost`; human review, 2026-10-18): the recorded body, never re-signed,
  also after a re-issue (unlike the cancel). The once-only state is the
  delivery's (`resendOnce`), shared with the manual `resend`: never a third
  send. `isUnknownOutcome` is the one definition of a lost send for every
  action, the cancel included. The start is not a signed action and has its own
  one resend (`startMayBeStored` in `round-request.ts`, used by
  `round-start.ts`; W-22, human review, 2026-10-19): no answer, a 503
  `UNAVAILABLE` whatever its `retryable`, a bare 503, or a 500 `INTERNAL`
  resends the same key and body right away, once (never a third time, the
  transport's own repeats aside), after checking the lock again (`address`:
  `lock-not-held` or `session-ended`, nothing sent); a voided start's 503
  (`FUNDING_UNCONFIRMED`, ...) and every other failure are thrown with one
  send. The Play API document says so since 075b850 (after a lost response,
  `UNAVAILABLE`, or `INTERNAL` the round may already have been started; the
  same key and body answer it); a bare 503 is the kit's own reading. It says the
  same of a move or cash-out, but the kit keeps them more conservative (human
  review, 2026-10-19): no resend after a 500 `INTERNAL` or a 503 marked
  `retryable: false`, the reads decide. Keep `isUnknownOutcome` and
  `mayBeStored` as they are for the move, cash-out, and cancel. The backend
  recognises a repeat by its signed action (sequence and bytes) in the round's
  action log, not by the key (still sent, not stored yet). Only the newest read by `version` triggers the resend.
  A read that caused the resend answers with the resend's answer
  (`session-reads.ts` `see`: a newer Snapshot of the round than the read is
  shown, and sent to the game). A resend lost too is the flow's
  `unconfirmed()`, `RoundState.unconfirmed` (`move` or `cash-out`; human
  review, 2026-10-19): the Wrapper's not-confirmed view
  (`unconfirmed-view.ts`), read on "check again" and every 30 s in the
  background, reads only, until a read settles the round.
  **W-38's hold is the session's, never the bridge's (RFC-004, built):**
  `game-hold.ts`'s `givenToGame` gives the bridge an `active` Snapshot only
  of the current round with the verdict `ready` and not out of sync, at both
  hand-offs (`show`, `mountGame`), after the round observed it; the bridge's
  type is unchanged, and no separate release is sent (the hand-off that ends
  the observation that made the round `ready` gives its latest). Do not move
  it into the bridge or add a bridge input. `RoundState.pending` is the flow's
  `pending()`: the signer's pending move or cash-out (never a cancel) while its
  phase is `open` or `adopted`.
  **The single screen (RFC-004, built):** the frame is mounted once and never
  hidden or moved by a state (only the final states hide it); what changes is
  `inert` (W-58, `stage-plan.ts`'s `playable`) and the overlay over it (scrim
  or cover). `stage-plan.ts` is pure (the stage per state), `stage-view.ts`
  applies it, `bar-view.ts` holds the bar's slots, and `focus-rules.ts` W-46's
  rules. The page keeps exactly one `role="alert"`: the cover's when it is
  shown "as the alert", the bar's alert line otherwise (its error then plain
  text, no alert heading id). The alert line overlays the status: it has no slot
  of its own and sits in the status slot (`.se-status-slot`: the status line,
  then the alert line, on one row after the heading; the alert is one line in
  a box of its own that scrolls inside itself, `markOverflow` on both). Since
  RFC-005 the bar is one dark line from 66rem (two rows from 35rem, three
  below), every slot of a fixed size, so the bar's height `B` changes only
  with width or text size; it floats over the stage from 66rem
  (`stage-layout.ts` sets `data-bar`, `float` or `dock`, and computes the
  `inset` band and `H_min` per capability; never a measured value in a
  style);
  the round line shows the round id shortened (`roundIdField` in `dom.ts`: the
  full id is its title and visually hidden text, the copy control copies it); `resize` reports
  `H_min = ceil(B') + S` (`height-observer.ts` with `stage-layout.ts`'s
  minimum, ADR-010), never the body's box,
  and `followBarLayout` sets the bar's `data-sticky` only while it takes at
  most half the viewport. It also re-checks the status slot's tab stop while it overflows (`markOverflow`, on size changes too). Do not hide the frame, write a measured height into
  a style, or let a state change a slot's height. The rules:
  [the single screen](../../specs/wrapper/the-single-screen.md),
  [the hold](../../specs/wrapper/the-game-iframe-and-the-controller-boundary.md),
  [`RoundState.pending`](../../specs/client-kit/the-shell-package.md),
  [W-49d](../../specs/wrapper/operator-embedding.md), and
  [ADR-010](../../decisions/ADR-010-resize-height-is-a-minimum.md).
  A cancel 503 `retryable: false` earns no resend but keeps the reads going
  (it may be stored). Any other failed verdict puts the transcript state
  in `failed`. A pick needs both a `ready` verdict and an `open` or `adopted`
  state: keep both guards.
  `createSnapshotReader` is built only by the shell or the Wrapper's
  composition root; only the reader object reaches the UI.
  The `typedData` the flows send is `signing`'s `encodeTypedData` in base64
  (`typed-data.ts`); no options type carries an encoder: a test passes one
  only as the separate `FlowTestHooks` argument of the internal constructors,
  and the session passes none. Do not move it back into an options type.
  Provisional session input: `bindMode` (the Wrapper wires `tip`). D is the
  redeem answer's `gameOrigin`, fixed at open; no session option gives it, so
  do not add one back (W-37). The page path on D is the redeem answer's
  optional `gamePath` (`/` when absent), fixed at open too and returned by an
  accepted `mountGame` as `GameMount.gamePath`; it is not a trust boundary, so
  every check stays on D. W-37's registrable-domain rule is the
  last-two-labels comparison of ADR-007 (accepted; built: `serialized-origin.ts`,
  the bridge's `same-site` refusal): do not add a public suffix list. The bridge
  takes the configuration's `environment` from the session (the loopback
  exemption is `local` only); the UI's mount cannot pass it.
  The operator channel (`operator-channel.ts`, `operator-protocol.ts`) is the
  shell's, beside the bridge: it records an early `hello`, `check` accepts or
  refuses it, accepts a single listed `ancestorOrigins` entry with no `hello`
  (ADR-011), or times out after 10 s on the injected clock; it posts only
  `welcome` and `resize` to the fixed origin, and holds no secret. Do not add
  operator messages beyond `hello`, `welcome`, and `resize` (a change is
  `se.operator/2`), and never take a URL or a capability from one.
- **A Snapshot is untrusted until validated.** `play-client` returns it as
  `unknown`; only `snapshot`'s validator produces a typed value, so an
  unvalidated Snapshot cannot reach the renderer by construction.
  `snapshot`'s evaluator is hand-written over the schema's keyword profile and
  fails closed on a keyword outside it; do not swap in `ajv` (it needs
  `unsafe-eval`) or make an unknown keyword pass. It is strict as the schema is
  (closed objects); tolerance (W-29) applies only within what the schema
  allows (decided 2026-10-16), so a new Snapshot field needs a kit sync.
- **The free-bet grants are untrusted too** (W-74, 2026-11-30): `play-client`'s
  `listGrants` returns the body as `unknown`, and the shell's `grant-list.ts`
  is the only code that types it (the document's fields exactly, a bad one
  refuses the whole list, `normalized` dropped so no stake is a `number`).
  The read follows `nextPageToken` within a fixed page bound, keeps the pages
  already read when a later page fails, and never logs the page token (#298; the
  paging contract is in
  [the shell package spec](../../specs/client-kit/the-shell-package.md));
  `play-client`'s transport takes a request's query apart from its path, so no
  error message carries a page token
  ([the request layer spec](../../specs/client-kit/the-play-client-request-layer.md)).
  `PlaySession.grants()` answers `[]`, never an error, for a failed first page; the
  Wrapper holds the grants and the "Free bet" switch in memory
  (`free-bets.ts`), reads them at connect, once after each round, and after a
  refused free-bet start (never on a poll), and starts with the grant's own
  stake and `grantId`. Autoplay stays balance-paid: the switch on disables its
  segment. Do not move the grant read into the UI or poll it.
- **Signing mirrors the backend's decisions:** a hand-written, fixed-type
  EIP-712 encoder, 65-byte `r ‖ s ‖ v` signatures with `v` in `{27, 28}` and low
  `s`, deterministic (RFC 6979), the zero address rejected on recovery. It is
  checked against the same vectors as the backend's verifier. Do not swap in a
  general EIP-712 library. The key lives only in the closure of the signer
  `createSigner` returns (address, `sign`, `destroy`); the transcript helper
  (`createTranscript`) refuses a second, different message at one sequence;
  `encodeTypedData` builds the canonical `ActionTypedData` bytes (`typedData`)
  from plain fields, independent of the grammar module and of the transcript;
  the action grammar (`actionGrammar`) is the signed-action spec's, with the
  row derived from the path (`r = len(path) - 1`). `hashPlayerCancel` encodes
  `PlayerCancel`, pinned by the independent signer's `signed-action/` vector
  (#41) and by the signing vectors of contracts release 1.0.0 (`types` and the
  `player-cancel` round of `closes`); the shell uses it directly (no injected cancel encoding). Draw-registry types are
  encoded internally for the vector
  replay only. `KeyDelegation` (RFC-006, slices S3 and S2): its struct types
  sit in `types.ts` beside the registry's, its functions in
  `key-delegation.ts`, under its own chainless domain. `recoverKeyDelegation`
  is the one place a wallet's signature is normalized before the strict
  `recoverAddress`, and `sameHex` serves the shell's delegation check and the
  verify page. The typed data's decimal-string `expiry` is decided; do not
  match the backend's JSON number. Its rules (the expiry's bounds and
  typed-data form, and the normalization) are in
  [the cryptography spec](../../specs/client-kit/the-cryptography.md).

## Contracts and vectors

- The kit shares **documents, never code** with the backend. Each contract file
  lives in the `contracts` package and is pinned in its lock file with
  its source commit and a SHA-256. A contract sync touches that one package.
- CI recomputes the hashes offline and fails on a mismatch. It holds no
  credential for any private repository. Drift is detected from the backend
  side, which reads this repository's public lock file, and by the person who
  runs the sync. The scheduled `contracts-drift` job compares the lock's SHA-256
  per file with the manifest each environment serves at `/swagger/` (by name:
  a changed document warns; a changed vector, a pinned name gone, a new version
  of a pinned contract, or an environment it could not check fails; an unset
  origin secret is skipped), sends no credential, and never rewrites the lock
  ([the spec](../../specs/client-kit/the-contracts-drift-job.md)); it never
  covers the signing vectors, which stay a by-hand check at the sync.
- Vectors are **append-only**: a released version's vector files are never
  edited; new cases are new files or a new version. A vendored vector file
  records the commit it came from.
- Changes within `/play/v1` and `se.snapshot/1` are additive; clients are
  tolerant readers only within what the synced schema allows (its objects are
  closed, so a new Snapshot field or status needs a kit sync). A breaking
  change is a new surface or schema version and a new major of the affected
  packages. One pre-release exception (OQ-7): `se.snapshot/1` made
  `proofs.createRoundAuth` required on a config Snapshot with `proofs`, and
  changed or removed existing vectors; the kit vendored it with
  `--allow-vector-change`. After the first release, additive only.
- The Snapshot's `payout` (synced from the backend's f8cc92b) is an optional
  server-computed `Amount` on `won` and `lost` only. The generator emits it as
  `Amount1`, a structural copy of `Amount` that, like `Snapshot1`, is not
  exported (`tools/contracts-public-types.test.ts`). `snapshot`'s per-status
  types (`narrowing.ts`) carry `payout?: never` on idle, starting, active,
  resolving, and canceled. The Wrapper shows it (W-31, `shownPayout` in
  `round-amounts.ts`, with `formatMultiplier`): "Payout" with its `formatted` on `won`, and on `lost` only
  when `value` > 0 as a `bigint`; absent shows nothing; never computed (W-34).
  `cashOutValue` (the Snapshot schema's field, synced with its vectors) is the same kind of field on an `active` steps round after its first step:
  `narrowing.ts` types it `cashOutValue?: Amount` on `active` and `?: never` on
  every other status and on the `playback` presentation, the
  bar's cash-out control shows its `formatted` beside "Cash out" in place of
  the multiplier (`shownCashOutValue` in `round-amounts.ts`, beside
  `shownPayout`, and `cashOutButton` in `round-view.ts`; the multiplier alone
  without it), and the game's copy drops it (W-38). Never
  derive it from `currentMultiplier`.
- The Solana entropy reads `entropy/v1/solana` (`produced-slot`, `skipped-slot`,
  `skipped-slots-long-term-storage`, `skipped-slot-ledger-gap`; one group each
  in `tools/contracts-groups.ts`, locked under `entropy/v1/solana/<case>`) are
  vendored as data under `vectors/entropy/v1/solana/`, on the test-only entry as
  `entropyVectors.solana`; their consumers are the verify page's unit tests
  (`chain-read-solana-vectors.test.ts`) and the e2e fake Solana RPC. The two
  Solana Snapshot vectors are `valid/coinflip-won-solana*`.
- The five recorded verify bodies `verify/v1/<case>` (`steps-cancel`,
  `steps-cash-out`, `steps-expired`, `steps-full-depth-win`, `steps-loss`; one
  group each, locked under `verify/v1/<case>`, vendored with the
  verify document's one closing-rules sentence and `closeAuthorization`, which four of them carry and
  check 10's item 10 verifies) are test data under
  `vectors/verify/v1/`, on the test-only entry as `verifyBodies.v1`; only the
  verify page's tests read them (`recorded-steps-bodies.test.ts`, the reader;
  `recorded-steps-check10.test.ts`, check 10 over each through the page's own
  check functions, with checks 2 and 6 as stand-ins in the verdict). They
  come from a local test stack, so their `randomness_target` and
  `onchain_record` checks cannot be reproduced against a cluster: use a body
  only where a check's inputs are in it (so no e2e row serves one). Check 3
  matches under the body's own registry pair, never the page's.
  `recorded-steps-payout.test.ts` runs each body to "matches" (#290, checks 2
  and 6 stood in), and `steps-payout` is replayed whole by
  `steps-payout-vectors.test.ts`.
- The fairness kernel's public vector sets (the SuperEngine fairness kernel,
  kernelVersion 1: `kernel/public/v1/seed`, `shuffle-draw`, `steps-derive`,
  `derive`, `round-secret-hash`, `coin-flip-payout`, `weighted-draw`,
  `book-draw`, `book-table-commitment`, `steps-payout`; each a group of
  `tools/contracts-groups.ts`) are
  vendored as data only, under `vectors/kernel/v1/`, each locked under its set
  id. The only kernel logic is the verify page's (`apps/verify`): Seed,
  SeedHash, `roundSecretHash`, ShuffleDraw (`shuffleDraw`, any label),
  StepsDerive over it, and Coin Flip's payout (`coinFlipSchedule`,
  `coin-flip-payout.ts`), keyed on the kernel version (`kernels.ts`, version 1
  only), with SHA-256 from Web Crypto and the raw `keccak256` `signing`
  exports; its tests replay `seed`, `shuffle-draw`, `steps-derive`, `derive`,
  `round-secret-hash`, and `coin-flip-payout`, and for a book round the
  weighted draw (`weighted-draw.ts`, `bookDraw`) and the table's commitment
  (`table-commitment.ts`, hashed in blocks of 4,096 with a yield and an abort
  check between them), replaying `weighted-draw`, `book-draw` (its draw and its base-bet
  payout, `bookPayout`), and `book-table-commitment` (check 8 also compares the
  payout and the won or lost label, OQ-B12). The
  bundle's path in its source repository never appears here: it lives only in
  the sync's sources file, outside the repository.

## Book playback in the shell (#146)

- **The session holds a `SessionRound`** (`session-round.ts`): a config
  round's `RoundFlow`, or a `BookRound` (`book-round.ts`) when the start's
  first Snapshot is `playback`. A book round signs nothing and holds no
  transcript state; a pick or a cash-out is `not_legal` with no request, and
  its verdict is `ready` until W-52's values change (`failed`). The session's
  start is `startSessionRound`; `startRoundFlow` stays the config flow's.
- **The W-53 guard runs before every round rule.** `session-presentation.ts`
  fixes the session's `presentation`, `model`, `config.kind`, and
  `config.model` from its first validated Snapshot. `session-reads.ts` owns it
  and admits every Snapshot (`see`, a start's answer, a `ROUND_ACTIVE`
  problem's embedded one), and a config round checks it too through
  `RoundFlowOptions.admit` (its own answers and cancel reads). The first
  refusal closes the game's bridge; every use case then answers the
  `SessionRead` kind `session-changed` and reads, starts, signs, and forwards
  nothing.
- **A book round's statuses are the schema's rule.** The vendored schema
  (from a later synced version on) refuses a `playback` Snapshot at `active`,
  `resolving`, or `canceled`, so `validateSnapshot` and `validatePlayProblem`
  do, first at `/status`. The shell validates with them directly and has no
  book-status rule of its own; do not add one back (the interim
  `book-status.ts` of #161 was removed by the re-vendor).
- **The bridge builds each Snapshot's copy on receipt** (`bridge-rules.ts`,
  `playback-copy.ts`), before the `hello` too; a `playback` copy that fails
  closed is never held or sent, and `onCopy(false)` tells the Wrapper (`true`
  once a later copy is built). It sends only the presentations the game
  declared; another makes the game incompatible. A `hello` needs all seven
  statuses, not `steps`.
- **A signed-start book round signs one `PlayerStart`** (W-75 to W-81,
  RFC-008): `book-start.ts`, run by the book round on the first read-in
  Snapshot with `start`; its checks in `start-checks.ts` in W-79's order, the
  slot read in `start-slot.ts` (the tip check's calls, then `getBlock` of
  `h_low`), the seed and stake in `start-inputs.ts`, the session's parts in
  `start-parts.ts`. The key custody's `signStart` refuses a second start for a
  round. Everything is memory only (RFC-008 question 2, decided 2026-12-02); a
  reload signs nothing for an earlier round. With no `modeCost` lookup the
  cost is 1, which holds only under W-50's one base mode: a priced mode needs
  the backend's cost first.
- **The Wrapper's side of the signed start** (W-77, W-81): `RoundCheck` and
  `EndedRound.verdict` carry `startFailure` and `signedStart`; the round
  receipt's popover shows them (`startDetails`, `failureText` in
  `fairness-view.ts`), and the menu's "My seed" (`bar-menu.ts`, book games
  only) calls the `seed` intent wired in `session-wiring.ts`. The shell has no
  getter for the pending seed, so `seedViewOf` (`session-read.ts`) mirrors the
  value it set and drops it once `session.round()`, for a round not seen
  before, shows a `startHash` with a player's seed: an unsigned start keeps it.
- **The verify page's side of the signed start** (V-24): a book body with
  `signedStart`, `receivedStarts`, or `startRefusal` is a signed-start round.
  `book-checks.ts` keeps V-19's numbering: check 5 adds the signed
  `secretHash`, check 6 reads the signed slot on the `solana` source
  (`checkStartBlock` over `checkBlockAt`) and compares `cluster`, check 7 takes
  `bookSeedOf` (`kernel/public/v1/book-seed`), and check 11
  (`start-signature-check.ts`) compares round, currency, stake, the signer
  (`book.actionKey`, under `drawRegistryDomain`), and `book.resultHash`. The
  session is never verified (no delegation on a book round) and the on-chain
  draw record is pending (no draw-registry read); neither is a failure.

## The player-seeded start (RFC-009, ADR-015)

Two rule sets: `block` (old rounds, V-1 to V-35 checks, unchanged, verifiable for
good) and `player-seed` (every round the engine starts under the player's seed).

- `signing`: `player-seed.ts`, `seeded-start.ts` (the `player-start/v2` and
  `round-commitment/v1` formulas, replaying the vendored vectors),
  `evidence-fragment.ts` (the verify link's fragment).
- `snapshot`: `se.snapshot/2` beside `se.snapshot/1` (`narrowing-v2.ts`).
- `shell`: `seeded-*.ts` and `session-seeded.ts` run the flow; the evidence sits
  behind a port the shell owns. The Wrapper injects `sessionStorage` (memory when
  blocked) in `apps/wrapper/src/evidence-storage.ts`, the only storage it
  touches, under `se.evidence.v1.*` and `se.evidence.index.v1`. The key and the
  token never enter it (AGENTS.md).
- `apps/verify`: `verify-rule-set.ts` picks the rule set; `player-seed-*.ts`
  hold its checks, `contract-record.ts` the one chain read (the record
  endpoint, V-40), `record-codec.ts` its hand-rolled codec.
- `refuseOldRuleStarts` (W-97) is off everywhere; the engine's switch turns it
  on (rollout step 2). Step 4 deletes the chain-reading code
  (runbook, "Rolling out the player-seeded start"). Both size budgets are raised
  temporarily; PR-5 lowers them. Do not "fix" the block-rule code before then.

## Things not to "fix"

- **Packages build with tsdown, not tsc.** `exports` point at `dist/` (`index.js`
  and `index.d.ts`; `contracts` also `testing.*`), so a package that imports
  another sees its built `dist/`: the wireit `build`, `typecheck`, and `test`
  scripts depend on the `build` of the kit packages they import. `contracts`
  builds two entries, so the test-only entry is a separate chunk and the runtime
  entry's import graph never reaches it (checked by `check:build-output`).
  `isolatedDeclarations` is on for libraries; do not turn it off to avoid
  writing a return type.

- **Lifecycle scripts are off** (no `true` entry in `allowBuilds` of `pnpm-workspace.yaml`; `esbuild`, brought by
  `tsx`, is denied explicitly) and
  a version must be seven days old (`minimumReleaseAge`). Do not add a build
  script to the allow-list, and do not lower the age to get a fix in.
- **wireit scripts declare their inputs.** Do not replace a script by an ad-hoc
  command, and do not widen `output` or drop `files` to make a task "always
  green"; a script without `files` is deliberately uncached.

- No UI framework in the Wrapper (a small UI, and a framework's dependency graph
  would sit in the code that holds the key). Changing it needs an ADR.
- The runtime-dependency allow-list is deliberately tiny (the two noble
  cryptography libraries, in `signing` only). A new runtime dependency needs an
  ADR.
- No git submodules; no importing backend code; no fetching private contracts
  in CI.
- The Wrapper (`apps/wrapper/src`): `boot.ts` reads and validates the
  environment configuration document (`environment-config.ts`, which reuses
  the shell's `validateChainConfig` for the chain part and both boot rules);
  `wrapper-app.ts` holds the UI state (`wrapper-state.ts`, pure transitions),
  renders it (`render.ts` with `round-view.ts`, `state-views.ts`,
  `cancel-views.ts`, `dom.ts`), and polls (`snapshot-poller.ts`). Whether a
  round is over and how it is polled take the shell's cancel state
  (`round-input.ts`: `roundEnded`, `pollModeOf`): `settling` polls fast at any
  status and through the round's failed state, a typed error, or a rejected
  read (only a final state stops it, `wrapper-app.ts` `followed`);
  `check-later` reads every 30 s (`checkLaterDelayMs`) plus "check again",
  and so does an `active` round whose move or cash-out is not confirmed
  (`pollModeOf`'s `unconfirmed`, W-16), which a typed error stops like any
  poll outside the cancel's states; "check again" first clears a shown typed
  error, as "try again" does (`wrapper-app.ts`);
  `ended`, `not-taken`, and `sent` stop it. `main.ts` takes the launch code first;
  `boot.ts` opens the session once configured, and `session-wiring.ts` shows
  the opening, connects the session's read and intents, maps the shell's
  `RoundState` to the UI's `RoundCheck`, and mounts the game frame (sandboxed,
  `src` set only after the bridge accepted D, with `?parentOrigin=`), into a
  game host `render.ts` builds once and never re-renders. `json-rpc.ts` is the
  tip check's transport. The operator contract
  (`specs/wrapper/operator-embedding.md`, W-49a to W-49f; ADR-006, accepted)
  is built: `message-dispatch.ts` is the page's one `message` listener,
  installed at boot before the configuration is read and routing by `source`
  (the parent to the shell's operator channel, the game frame to the bridge);
  `embedding.ts` is W-49a's framing decision (direct embedding only; with
  `location.ancestorOrigins`, exactly one listed entry, which proves the parent
  and needs no `hello`, ADR-011); `operator-gate.ts` opens to that entry, or
  awaits the handshake where the list is missing, before `boot.ts` opens the
  session, so nothing is redeemed, signed, mounted, or offered before
  `welcome`, and starts
  `height-observer.ts` for `resize` (`H_min`) after it; `operator-links.ts` builds the
  lobby and deposit anchors from `context.links` in W-49f's states only, once
  the gate opened (`allowLinks`), never while a start or cash-out call is in
  flight (`callInFlight`, from `session-wiring.ts`), and the "chain check not
  independent" notice hides nothing. Never relax a refusal to "allow when
  unknown", never navigate from script, and keep the configuration's
  disjoint-origins rule (`overlapping-origins`) checked against the page's own
  origin. The UI reads only its input types (`round-input.ts`),
  handed over already validated by the session; it imports only `shell`
  (lint). The build adds SRI, a `<meta>` CSP, the
  headers file, and the integrity manifest, then verifies the output directory
  on disk against the manifest (`release-integrity.ts`, `release-headers.ts`).
  There is no `publicDir`, and no dynamic `import()` (its chunk would get no
  SRI, so the build refuses it).
- The Wrapper bundle is built identically for every environment; values come
  from one configuration document. Do not add per-environment builds or a test
  build: the e2e tests the unmodified release bundle and stubs
  `crypto.getRandomValues` from outside with Playwright's `addInitScript`.

## Known open items

- **The verify page** is the kit's (backend TPO, 2026-10-18), specified in
  `specs/verify-page.md` and built, its e2e rows and book rounds (#156)
  included: `apps/verify` (private) holds checks 1 to 7 and a book round's
  check 8 (the drawn row and the table's commitments recomputed from
  `book.table`, OQ-B11), the configuration read (with `earlierPins`, V-3b, the one field
  the Wrapper's validator refuses; only check 3 reads it), the states and their
  view (V-3 to V-14; "What is built" in the spec), its HTML (`index.html`, mount point
  `#verify-root`, entry `src/main.ts`), and a Vite `build` (base `/verify/`,
  the test-only-entry guard on, production only). The Wrapper's build copies
  `apps/verify/dist/` into its release under `verify/` with its own `<meta>`
  policy, SRI, and manifest entries, `headers.json` is keyed by path (`/*`,
  `/verify/*`), and the size budget measures `verify/` apart. The
  test-only-entry guard (`tools/test-only-entry-guard.ts`, with
  `tools/guard-text.ts`) is shared by both builds from `tools/`, so neither app
  imports the other. The verify API document (`GET /verify/v1/rounds/{roundId}`,
  `contracts`' `schemas/verify.v1.openapi.yaml`, generated types
  `VerifyApi*`, synced from the backend; the lock records the source commit) is vendored; the request is
  `play-client`'s `getRoundVerification` (a read with no credential, body
  `unknown`; A-1 closed), `verify-api.ts` maps its errors to the page's states,
  and `verify-body.ts` (with the readers it uses) is the only code that
  validates the body, mapping `RoundVerification` to the page's evidence (the
  spec's "The evidence"). A-1 to A-4 were decided by the human on 2026-10-20; A-5 (what a round
  without entropy or commitment does, the decoded `newRound`, the written
  payout text) is settled: a voided or refused round is its own V-8 state, with no "check again". The fairness kernel's public vectors are in `contracts`
  (`kernelVectors.v1`, 203 vectors in nine sets: `seed` and `shuffle-draw`
  locked at one source commit, `steps-derive` and `derive` at a later one,
  `round-secret-hash`, `coin-flip-payout`, `weighted-draw`, and `book-draw` at
  a third, `book-table-commitment` later, each set's
  commit in `contracts.lock.json`; the verify API's
  `kernel.vectorSets` lists them in that order, later sets appended). Check 5
  replays `round-secret-hash` (OQ-B10); check 7 recomputes a Coin Flip
  round's payout from `game.terms`, `bet`, and its recomputed outcome (a loss
  pays 0) and compares it as V-6's amount text with the body's `payout`
  (OQ-B9; `payoutTermsHash` still taken as signed, not tied to `game.terms`);
  a book round's payout and won or lost label are check 8's (OQ-B12, #291).
  All decided by the human 2026-10-29 (OQ-B11: 2026-11-30). Since
  2026-11-30 check 5 and check 7's seed and each played
  step's losers (StepsDerive over `game.terms.nodes` and the path of
  `recomputed.steps`, the evidence keeping each step's `node` and full `losers`)
  run for a config round of any shape (`fairness-run.ts`, `compareLosers` in
  `fairness-checks.ts`); a one-step, two-option round (`isOneStepTwoOptions`)
  gets check 7's status and payout by Coin Flip's own rule, and any other shape
  gets them over the signed path (#290: `steps-end.ts` reads how the last signed
  action, check 7's losers, and `closeReason` end the round; `steps-payout.ts`
  is the kernel's `stepsPayout` schedule, replayed from
  `kernel/public/v1/steps-payout`; a cancel is `canceled`, a losing pick `lost`
  paying 0, a cash-out or a surviving last pick `won`, a time limit after a
  surviving pick `won` at or above the bet and `lost` below it, the payout the
  game's full payout, never the credit; V-12 item 7, OQ-SP1 to OQ-SP6), and
  "matches" needs check 7's `status` comparison (`STATUS_COMPARISON`, read by
  `verdictOf`); an end the vectors and the document do not cover is V-8's
  `payout-not-recomputed` (check 7's note says why; never a mismatch). The
  played path is the round's signed path, #292: check 10, V-23,
  `specs/verify-page/the-signed-actions.md`): its items 1 to 4 (order, chain from
  the recomputed `T_0`, signatures under the registry pair check 3 selected,
  transcript head; `signed-actions-check.ts`, with `signed-hash.ts` recomputing
  one action) and items 5 to 7 and 9 (the texts' grammar, rebuilt with
  `actionGrammar`; the played path; each pick inside the terms; the replay's
  agreement; `signed-grammar.ts`, `signed-path.ts`) are built, and item 8 (`signed-closing.ts`:
  no action after a losing pick, a last pick, or a cash-out, and a cancel is
  its only action, over the losers check 7 derives and passes through
  `laterChecks`), with
  `later-checks.ts` wiring checks 9 and 10 into `verifyRound` and
  `actions-view.ts` showing it. The backend's path reading (a path entry is a
  node id; the tile only in the text `pick row <r> tile <o>`) is the code's, and a
  text outside the grammar leaves items 5 to 9 "not checked", never a mismatch.
  Decided 2026-11-30: check 7 reads the signed path only when check 10's items 5
  to 7 match (`recomputeFairness` calls `playedPathOf`; otherwise the API
  replay's path, OQ-SA10), a Coin Flip's pick is then the signed move's, and the
  verdict requires check 10 to match (OQ-SA12): an ended config round whose
  check 10 is not "matches" is the V-8 reason `actions-not-checked`, before
  `payout-not-recomputed`. A Coin Flip round with no signed action (a `canceled`
  one included) is therefore never V-6. The vendored document carries only the sentence
  "a closed steps round accepts no action after a losing pick, a last pick or a
  cash-out, and a cancel is its only action": item 8 checks that, and any
  other closing rule stays unchecked until the document states it (a
  `TODO(#292)` in the spec). Item 8 is never run over the `closes` signing vectors (they are not
  engine sequences; the tests check them without losers). Item 10 (`signed-close-authorization.ts`,
  `closeAuthorization`, OQ-SA17 to OQ-SA21): the signature recovers (strict) to the
  pinned runtime signer of the registry pair check 3 selected, never to the body's
  `commitment.adminSigner`, over `hashCloseRoundAuth` of `newRound.roundId`, the payout's base units,
  `expired`, `resultHash`, `lastActionHash`, and `expiry`; `lastActionHash` equals the last action's
  recomputed struct hash (32 zero bytes with none); the payout (written in the bet's decimals and
  currency) equals check 7's recomputed payout (`PAYOUT_COMPARISON`), "not checked" when check 7
  recomputed none; `expired` equals `closeReason`. `resultHash` is shown as not checked (the document
  does not say what it is computed from) and `expiry` is never compared (no clock). Item 10 matching
  sets `ActionsShown.complete`, which lifts "completeness not checked" in V-6 and V-8's
  `payout-not-recomputed` text; a round with no close authorization keeps the label and check 10 is
  unaffected; a mismatch is check 10's (V-7). `laterChecks` takes check 7's result for the losers and
  the payout; fifteen open questions).
  Its checks 5 and 7 follow the SuperEngine fairness kernel, kernelVersion 1
  (public; SHA-256 commitments and seed via Web Crypto, StepsDerive with the raw
  `keccak256` that `signing` exports). ShuffleDraw's input checks, hashed
  words, limit `2^256 - (2^256 mod m)`, and counter rule are stated by the
  vendored `kernel/public/v1/shuffle-draw` set's description; it has no
  rejection vector (every vector accepts at counter 0), so the kit's unit
  tests of the limit (`drawLimit`, `acceptDraw`) exercise a rejection. Decided 2026-10-18: a new private app `apps/verify`
  that never imports `shell` and holds no credential; a quorum read of block
  N's hash through its own read-only JSON-RPC module (W-26a and W-26b's rules);
  its own size budget; a required `verifyApiBaseUrl` configuration field (the
  Wrapper's validator accepts and requires it, and does not use it at run time; the
  validated document keeps it for `verifyContentSecurityPolicyFor`; it ships
  before, or with, any document that carries it). The field stays required
  (D-4) and is always the page's own origin plus `/verify/v1`: the verify API
  sends no CORS headers on any surface, so it is read same-origin only (D-10,
  the TPO, 2026-10-27), through the edge route in preview (the edge keeps
  `/verify/v1/` on the backend and rewrites `/verify/rounds/*` to the page,
  b6e1e48) and each Pages site's API proxy on staging; both validators refuse
  a field whose origin is not the page's own (V-3a, decided 2026-10-28; the
  caller passes `location.origin`). Served on the
  Wrapper's origin, the page is
  that origin's trusted code and MUST NOT use `navigator.locks`,
  `BroadcastChannel`, storage, or workers (`tools/shared-origin.test.ts`,
  VT-10, built). Decided 2026-10-19 (D-5 to D-9): a Coin Flip pick outside
  `[0, n)` fails check 7's status; `keccak256` is bytes in, bytes out; the
  verify app is ignored by changesets (its notes go in the Wrapper's). Its derivations are keyed on the kernel version the
  verify API's response carries as `kernel.version` (the Snapshot has none); an
  unknown version is "not recomputable". Book rounds (#156, V-18 to V-21,
  decided by the human 2026-10-29): a body with `book` is a book round
  (`verify-book.ts` validates it and holds V-18's predicates, `contradictsBook`
  (`book` with `createRoundAuth`, `readyHash`, signed actions, or `game.terms`)
  and `hasNoRoundKind` (neither `book` nor `game.terms`); `parseEvidence` in
  `verify-body.ts` refuses a body either one holds for); `verifyRound` hands it to
  `verifyBookRound` (`book-checks.ts`): checks 1, 5 (plain SHA-256), 6 (with
  `entropy.chainId` held to the pin), and 7 (the seed, via `book-fairness.ts`)
  recomputed, 2 to 4 `not-applicable`, 8 (the draw) recomputed from `book.table`
  (the API sends the rows, at most 250,000, which `verify-book.ts` keeps as
  text; `checkBookDraw` in `book-fairness.ts` redraws the row from `reveal.seed`
  and recomputes the table's commitment; no table, check 8 not checked;
  `multiplierMilli` not a multiple of 10 is a mismatch of the commitment),
  and check 8 also compares the payout (`floor(baseBet × multiplierMilli /
  1000)`, `baseBet = bet / book.cost`, `bigint` only; a bet not divisible is a
  mismatch) and the won or lost label, from the page's own redraw (OQ-B12,
  #291); an ended `won`/`lost` one with check 8 matching and the rest passing is
  V-6, and V-8's `book-payout` reason only while check 8 is not checked (no
  table). The verdict's types and the parts both kinds
  of round share live in `round-report.ts`.
- **The wallet-delegated action key** (#220; RFC-006 archived and ADR-012
  accepted on 2026-11-20; S3 merged, S2 and S4 to S7 built by #220's pull
  request). Specs: `specs/wrapper/the-wallet-delegation.md` (W-62 to W-73),
  `specs/signing-page.md` (SP-1 to SP-15), V-22 (the verify page's check 9).
  A player may sign, once per session, a `KeyDelegation` naming the shell's
  own action key (now drawn at the session's open, W-9); every start carries
  it, W-22's resend too. All wallet code is in `apps/signing-page`, on its own
  origin on another registrable domain (its own Pages project: staging's is the `pages-stage`
  secret `PAGES_SIGNER_PROJECT`, production's the `pages-prod` one; no custom
  domain is assumed; origins are deployment configuration, not confidential, never in the repository), shipped under `signer/` in the Wrapper's artifact, never served on
  the Wrapper's site; `connect-src 'self'` for its configuration document, no
  API, no COOP. The Wrapper opens it under the click, talks `se.delegation/1`
  (a third route of the one listener; same-window messages dropped), and the
  shell checks the signature itself. At the W-26 point a delegation check sits
  beside the tip check (by bytes and integer; `missing` judged past
  `starting`; a later different object is `changed`, handled as a re-issue).
  Production offers nothing until a release vendors an `approved` notice: the
  only notice is `en-draft-1`, `pending`, and `acceptPendingNotices` is
  refused in production. The configuration job builds `signingPageOrigin`,
  both pending flags, and the signing page's document from
  `PAGES_SIGNER_ORIGIN` and `PAGES_ACCEPT_PENDING_NOTICES`. The verify page's
  body reading is closed to the vendored document since S7. In the Wrapper
  (S6), `delegation-wiring.ts` follows the shell's state, owns the consent
  dialog (`consent-dialog.ts`, a `<dialog>` on the body opened with
  `showModal()`), and calls `openSigningWindow` in the confirm's click; the
  menu's entry is `bar-menu.ts`'s, the alert line's `delegation-alert.ts`'s
  (it follows the `refused` state, never the problem's code), and the two
  configuration fields `delegation-config.ts`'s, spelled again in
  `apps/verify` and held alike by `tools/config-parity.test.ts`. Do not add a
  wallet call, a `window.ethereum` read, or wallet storage to the Wrapper or
  the shell; the UI's look waits for #256.

<!-- TODO: production hosting of the Wrapper (staging is ADR-008's push to Cloudflare Pages; production is to come, #133; credentials and hostnames stay outside this repository). -->
