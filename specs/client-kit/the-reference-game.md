# The reference game and the controller types

Part of the [Client kit spec](../client-kit.md), section
[Contract](../client-kit.md#contract).

`apps/reference-game` is a minimal `steps` game: the target of the e2e suite and
a sample for game developers. It plays Coin Flip (one step of two options, as
heads or tails) and any other `steps` round as rows of tiles; Cash or Crash
`[3,3,4]` is the second configuration it is tested on (RFC-002). It is not a
production game, is never published, and holds no key, no token, and no amount.
It speaks the game's side of `se.controller/1`
([W-38](../wrapper/the-game-iframe-and-the-controller-boundary.md)) and nothing
else.

**Amended by RFC-013 and RFC-012 (accepted by the human, 2026-12-17).** These
replace what this file says otherwise, and land with RFC-013's slices 2 and 7:

- **The types and the client come from the SDK.** The `se.controller/1` types
  move from `shell`'s `./controller` subpath, which is removed, to
  `@intraverse/se-client-game-sdk-ts` ([the packages](./packages.md)); the
  section below describes the subpath until then. The game talks to the Wrapper
  through the SDK's `connect` and so takes the SDK's parent-origin rule, which
  requires the `parentOrigin` parameter: the game's own check (which decides
  whether it shows that it cannot start) requires it too, so a frame URL without
  it talks to nobody even where the browser reports the parent.
- **One run-time dependency.** "No package at run time" becomes "the SDK alone":
  the build's guard and the lint admit the bare specifier
  `@intraverse/se-client-game-sdk-ts` and nothing else, and the guard lets a
  build load the SDK's built files (`packages/game-sdk-ts/dist/`) and no other
  file under `packages/`; the SDK's test-only entry,
  `@intraverse/se-client-game-sdk-ts/testing`, is admitted only in the tests and
  their fixtures (lint) and outside a build (guard), and the component tests use
  its `createFakeWrapper` as the game's parent. `pnpm check:build-output` admits
  the SDK's own name in the game's bundle as a whole string literal (the SDK
  names itself in its `hello`) and nothing else of the kit. Every other rule of
  **Build** below stands.
- **What the SDK takes over** (slice 7). The SDK parses every message's envelope
  and checks its origin and source; the game still parses each Snapshot's copy
  itself, as below, and ignores one that fails. The SDK's fallback in tiers
  (RFC-013 decision 89: the full `hello`, then without `controls`, then plain,
  each after 2 s) replaces the game's own `LAYOUT_TIMEOUT_MS` fallback: until a
  `layout` or a `settings` comes, the page keeps the stylesheet's defaults (a
  band of 0, turbo off), and a late one is still taken. A pick's `id` is the
  SDK's, and a refusal reaches the game as the pick's `ControllerError` (its
  reason shown in the alert, as a `reject`'s was); a refusal of a pick a
  Snapshot already answered is ignored. `revealed` goes through the SDK's
  `revealed(roundId)`.
- **A custom-HUD mode.** The game also draws its own stake control, bet button,
  and cash-out through the SDK, used when the Wrapper grants it the HUD
  ([W-104 to W-112](../wrapper/the-game-owned-hud.md)); the e2e suite drives it
  against the fake Play API's grant (T-96). Not granted, it plays as below, with
  the bar. As built (slice 7): it declares `controls` with `toasts: "wrapper"`;
  once `connect` settles granted (after the SDK's `controlsAck`, decision 96) it
  shows a group labelled "Your bet": a "Stake" selector over `money.stakes`
  (each option the amount's `formatted` text, its `value` sent back with
  `setStake`, the armed stake selected), a "Bet" button (`start` with the armed
  stake's `value`, held while none is armed), a "Cash out" button while a board
  round is `active`, and an "Autoplay" button while `autoplayPolicy.counts` is
  not `null` (it asks for the first count; the Wrapper's dialog lets the player
  change it). It shows no balance (decision 103). One HUD command is in flight
  at a time, and the HUD's buttons are held meanwhile; a refusal's reason shows
  in the alert. Picks go through the SDK as ungranted. The idle and cash-out
  lines drop "in the Wrapper". A refused grant never shows it; on a withdrawal
  the Wrapper reloads the frame and the game connects again, not granted, and
  plays with the bar.
- **Sound** (RFC-012 section E). It declares `sound` and honours it: a short
  tone on a pick and on the result, made with Web Audio's oscillator (no asset,
  no dependency), silent while `on` is false; and a sound button of its own,
  shown while its copy is `active`, that sends the request and follows the
  answer (W-38). With no `sound` within its 2 s timeout it falls back as it does
  for `inset` and `turbo`, and keeps its own control, on by default.

## The controller types (decided with the reference game, issue #10)

- **Where they live.** `shell` exports the protocol's types at a **type-only
  subpath**, `@intraverse/se-client-shell/controller`: `HelloMessage`,
  `ActionMessage`, `RevealedMessage` (ADR-019), `SnapshotMessage`,
  `RejectMessage`, the unions `GameMessage` and `WrapperMessage`,
  `GameSnapshot`, `GameStep`, `Pick`, `Presentation`, `RoundStatus`, and
  `RejectReason`. The source is `packages/shell/src/controller.ts`: type
  re-exports of `controller-protocol.ts` only. No value is exported there
  (`CONTROLLER_SCHEMA`, `ROUND_STATUSES`, and the bridge stay on the main
  entry), and none of the types reaches a key, a token, a signature, or another
  shell internal.
- **The `playback` copy's types** (RFC-003, decided by the human, 2026-10-28).
  The subpath also exports `GamePlaybackSnapshot`, the `playback` copy of W-38,
  with its draw and event types (`GameBookDraw`, `GameBookEvent`,
  `GameEventData`, `GameJsonValue`; `SnapshotMessage.snapshot` is
  `GameSnapshot | GamePlaybackSnapshot`), type-only like the others: no value,
  and nothing that reaches a key, a token, a signature, or another shell
  internal. `GameSnapshot` stays the `steps` copy.
- **Split later.** When a second consumer of the types appears (a game outside
  this repository, or a game SDK), they move to a package of their own, so a
  game developer does not depend on `shell` at all. The game SDK is that
  consumer: the types move to `@intraverse/se-client-game-sdk-ts` (RFC-013
  decision 24, ADR-024), and the subpath goes.
- **Type-only: what is checked, and what is review.** The checks prove the
  subpath carries no runtime code and that the game takes it as types only;
  which types it re-exports, and what they describe, is a matter for review (the
  checks read `controller.d.ts`, not the declaration chunks it imports).
  - `exports["./controller"]` has a `types` condition and nothing else, so a
    runtime import of the subpath does not resolve.
  - `pnpm check:build-output` (`tools/build-output-type-only.ts`) fails when
    `shell` does not declare the subpath type-only, when `controller.d.ts` holds
    anything but type re-exports and relative imports of declaration chunks, or
    when the JavaScript file the bundler writes beside it is not an empty module
    or has a source map.
  - The release dry run (`tools/release-consumer.ts`) treats an `exports` entry
    with a `types` condition and nothing else as type-only: in the packed
    `shell` it requires `dist/controller.d.ts` to be present and a runtime
    import of the subpath to fail with `ERR_PACKAGE_PATH_NOT_EXPORTED`, instead
    of importing it.
  - The import-direction lint lets `reference-game` (its sources and its tests)
    import that subpath only, with `import type` or `export type`: a value
    import, `export *`, a side-effect import, a dynamic import, the main entry,
    any other subpath, and shell's internals fail
    (`tools/import-direction.test.ts`). An inline `import { type X }` fails
    `no-import-type-side-effects`; an all-inline `export { type X } from`, which
    oxlint cannot catch without type information, fails
    `tools/type-re-exports.ts`, which runs over the whole repository in
    `pnpm test`.
- **Known residue.** The declaration chunk the bundler shares between the two
  entries keeps an unused `import` of the `snapshot` package's types (from
  `toGameSnapshot` in the same source file). It is a type-level reference only.
  Moving the protocol's types into a module with no import removes it; that is
  left to the change that splits the types out.
  <!-- TODO(controller types): move the protocol types into an import-free module, or split the `controller` package. -->

## The game

- **Build.** Plain TypeScript and Vite, like the Wrapper (`vite build` into
  `dist/`: `index.html`, one script, one stylesheet), and stylelint for its CSS
  (ADR-001, amended 2026-10-17). It depends on **no package at run time**, kit
  or third-party: `shell` and `vite` are development dependencies, `shell` for
  its types only.
  - A Vite plugin (`package-import-guard.ts`) fails the **build** on every bare
    specifier in the production module graph: a kit package, a third-party
    package, a Node built-in, or a development tool such as `vite` or `vitest`.
    Only Vite's own helper ids, exactly those its build emits
    (`vite/modulepreload-polyfill` with Vite 8, found from real builds; any
    other `vite/...` id, such as `vite/module-runner`, is a package import), and
    virtual ids (`\0...`) may resolve. The rule is scoped to the build, so the
    component tests may import `vitest`; a kit package (a bare `@intraverse/`
    specifier) and a file under `packages/` are refused in the dev server and
    the tests too. A file under `packages/` that the build would copy as an
    asset file (a `new URL(..., import.meta.url)`, a CSS `url()`, an HTML `src`
    or `href`) never reaches the guard's `load`, so the guard also fails the
    build when an emitted asset's original file, resolved through symlinks, lies
    under `packages/`. A worker's module graph is built with `worker.plugins`
    only (none by default), so `vite.config.ts` lists the guard there too, and a
    worker is held to the same rules. The guard finds `packages/` as a
    file-system path (`fileURLToPath`), so a checkout path with a space or a
    non-ASCII character matches. The build inlines no asset as a `data:` URL
    (`build.assetsInlineLimit: 0` in `vite.config.ts`): the page's policy
    refuses `data:` URLs anyway, and an inlined asset reaches no plugin hook, so
    with every asset emitted as a file the check sees each one, a small file
    included. A CSS `@import` of a file under `packages/` is not a guard path. A
    type import is erased before anything resolves, so it passes.
  - The lint says the same at the source: the game's non-test sources
    (`apps/reference-game/src/**`, except the test files and fixtures) may
    import only relative modules and the controller types; any other bare
    specifier fails.
  - `pnpm check:build-output` also fails when a file of
    `apps/reference-game/dist` names a kit package, or when its JavaScript still
    imports a package (a specifier that is not a relative or root-relative
    path). The guard is the proof: Vite inlines what it bundles, so a scan of
    the output cannot see inlined code.
- **Content Security Policy.** The page carries a `<meta>` policy:
  `default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'`.
  The build has no inline script or style for it to refuse (the build test
  checks both). `frame-ancestors` cannot be set in a `<meta>`; the server that
  hosts a game sets it. On staging (the staging game project (the `pages-stage`
  secret `PAGES_GAME_PROJECT`)), the Pages deploy serves the page at the
  origin's root, where the Wrapper frames it, with the same policy as a header
  plus `frame-ancestors` the Wrapper's origin and the operator origins (every
  ancestor) ([The game's site](../client-kit.md#the-games-site)).
- **The parent's origin** (the reference game's choice, not a protocol rule).
  The Wrapper's mount appends its own origin as `parentOrigin` to the game's URL
  ([W-37](../wrapper/the-game-iframe-and-the-controller-boundary.md), decided in
  human review, 2026-10-17). The SDK accepts a message only when `event.source`
  is `window.parent` and `event.origin` is the parent's origin, and posts only
  with `targetOrigin` set to it. The game learns the origin from its own URL,
  the `parentOrigin` query parameter, which it requires (as the SDK does,
  RFC-013), and checks it against `location.ancestorOrigins[0]` where the
  browser has it: the two MUST agree. A browser that masks the report (for
  example under the Wrapper's `no-referrer` policy) gives exactly `"null"`,
  which counts as no report (decided in human review, 2026-10-17). A report that
  is anything else and not a serialized origin, a parameter that is missing or
  not one (`https://host[:port]`, or `http:` on a loopback host), a repeated
  parameter, or a disagreement leaves the game talking to nobody: it shows that
  it cannot start, sends nothing, and listens to nothing. A page that is not
  framed shows that the game runs inside the Wrapper, and sends nothing. A
  framer that names another origin gains nothing: what the game posts to that
  origin is dropped by the browser, and the framer's own messages carry its real
  origin.
- **Messages.** On load the game connects through the SDK (`protocol.ts`'s
  `CONNECT_OPTIONS`): `presentations: ["steps", "playback"]` (the book-slot
  page, #146, below), all seven statuses, and the capabilities below. The SDK
  parses every message's envelope against `se.controller/1`; the game parses
  each Snapshot's copy itself (`protocol.ts`'s `parseSnapshot`,
  `game-snapshot.ts`, `book-snapshot.ts`): a plain object read through its own
  data properties only, with exactly the W-38 allow-listed fields, each well
  formed. Anything else is ignored.
- **The `inset` capability** (RFC-005, W-38; decided by the human, 2026-11-13:
  the reference game shows how). Its `hello` declares
  `capabilities: ["inset", "turbo", "overlap", "reveal", "controls"]`
  (`CONNECT_OPTIONS`). On each `layout` it keeps its whole interface above
  `insetBottom`: the page sets one custom property through the CSSOM,
  `--rg-inset` (and `data-inset` on its root, for tests), which the stylesheet
  reads as the body's bottom padding, so its content ends above the band and
  only its background (the scenery) runs under the Wrapper's bar; no style
  attribute or element is built, so the Content Security Policy holds. When the
  Wrapper answers nothing within 2 s (an older Wrapper ignores a `hello` with
  something it does not know), the SDK's fallback in tiers sends the `hello`
  without `controls`, then a plain one (RFC-013 decision 89); the page keeps a
  band of 0 and turbo off until a `layout` or a `settings` comes, and a message
  that arrives later is still taken (`inset.test.ts`, on the fake Wrapper's
  manual clock). A copy with a lower `version` than the last one of its round is
  ignored (W-29, ADR-018 decision 2; `round-versions.ts`, `overlap.test.ts`); a
  copy with no round (`idle`) is ruled against the latest version of any copy.
  The rule remembers the latest 16 rounds taken (`ROUNDS_KEPT`), and so does the
  list of rounds played to their end: a read shows only the newest round, so an
  older one's copy does not come again. A copy of a round it no longer remembers
  is taken as a new round's (decided 2026-12-14): the Wrapper's per-round order
  rule keeps an older round's copy from coming again.
- **The `overlap` capability** (RFC-011, ADR-018 decision 2, W-100). From the
  `hello` that declared it, for the life of the page, whether or not a `rounds`
  came and also after its fallback's plain `hello`, the game keeps the
  capability's promises: it compares `version` only between copies of one round,
  never across rounds, so a later round's copy at a lower `version` than an
  earlier round's is shown, and an earlier round's copy after another round's is
  ruled against that round's own last version; and it keys its playback by
  `roundId`, so a round shown in `won`, `lost`, or `canceled` is played to its
  end and never played again: a later copy of it (a late read that shows it
  over) is ignored. Each book round's copy shows as it arrives, at once, so the
  rounds the Wrapper hands over one after another play back to back.
- **The `turbo` capability** (RFC-010, W-38). On each `settings` the page sets
  the length of its transitions through the CSSOM, `--rg-motion` (`turbo.ts`'s
  `MOTION_MS`, `{ off: 150, on: 0 }`, through `motionMs`), and sets `data-turbo`
  on its root. Under `prefers-reduced-motion` there is no transition either way.
  Turbo changes no round and no pick.
- **The `reveal` capability** (W-38, W-101, ADR-019). After it shows a result
  (`won`, `lost`, or `canceled`) of a round, the game plays its reveal, its
  motion (`motionMs`: 150 ms, 0 with turbo on), on the injected timers, and then
  sends `{ schema: "se.controller/1", type: "revealed", roundId }` to the
  parent's origin (`protocol.ts`'s `revealedMessage`), once per round; with no
  timers it sends it at once. It sends none for a round that is not over, a
  Snapshot with no `roundId`, a later Snapshot of a round it already revealed,
  or once it is closed. Results of rounds in flight together (`overlap`) each
  get their own reveal and their own `revealed`, with that round's id; one never
  cancels another's (it remembers the latest 32 rounds it revealed). It always
  names the round: `revealed` with no `roundId`, which releases every held
  result, is for a game that reveals everything at once. It sends it for the
  result that answered its `hello` too, which the Wrapper ignores (no reveal
  began for it). The Wrapper holds the result in its bar meanwhile, up to 10 s
  per round; the game decides nothing by it.
- **Coin Flip, and rows of tiles.** A round is Coin Flip when its config has
  exactly one step, index 0, with two options: option 0 is heads, option 1 is
  tails. What the player called is the step's `selectedIndex`; the coin landed
  on the side that is not the `losingIndex` (on a win with no `losingIndex`, on
  the called side). Coin Flip keeps its own page, the two calls. Any other
  `steps` config with at least one step is played as a **board** (`board.ts`): a
  labelled group per step (`Row <n>`, from the step's position, with its display
  multiplier) holding a button per option (`Tile <n>`, from 1; the tile that
  ended a revealed row says `(crash)` in its text). A picked tile is
  `aria-pressed`. A tile takes a pick only in the row the Snapshot's `step`
  names, while the round is `active` and that row has no `selectedIndex`; every
  other tile is held (`aria-disabled`). A config with no step shows "nothing to
  play" and takes no pick. The page's parser bounds what a Snapshot makes it
  build: a step has at most `MAX_STEP_OPTIONS` (32) options and a config at most
  `MAX_STEPS` (100) steps (the vendored rounds have 2 to 4 options and a handful
  of rows); a copy beyond either is refused whole, like any other bad copy, so a
  forwarded Snapshot cannot make the board allocate without limit. The cash-out
  is the Wrapper's control (W-24), not the game's: the game sends no message for
  it, and the page says the Wrapper offers it. For a finished board round, show
  the known `currentMultiplier` in place of result words (including ×0; changed
  by the human, 2026-12-09, replacing the #279 result words). Keep the reason,
  such as a crash or expiry, separate. The game receives no stake or money and
  must not infer the credited amount. The same build plays both games at one
  origin.
- **The book-slot page (issue #146, decided by the human, 2026-10-28).** The
  same build plays a book round (`playback`, W-50 to W-56), so the staging game
  origin serves `book-slot-v1` from the one page at its root, beside
  `coin-flip-v1` and `cash-or-crash-v1`, with no deploy change. The game's
  `hello` declares `presentations: ["steps", "playback"]` and all seven
  statuses, and it renders by the copy's `presentation`. On a `playback` copy it
  plays the base mode: the mode it shows is `config.model`, and it offers the
  player no choice and sends no `action` (a book round takes no pick). A book
  round shows four statuses (W-54): `idle` (place a bet in the Wrapper),
  `starting` (the round is being prepared), and `won` and `lost` (the draw); a
  `playback` copy in any other status is ignored like a malformed copy. The draw
  is shown at once, with no timed animation, so the Wrapper's result and the
  game's agree when they show: the drawn row (`Book <index>`), its display
  multiplier (`×<payoutMultiplier>` with two fraction digits, `×1.94`, as Coin
  Flip shows its own; never an amount), and the events as an ordered list, one
  item per event, `<index>. <type>`, and its `data`, when present, as compact
  JSON text set with `textContent` only (never parsed as markup). That text is
  cut to `EVENT_DATA_TEXT_LIMIT` code points, a named constant of 200, with `…`
  added when it is cut; the cut counts code points, never UTF-16 code units, so
  a surrogate pair is never split. The page knows nothing of the package's event
  types: a real slot renderer is the game developer's. The copy's parser takes
  the `playback` allow-list exactly (W-38). Two contract rules hold for every
  event (the backend, 2026-10-28): its `type` is always present, and its `data`
  is absent or an object. A copy with an event that breaks either, a
  `config.draw` outside `won` and `lost`, or an extra field is ignored like any
  malformed copy. A `won` or `lost` copy without `config.draw` is not malformed
  (the schema makes the draw optional): the page shows the status with no draw
  and no events, and is not ignored. The finished book shows the draw's display
  multiplier instead of result words (changed by the human, 2026-12-09). Without
  a draw it gives a neutral end heading rather than inventing a multiplier. The
  game receives no money or free-bet marker; only the Wrapper displays the
  credited amount. A `data` object may hold numbers for display; the page shows
  them as text and never treats one as money. The page names no event type and
  no `data` shape of any package: generic text, shown at once with no animation.
  The page's parser holds a `data` to the bounds of the Wrapper's copy too (at
  most 32 levels and 10 000 values over the Snapshot; decided by the human,
  2026-10-28), so a cycle or a deep value never reaches it. When a book copy
  hides the board while a tile holds focus, the heading takes it, under the rule
  of `document.hasFocus()` (book views only).
- **Statuses.** Every status the bridge forwards is shown: `idle` (place a bet
  in the Wrapper), `starting`, `active` (the two calls), `resolving`, `won`,
  `lost`, and `canceled` (with `closeReason: expired` said, and the reveal when
  there is one). The calls are shown only while the round is `active`, on its
  current step, and not called yet.
- **In the single screen** (RFC-004, decided 2026-10-30). The game is visible
  from `idle` on, in a stage whose ratio is the operator's box less the
  Wrapper's bar (at least 320 CSS pixels wide and 270 tall), and its frame is
  inert outside a playable round
  ([W-58](../wrapper/the-single-screen.md#when-the-frame-takes-input)). The game
  already meets W-58's rule for games: it plays its reveal and a book round's
  draw with no input and needs none outside an `active` round. An `active` copy
  reaches it only once the shell's verdict is `ready` (W-38's hold), so it shows
  `starting` while the round is checked.
- **A pick.** A click sends one `action` through the SDK's `pick` (`verb: pick`,
  `args: { step, option }`, where `step` is the row's `index`, and an `id` the
  SDK assigns) and holds both calls (or every tile) (`aria-disabled`, styled as
  held: a grey fill, muted text, and a dashed border, within WCAG AA on both
  themes; the chosen call stays pressed) until it is answered. The next Snapshot
  with a higher `version` answers it (the Wrapper sends nothing on acceptance).
  A `reject` of the pending pick reaches the game as the pick's refusal; the
  reason is shown in the alert, and the player may call again: `not_legal` (that
  call is not allowed now), `not_active` (the round is not taking a call),
  `busy` (the last call is still on its way), and `invalid` (the game sent a
  call the Wrapper could not read). A newer Snapshot clears it.
- **Accessibility**, by the Wrapper's rules where they apply (W-45 to W-48): one
  polite, atomic live region holding the heading and its detail, one
  `role="alert"` for a reject, text labels on every control, the calls labelled
  as a group, focus moved to the heading whenever the calls hide while one of
  them holds focus, and when the player's own pick is answered by a Snapshot
  that hides them (decided in human review, 2026-10-17), so focus never drops to
  the page while the game's document has focus; otherwise an update never moves
  focus. In both cases the game moves focus only while its own document has
  focus (`document.hasFocus()`), and otherwise never calls `focus()`: the
  Wrapper owns focus at a round's end, when it moves focus to its result heading
  (W-46), so the game yields and focus ends there whichever of the two updates
  comes first (decided in human review, 2026-10-18). When the game's document
  does not have focus (the Wrapper took it, or the browser window is in the
  background), a call that hides lets focus drop to the frame's body; at a
  round's end the Wrapper's W-46 move puts it on the result heading. Rem sizes,
  44 by 44 CSS pixel targets, visible focus, no motion under
  `prefers-reduced-motion`, and the Snapshot's `context.theme.appearance` and
  `context.device` as `data-theme` and `data-device` on the root. The text is
  English only; `context.language` is not used. On a board, focus moves to the
  heading when a **Snapshot** answers the player's own pick while a tile held
  focus (the row locks), and when no row takes a pick while a tile held focus,
  under the same rule (`document.hasFocus()`). A **`reject`** also answers the
  pick, but it leaves the row open for another pick, so a tile that holds focus
  keeps it, as Coin Flip's calls do. A reject for a pick that a Snapshot already
  answered is ignored (the game answers a pick once), so it moves nothing.
- **Observability.** The game logs nothing, stores nothing, and sends nothing to
  its parent but what the SDK sends for it: its `hello`s, `controlsAck`,
  `action`, `revealed`, and, while granted, `stake`, `start`, `cashout`, and
  `autoplay`. It never turns on the SDK's `debug` logging.
- **Tests.** Unit and component tests (Vitest, jsdom), with the SDK's fake
  Wrapper (`/testing`) as the game's parent, cover the parent-origin rule, the
  copy's schema refusal (accessor properties, accessor and sparse array items
  included), the custom-HUD mode (`hud.test.ts`: the grant acknowledged, the
  ladder, a stake, a bet and its refusal, the cash-out, autoplay, a granted
  pick, a refused grant), the rendering per status and per reject reason (Coin
  Flip, and Cash or Crash `[3,3,4]` on hand-written copies of the vendored
  `valid/cashorcrash-*` Snapshots: row 2 active, resolving, lost, won by
  cash-out, and won by the time limit), the board's rows, tiles, marks, and
  focus, terminal multipliers (including zero) with the reason line, and the
  stylesheet's rules and contrast, the motion per turbo value (`turbo.test.ts`),
  the `revealed` after a result's reveal (`reveal.test.ts`), and the SDK's
  fallback in tiers as the game lives it (`inset.test.ts`); a build test runs
  the real Vite build with the guard, checks its CSP and that the bundle names
  no kit package but the SDK's own name, and proves the guard fails a runtime
  import of another kit package, of the SDK's `/testing`, or of a third-party
  package in a build (a `vite/` subpath that is not a helper included), fails a
  kit package's file copied as an asset by `new URL(..., import.meta.url)`, a
  CSS `url()`, or an HTML `<img src>` (and one under 4 KiB, which the game does
  not inline, and one behind a symlink), fails a worker that imports a kit
  package's file or a third-party package, all with the game's own
  configuration, and lets the dev server resolve a third-party one and the SDK's
  two entries. The e2e suite serves the build at `https://game.e2e-games.test`
  and runs a smoke test of the game page in a stand-in host page, the SDK's
  fallback in tiers included
  ([The e2e harness](./testing-and-ci.md#the-e2e-harness)); a whole round
  through the Wrapper is T-10 and T-11 on the fake round (Coin Flip), and T-10
  to T-12 in the preview run (T-12 on Cash or Crash). For #146: the book page's
  parsing and rendering per status on hand-written copies of the vendored
  `valid/book-playback-*` Snapshots (the playback copy of `won` with its two
  events, and of `idle`, `starting`, and `lost` built the same way), an event
  `data` shown as text and never as markup, an event without a `type` or with a
  `data` that is not an object refused, a `won` or `lost` copy without
  `config.draw` shown without an invented multiplier, the drawn multiplier on
  `won` and `lost`, a `data` text cut at `EVENT_DATA_TEXT_LIMIT` code points
  (the test reads the constant) with a surrogate pair at the cut kept whole, no
  `action` sent on a book round, and the `hello` with both presentations; a
  whole book round through the Wrapper is T-24.
