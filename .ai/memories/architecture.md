---
description: Package boundaries, key custody, how contracts and vectors flow, and decisions an agent must not "fix". Read before changing structure or adding packages.
last-verified: 2026-12-16 (the session close, W-103; demo mode, W-102; earlier: the W-34 balance paragraph and the W-100 start throttle reviewed against the code; earlier, 2026-12-09: the verify page's designed look, V-25 to V-35, #256 first slice; PR-5: the `block` rule set, the cancel, the chain reads, and the tip checks are gone from the shell and the Wrapper; the player-seed rule set is the only start path; earlier: the verify API document re-vendored with the four book-draw vectors named in the status description, #244; the verify page's book payout and won or lost label in check 8, #291, OQ-B12; the verify page's check 10, items 1 to 10 (`signed-closing.ts`: item 8 checks the closing-rules sentence the vendored document carries and no more; `signed-close-authorization.ts`: item 10 checks the engine's signed close statement, #292); architecture, package map, and contracts sections reviewed against the code)
---

# Architecture (agent context)

The contract is the kit's [client kit spec](../../specs/client-kit.md) and
[Wrapper spec](../../specs/wrapper.md); this note is the orientation around
them. `contracts`, `signing`, `snapshot`, and `play-client` have code; `shell`
has five slices (redaction, logger, key custody, the signer lock, the
transcript state; the session configuration; the seeded start with its
commitment and reveal checks; the `se.controller/1` game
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
  `game-sdk-ts` (`@intraverse/se-client-game-sdk-ts`, `packages/game-sdk-ts`;
  RFC-013, ADR-024) is a leaf with no kit and no runtime dependency: the
  `se.controller/1` types, the game-side client (`connect`), and a `/testing`
  subpath; `shell` takes it as a devDependency for types only (its published
  `.d.ts` inlines them through tsdown's `deps.dts.alwaysBundle`, and
  `tools/build-output-type-only.ts` proves no SDK import remains; `shell` has no
  `./controller` subpath any more); `reference-game` depends on the SDK alone at
  run time (a Vite guard fails its build on any other runtime import, and the
  lint bans other bare specifiers in its non-test sources); `examples/*`
  (vanilla-ts, pixi, steps-ts; private) depend on the SDK and `pixi.js` (example-only,
  ADR-025);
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
  independent check that only tests import the test-only entry, directly or
  through relative imports (the Wrapper's serve-only pages are the
  exceptions: the design system page, `apps/wrapper/dev/`, and the game SDK's
  playground, `apps/wrapper/playground/`, `pnpm dev:playground`, decided by the
  human 2026-12-17; the design page is never built, and the playground's one
  build, `pnpm build:playground`, is the hosted playground's, ADR-028).
- **`contracts` is data only.** No validator, client, encoder, or helper in it.
  Two entry points: runtime (schemas, each Snapshot schema without its
  annotations, generated types) and test-only (vectors). Bundles read the
  annotation-free schemas (`snapshotValidationSchema*`), never the documents,
  so no schema prose ships.
  Only tests (and the never-built dev page) import the test-only entry; the build fails if a vector reaches any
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
  `cancelRound` has the retry class `never`, like the redeem, though the shell
  signs no cancel any more (W-25 is withdrawn): do not make it `idempotent`.
- **Shell internals stay internal.** The shell's public entry is the redacting
  logger, `REDACTED`, `ShellError`, and the session configuration's validation
  (`validateSessionConfig`, for the boot rule), and the game bridge (`createControllerBridge`) with
  the `se.controller/1` message types, and the UI's Snapshot reader
  (`createSnapshotReader`: validated Snapshots and typed Play API errors only,
  decided in human review 2026-10-17; never a key, a token, or a signing
  capability). The bridge holds no secret: the pick use
  case is injected, and the game's copy of a Snapshot is built from an
  allow-list (W-38), never by deleting fields; do not "simplify" it into
  forwarding the Snapshot. The bridge's pick pre-check is an early filter, not
  the gate: the pick use case must re-check W-23 against the shell's own latest
  Snapshot and refuse a step already signed (W-15). The `hello`'s optional
  `capabilities` is a closed list (`inset`, `turbo`, `overlap`, and `reveal`; an unknown
  one fails the `hello`), and `layout` goes only to a game that declared
  `inset`, first
  right after its `hello` (after the `snapshot` due), then on a change
  (`controller-layout.ts`, RFC-005, ADR-014); the value is the Wrapper's own,
  derived, never a game's. `settings` (`{ turbo }`) goes only to a game that
  declared `turbo`, after the `snapshot` and the `layout`, then on a change
  (`controller-settings.ts`, RFC-010, ADR-017); the turbo setting lives in the
  Wrapper's memory (`apps/wrapper/src/play-settings.ts`), is shown as the bar's
  Turbo button only for such a game, and is a hint: never autoplay's interval
  or a check. `rounds` (`{ depth }`) goes once, right after the first
  `snapshot` message that follows the accepted `hello` (the depth needs the
  session's presentation, W-53), only to a game that declared `overlap`
  (`createRoundsSender` in `bridge-rules.ts`, RFC-011, ADR-018): depth 8
  (`OVERLAP_MAX_DEPTH`) in a book session, else 1, fixed when sent; only the
  first valid `hello` counts, so the per-round rules outlive a game's fallback.
  A round that is not the newest open round with no commitment after W-84's
  30 s wait (decided only at events: the wait's end, a newer round held, a
  failed check; never by a read),
  and every unsigned round after a failed check (W-88), is given up for good
  (`seeded-round.ts`' `givenUp`: never signed afterwards). Above
  1, **overlapping book rounds** (W-100, `session-overlap.ts`): manual bets go
  beside the rounds in flight, each held by its round id; results go to the UI
  (`onRoundResult`) and the game in bet order, the bridge's `version` rule per
  round for such a game; autoplay stays serial; the evidence store never evicts
  any round in flight, nor one whose result has not shown yet (the UI calls
  `resultShown`; `setOpenRounds` takes the set, `setOpen` unchanged).
  Without the capability every path is the one-round path, unchanged: keep it
  so. The Wrapper's side is
  `apps/wrapper/src/overlap-wiring.ts` (the paced result queue, the parallel
  start calls, the rounds-full notice) and the bar's `betBusy` rule.
  `reveal` (W-38, W-101, ADR-019): the bridge begins a reveal when it sends
  a `reveal` game a result (never the `hello`'s answer), once per round, and
  the game's `revealed` ends it (with a `roundId`, that round; with none,
  every round held). Rounds in flight together (`overlap`) are held at once,
  each to its own 10 s deadline on the session clock
  (`packages/shell/src/reveal-hold.ts`); for a game without `overlap` a
  Snapshot of another round ends the earlier hold. The hold tells the Wrapper
  the held rounds through `onReveal` before the read lands; the bar shows
  "Revealing" with no result or balance for a held round's result, the
  latest or an overlapping round's released one
  (`apps/wrapper/src/poll-follow.ts`'s `revealHeld`), its next bet busy in
  place (open with `overlap`); the Wrapper shows no early result (W-86) for
  such a game (`session-read.ts`); autoplay's next start waits on
  `afterReveal` for its own round's reveal, even one not begun yet. It never
  gates a check, a place of the depth, or money.
  **Demo mode** (W-102, ADR-076, kit ADR-021): `context.mode` is `"demo"` only
  (absent is real) and is read from the Snapshot alone (the redeem's `mode` is
  dropped by the play client). The Wrapper shows the `demo.badge` text ("Demo Play") in the bar's
  `se-balance` slot (`bar-view.ts`, `demoBadge` in `dom.ts`; on a cover the slot
  stays for the badge), `offerOf` never offers a deposit, and
  `alertContent` words `INSUFFICIENT_FUNDS` as `error.insufficientFundsDemo`.
  The shell checks a demo round against `demoSigner` and the derived demo domain
  (chainId 0x44454D4F, verifyingContract = `demoSigner`), never the registry
  pins; the e2e demo round is the vendored config round re-signed under that
  domain (`e2e/tests/harness/demo-round.json`, held by the shell's
  `demo-round-fixture.test.ts`, since e2e signs nothing).
  **The session's close** (W-103, #392, [the rule](../../specs/wrapper.md)): the
  shell's token keeper owns it (`close` in `token-keeper.ts`, over play-client's
  `closeSession`); the Wrapper's `close-on-leave.ts` only triggers it. Chromium
  does not route a request that outlives its page, so the e2e proves a page
  leave by the page's own record of the fetch (`t94-session-close.spec.ts`).
  **Autoplay's run lives in the shell** (RFC-005 Q10,
  decided 2026-11-30; `autoplay-run.ts` over the session's own start use
  case, wired in `session-play.ts`, which taps every answer for it): the
  Wrapper only begins it, shows `onAutoplay`, and reports the stops the page
  sees (`player`, `hidden`); do not move a stop rule into the Wrapper. The
  player's run limits stop it there too (`autoplay-net.ts`: the run's net as a
  `bigint`, `loss-limit` and `win-limit`); the Wrapper only parses the typed
  limits to base units (`autoplay-limits.ts`). **The policy is the Snapshot's**
  (`autoplayPolicyOf`, `autoplay-policy.ts`, from `context.autoplay` of a
  `se.snapshot/2` book or steps Snapshot; ADR-072 of the backend, by name only): the shell
  refuses a run (`policy`) and stops one (`policy`) when it does not allow it,
  and the Wrapper reads the same function; the environment document's `autoplay`
  is deprecated and ignored, and the gate keeps no operator origin for it. The
  run
  waits only on the round its start's own answer names and arms one timer
  per result; its answers reach the UI marked `autoplay` (`ChangeSource`),
  which the Wrapper shows with cause `poll`; a steps run takes the player's
  strategy (`autoplay-steps.ts`, RFC-010 section D, ADR-027) and signs its
  moves and cash-out through the round's own pick and cash-out. The reference
  game connects through the game SDK (`apps/reference-game/src/protocol.ts`)
  and declares `inset`, `turbo`, `overlap`, `reveal`, and `controls`
  (`apps/reference-game/src/inset.ts`;
  it says `revealed` per round after its motion, `reveal.ts`), with
  its plain-`hello` fallback once after 2 s when a `layout`, a `settings`, or a
  `rounds` is missing, and its per-round version rule
  (`round-versions.ts`). The protocol types come from the game SDK; `shell`
  re-exports nothing at a `controller` subpath. The reference game takes its
  parent's origin from its `parentOrigin` URL parameter (checked against
  `location.ancestorOrigins`): the Wrapper's mount appends it
  (`gameUrlOf(gameOrigin, gamePath, ownOrigin)` in `session-wiring.ts`, which
  frames the page at the redeem answer's `gamePath` on D, `/` when absent). The seeded start (`seeded-*.ts`, with its commitment and reveal checks,
  W-84 to W-88), the round flows (`round-actions.ts`, `round-delivery.ts`,
  `round-signer.ts`), and the pick use case (`pick-use-case.ts`) are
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
  per b27afc5); the Wrapper keeps no status list. The one other source is a
  book start's answer (W-86, bug fix 2026-12): when the receipt accepts the
  start and `validateStartResult` (snapshot) passes its `draw` and `payout`,
  the round's own `over()` is true and `RoundState.result` holds `won`/`lost`
  (payout above 0 as `bigint`) with the answer's payout; no balance is ever
  derived (the Wrapper shows the latest balance read and tells assistive
  technology "updating" until the read lands; when the figure beats is W-34's,
  in [the Snapshot rendering spec](../../specs/wrapper/rendering-from-the-snapshot.md).
  The backend does not promise
  `bet.balance` at `starting` is net of the stake, so the figure is provisional
  until the read lands). `seeded-result.ts` reads the answer
  and compares it with the first `won`/`lost` read (`checkAgreement` in
  `seeded-core.ts`: payout value, currency, draw index; never a status), and
  the session's `follow` (`createFollower` and its loop in `session-follow.ts`,
  wired in `session-reads.ts`) reads the Snapshot in the background with
  W-35's backoff, handing each validated read to `onChange` as source `read`
  and to the autoplay run. Once another round is current it reads no more; a
  read in flight is checked by the earlier round only (`readFor`: not shown to
  the open-round guard or the game) and reaches the UI only when it shows that
  round over. A result after the start answered (late commitment) is told at
  once as a `read` of the round's latest Snapshot; the Wrapper takes it at the
  same `version` (`newlyEarly`, `state-transitions.ts`). An earlier round that
  fails once the next is current reaches the Wrapper through `onRoundFailed`
  (`failRound`, `WrapperState.failedRound`), and `EndedRound.early` keeps its
  id back until a read shows it over. The Wrapper's UI port
  (`session-read.ts`) shows the shell's result in the Snapshot's place while
  the check is marked `early` (balance updating, round id and verify link
  held back). Known gap: when that read lands, the redrawn status heading can
  drop the focus to the body (as any poll's redraw does); a rule that a
  redrawn heading keeps the focus is a follow-up (#378). The
  launch code is taken by `takeLaunchCode`, which the Wrapper's entry calls
  before any request. The environment configuration, never a Snapshot or a
  response, pins the backend signer and the registry domains
  (`validateSessionConfig`); the shell reads no chain.
  The signing session (lock + key) and
  the per-round transcript state are not exported, so the UI cannot sign an
  arbitrary action text; they are reached through the round flows. Every use of
  the key checks the signer lock first (no lock, no Web Locks API, a lost lock:
  `lock-not-held`). Its injected seams are listed in
  `specs/client-kit/the-shell-package.md` ("Provisional items"): the domain and the Snapshot-reading rule, which is the
  shell's own. Do not hard-code them. After a 400 `INVALID_ARGUMENT` or a
  409 `STALE_ACTION` a round holds and reads the Snapshot; it signs again, from
  the next sequence, only when the Snapshot shows its own action applied
  (W-19). The shell signs no cancel (W-25 is withdrawn): a round the engine
  cannot settle stays `resolving` until the engine settles it. The Snapshot read keeps answering the session's ended round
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
  notice. At `idle`
  and on a round's result, where nothing polls, the page becoming visible
  again (not `focus`) reads once after a 1 s debounce (`balance-refresh.ts`, wired in
  `boot.ts`; RFC-001 Q16): a quiet read (`readQuietly`) that drops a failure. The
  rules change only with a vendored contract change
  (W-35). The session folds them in (`session-reads.ts`). A
  move or cash-out whose send had an unknown outcome (no answer, or a 503 not
  marked `retryable: false`) is resent once, from the flow's `observe`, when a
  read shows the round `active` at the step before it (`round-flow.ts`,
  `resendLost`; human review, 2026-10-18): the recorded body, never re-signed. The once-only state is the
  delivery's (`resendOnce`), shared with the manual `resend`: never a third
  send. `isUnknownOutcome` is the one definition of a lost send for every action. The bet is never resent: a lost answer is recovered by polling the
  Snapshot (`seeded-bet.ts`, W-83, W-84). The Play API document says a move or
  cash-out may be resent after a 500 `INTERNAL` or a 503, but the kit keeps them
  more conservative (human review, 2026-10-19): no resend after a 500
  `INTERNAL` or a 503 marked `retryable: false`, the reads decide. Keep
  `isUnknownOutcome` and `mayBeStored` as they are for the move and cash-out. The backend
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
  text, no alert heading id). The lines above the bar (`.se-lines`, the bar's
  first child: the alert line, then the note line) sit over the stage's bottom
  edge so the bar never grows, their text in full (the alert a box that
  scrolls only past 15rem; `markOverflow` on it and on the status slot). The
  note line holds what the status heading says more of (`BarParts.note`, the
  heading's `aria-describedby`); no text in the bar is cut short, and a detail
  that only repeated the bar is gone.
  RFC-005 the bar is one dark line from 62rem (two rows from 40rem, three
  below, the status slot one 2.75rem row under 62rem; Min and Max show only
  from 80rem, the Turbo switch's word from 50rem to 62rem and from 70rem; an
  autoplay start slot stays 11rem from 40rem to 50rem, the segment included),
  every slot of a fixed size, so the bar's height `B` changes only with width
  or text size; paper (`--se-accent`, `#f5f7fa`) is the action colour and mint
  (`--se-win`) means a checked proof or a win only; labels in sentence case,
  two weights (400, 700); it floats over the stage
  from 62rem, and from 40rem over an `inset` game (`stage-layout.ts` sets `data-bar`, `float` or `dock`, and computes the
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
  A failed verdict puts the transcript state in `failed`. A pick needs both a `ready` verdict and an `open` or `adopted`
  state: keep both guards.
  `createSnapshotReader` is built only by the shell or the Wrapper's
  composition root; only the reader object reaches the UI.
  The `typedData` the flows send is `signing`'s `encodeTypedData` in base64
  (`typed-data.ts`); no options type carries an encoder: a test passes one
  only as the separate `FlowTestHooks` argument of the internal constructors,
  and the session passes none. Do not move it back into an options type.
  D is the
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
  `player-cancel` round of `closes`); the verify page uses it, and the shell signs no cancel. Draw-registry types are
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
- Changes within `/play/v1` and `se.snapshot/2` are additive; clients are
  tolerant readers only within what the synced schema allows (its objects are
  closed, so a new Snapshot field or status needs a kit sync). A breaking
  change is a new surface or schema version and a new major of the affected
  packages. After the first release, additive only.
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
- The Solana entropy reads `entropy/v1/solana` are retired (ADR-015, decision
  6): no lock entry, group, or export remains. The two Solana Snapshot vectors
  (`valid/coinflip-won-solana*`) stay with `se.snapshot/1`, which old rounds'
  evidence needs.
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

- **The session holds a `SeededRound`** (`session-round.ts`, `seeded-round.ts`),
  config or book, through the one `player-seed` start. A book round signs only
  its `PlayerSeedStart`: a pick or a cash-out on it is `not_legal` with no
  request.
- **The W-53 guard runs before every round rule.** `session-presentation.ts`
  fixes the session's `presentation`, `model`, `config.kind`, and
  `config.model` from its first validated Snapshot. `session-reads.ts` owns it
  and admits every Snapshot (`see`, a start's answer, a `ROUND_ACTIVE`
  problem's embedded one), and a config round checks it too through
  its `admit` option (its own answers and reads). The first
  refusal closes the game's bridge; every use case then answers the
  `SessionRead` kind `session-changed` and reads, starts, signs, and forwards
  nothing.
- **A book round's statuses are the schema's rule.** The vendored schema
  (from a later synced version on) refuses a `playback` Snapshot at `active`,
  `resolving`, or `canceled`, so `validateSnapshotV2` and `validatePlayProblem`
  do, first at `/status`. The shell validates with them directly and has no
  book-status rule of its own; do not add one back (the interim
  `book-status.ts` of #161 was removed by the re-vendor).
- **The bridge builds each Snapshot's copy on receipt** (`bridge-rules.ts`,
  `playback-copy.ts`), before the `hello` too; a `playback` copy that fails
  closed is never held or sent, and `onCopy(false)` tells the Wrapper (`true`
  once a later copy is built). It sends only the presentations the game
  declared; another makes the game incompatible. A `hello` needs all seven
  statuses, not `steps`.
- **The verify page's side of the `block` signed start** (V-24, old rounds): a book body with
  `signedStart`, `receivedStarts`, or `startRefusal` is a signed-start round.
  `book-checks.ts` keeps V-19's numbering: check 5 adds the signed
  `secretHash`, check 6 reads the signed slot on the `solana` source
  (`checkStartBlock` over `checkBlockAt`) and compares `cluster`, check 7 takes
  `bookSeedOf` (`kernel/public/v1/book-seed`), and check 11
  (`start-signature-check.ts`) compares round, currency, stake, the signer
  (`book.actionKey`, under `drawRegistryDomain`), and `book.resultHash`. The
  session is never verified (no delegation on a book round) and the on-chain
  draw record is pending (no draw-registry read); neither is a failure.

## The verify page's view (#256)

V-25 to V-35, `specs/verify-page/the-look.md`. The header, the footer, and the
`<noscript>` card are static HTML in `index.html` (`#verify-root` stays empty);
the script renders only into it. The view is plain DOM over `dom.ts` (text
glyphs with `role="img"`; the disclosure chevron is the one SVG), `view-parts.ts` (badges, rows, Copy),
`summary-view.ts` (the summary and the round id's fingerprint), and
`check-view.ts` (each check a heading row over a `hidden` panel, open from the
start only for a mismatch). A check's reason stays outside the panel, and so
does whatever it did not establish: `CheckResult.unchecked` (items not run) and
`CheckResult.caveats` carry that apart from `comparisons` and `details`, so a
closed row never reads as more than it checked. A new line of that kind goes in
one of the two, never in a detail (`render-not-established.test.ts`). Heights and states are classes, never an
inline style (the policy). The tokens live in `styles.css`; the dark ones apply
on screens only, so paper is light.

## The player-seeded start (RFC-009, ADR-015)

One rule set in the kit's flow: `player-seed` (every round the engine starts
under the player's seed). The `block` rule set (old rounds, V-1 to V-35 checks,
unchanged, verifiable for good) is the verify page's alone.

- `signing`: `player-seed.ts`, `seeded-start.ts` (the `player-start/v2` and
  `round-commitment/v1` formulas, replaying the vendored vectors),
  `evidence-fragment.ts` (the verify link's fragment).
- `snapshot`: `se.snapshot/2` only (`narrowing-v2.ts`, `validateSnapshotV2`).
- `shell`: `seeded-*.ts` and `session-seeded.ts` run the flow; the evidence sits
  behind a port the shell owns. The Wrapper injects `sessionStorage` (memory when
  blocked) in `apps/wrapper/src/evidence-storage.ts`, the only storage it
  touches, under `se.evidence.v1.*` and `se.evidence.index.v1`. The key and the
  token never enter it (AGENTS.md).
- `apps/verify`: `verify-rule-set.ts` picks the rule set; `player-seed-*.ts`
  hold its checks, `contract-record.ts` the one chain read (the record
  endpoint, V-40), `record-codec.ts` its hand-rolled codec.
- The shell refuses a Snapshot of the old rule set (`old-rule-refused`, W-82),
  and the Wrapper refuses `se.snapshot/1`. The chain-reading code, the cancel,
  and the tip checks are deleted (PR-5); `refuseOldRuleStarts` is gone, and so
  are the temporary size-budget raises.

## The game-owned HUD (RFC-013, built)

Rules: `specs/wrapper/the-game-owned-hud.md` (W-104 to W-112).

- **The grant** comes from the redeem answer (`play-client`'s
  `operations.ts`, `controls` on `PlaySession`; a hand-written type until the
  backend's contract is vendored, a `TODO(play-api)`). A game asks with the
  `controls` capability; the shell answers `controls` (granted or not, with
  `sdk`) and the grant takes effect only on the game's `controlsAck`.
- **The shell checks every command** (`game-message-hud.ts` parses,
  `controller-hud.ts` checks: the armed stake, the ladder, the gap, the depth,
  then W-106's check then consume, then the balance, then the confirm of a
  raised stake) and calls the session's own start and cash-out; the Wrapper
  supplies the ports (`apps/wrapper/src/hud-wiring.ts`: its UI state, the
  activation through the shell's `createDomActivation` (`dom-activation.ts`),
  the raise confirm and the autoplay dialog in `hud-dialogs.ts` and
  `hud-autoplay-dialog.ts`, the money and statuses sent in `hud-money.ts`).
  The game gets amounts as strings and never the balance.
- **The SDK version gate** (`sdk-gate.ts`, W-110, ADR-026) runs at `hello` for
  every game whose `controls` names its SDK: a compiled floor
  (`PROTOCOL_FLOORS`) and the environment's `gameSdk`; blocked gives the
  Wrapper's "This game needs an update" cover.
- **While granted** the bar becomes a band (W-108); the receipt, the menu (balance, "Cash
  out", free bets, "Stop autoplay"), the armed-stake chip, the demo badge, and
  every cover stay the Wrapper's (`hud-bar.ts`). The playground
  (`apps/wrapper/playground/`, `pnpm dev:playground`) runs this UI over a
  scripted stand-in play session.

## Things not to "fix"

- **The Wrapper calls `PaymentRequest.show()` and `navigator.share({})` on
  purpose, expecting them to reject** (W-106, RFC-013 decision 97). They are
  silent activation consumers: a granted game's `start` is accepted only after
  one of them clears `navigator.userActivation.isActive` and the Wrapper reads
  it back as `false`. Do not remove them, log their expected rejection, or check focus
  instead (focus is forgeable). `payment=(self)` in the Wrapper's
  `Permissions-Policy` is what lets the Chromium one run; the game's frame never
  gets `payment` or `web-share`.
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
  the shell's `validateSessionConfig` for the pins and the boot rule);
  `wrapper-app.ts` holds the UI state (`wrapper-state.ts`, pure transitions),
  renders it (`render.ts` with `round-view.ts`, `state-views.ts`,
  `dom.ts`), and polls (`snapshot-poller.ts`). Whether a round is over and how
  it is polled (`round-input.ts`: `roundEnded`, `pollModeOf`): an `active` round
  whose move or cash-out is not confirmed reads every 30 s plus "check again"
  (`pollModeOf`'s `unconfirmed`, W-16), which a typed error stops; "check again"
  first clears a shown typed error, as "try again" does (`wrapper-app.ts`). `main.ts` takes the launch code first;
  `boot.ts` opens the session once configured, and `session-wiring.ts` shows
  the opening, connects the session's read and intents, maps the shell's
  `RoundState` to the UI's `RoundCheck`, and mounts the game frame (sandboxed,
  `src` set only after the bridge accepted D, with `?parentOrigin=`), into a
  game host `render.ts` builds once and never re-renders.  The operator contract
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
  flight (`callInFlight`, from `session-wiring.ts`). Never relax a refusal to "allow when
  unknown", never navigate from script, and keep the configuration's
  disjoint-origins rule (`overlapping-origins`) checked against the page's own
  origin. The UI reads only its input types (`round-input.ts`),
  handed over already validated by the session; it imports only `shell`
  (lint). The build adds SRI, a `<meta>` CSP, the
  headers file, and the integrity manifest, then verifies the output directory
  on disk against the manifest (`release-integrity.ts`, `release-headers.ts`).
  There is no `publicDir`, and no dynamic `import()` (its chunk would get no
  SRI, so the build refuses it). The bundle is one script with SRI, never
  split: in Firefox and WebKit an `import` of a split chunk is fetched again
  without the chunk tag's integrity, and `modulepreload` does not reach
  Safari 16 (decided by the human, 2026-12-11).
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
  that never imports `shell` and holds no credential; no chain read: an old round is checked from the block value stored with it;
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
  own action key (now drawn at the session's open, W-9);  every start carries it. All wallet code is in `apps/signing-page`, on its own
  origin on another registrable domain (its own Pages project: staging's is the `pages-stage`
  secret `PAGES_SIGNER_PROJECT`, production's the `pages-prod` one; no custom
  domain is assumed; origins are deployment configuration, not confidential, never in the repository), shipped under `signer/` in the Wrapper's artifact, never served on
  the Wrapper's site; `connect-src 'self'` for its configuration document, no
  API, no COOP. The Wrapper opens it under the click, talks `se.delegation/1`
  (a third route of the one listener; same-window messages dropped), and the
  shell checks the signature itself. The shell no longer checks the round's delegation (W-72 is withdrawn): the
  engine's commitment names the action key (W-84).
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
  the shell. Their designed look (#256) is `specs/signing-page/the-look.md`
  (SP-16 to SP-23) and `specs/wrapper/the-consent-look.md` (W-91 to W-96); the
  delegation's outcomes in the bar wait for the control bar's work.

<!-- TODO: production hosting of the Wrapper (staging is ADR-008's push to Cloudflare Pages; production is to come, #133; credentials and hostnames stay outside this repository). -->
