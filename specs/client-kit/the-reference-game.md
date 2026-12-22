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

## The controller types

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
- **The `playback` copy's types** (RFC-003). The subpath also exports
  `GamePlaybackSnapshot`, the `playback` copy of W-38, with its draw and event
  types (`GameBookDraw`, `GameBookEvent`, `GameEventData`, `GameJsonValue`;
  `SnapshotMessage.snapshot` is `GameSnapshot | GamePlaybackSnapshot`),
  type-only like the others: no value, and nothing that reaches a key, a token,
  a signature, or another shell internal. `GameSnapshot` stays the `steps` copy.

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
- **Declarations.** In the current build, only the main entry's declarations
  import the `snapshot` package's types; the `./controller` subpath's
  declarations, and the chunk they share with the main entry, import no other
  package. No check holds this: `tools/build-output-type-only.ts` reads
  `controller.d.ts` itself, not the chunks it imports.

## The game

- **Build.** Plain TypeScript and Vite, like the Wrapper (`vite build` into
  `dist/`: `index.html`, one script, one stylesheet), and stylelint for its CSS
  (ADR-001). It depends on **no package at run time**, kit or third-party:
  `shell` and `vite` are development dependencies, `shell` for its types only.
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
  ([W-37](../wrapper/the-game-iframe-and-the-controller-boundary.md)). The game
  accepts a message only when `event.source` is `window.parent` and
  `event.origin` is the parent's origin, and posts only with `targetOrigin` set
  to it. It learns the origin from its own URL, the `parentOrigin` query
  parameter, and from `location.ancestorOrigins[0]` where the browser has it:
  the report is used when the parameter is absent, and the two MUST agree when
  both are present. A browser that masks the report (for example under the
  Wrapper's `no-referrer` policy) gives exactly `"null"`, which counts as no
  report. A report that is anything else and not a serialized origin, a
  parameter that is not one (`https://host[:port]`, or `http:` on a loopback
  host), a repeated parameter, or a disagreement leaves the game talking to
  nobody: it shows that it cannot start, sends nothing, and listens to nothing.
  A page that is not framed shows that the game runs inside the Wrapper, and
  sends nothing. A framer that names another origin gains nothing: what the game
  posts to that origin is dropped by the browser, and the framer's own messages
  carry its real origin.
- **Messages.** On load the game sends one `hello`:
  `presentations: ["steps", "playback"]` (the book-slot page, below) and all
  seven statuses. It parses every message against `se.controller/1`
  (`protocol.ts`, `game-snapshot.ts`): a plain object with exactly its fields,
  read through its own data properties only; a `snapshot` whose copy has exactly
  the W-38 allow-listed fields, each well formed; a `reject` with an `id` of 1
  to 64 characters from `[A-Za-z0-9_-]` and a `reason` from the closed list; and
  a `layout` (RFC-005) with an `insetBottom` that is a whole number of at least
  0; a `settings` (RFC-010) with exactly a boolean `turbo`; a `rounds` (RFC-011)
  with exactly a `depth` that is a whole number of at least 1; and `sound` with
  exactly a boolean `on` (ADR-020). Anything else is ignored.
- **The `inset` capability** (RFC-005, W-38; the reference game shows how). Its
  `hello` declares
  `capabilities: ["inset", "turbo", "overlap", "reveal", "sound"]` (`inset.ts`,
  `protocol.ts`'s `helloMessage()`). On each `layout` it keeps its whole
  interface above `insetBottom`: the page sets one custom property through the
  CSSOM, `--rg-inset` (and `data-inset` on its root, for tests), which the
  stylesheet reads as the body's bottom padding, so its content ends above the
  band and only its background (the scenery) runs under the Wrapper's bar; no
  style attribute or element is built, so the Content Security Policy holds.
  When a `layout`, `settings`, `rounds`, or `sound` has not arrived within
  `LAYOUT_TIMEOUT_MS` (2 s; an older Wrapper ignores a `hello` with a capability
  it does not know), it sends a plain `hello` once (`helloMessage(false)`) and
  plays as a game without the capabilities: a band of 0 where no `layout` came,
  turbo off where no `settings` came, depth 1 where no `rounds` came, and muted
  where no `sound` came; a message that arrives later is still taken. It never
  falls back on a missing `snapshot`. All four acknowledgements stop the
  fallback's timer, and a closed game stops it too. The timers are injected
  (`main.ts` gives the window's), so the tests fire them (`inset.test.ts`). A
  copy with a lower `version` than the last one of its round is ignored (W-29,
  ADR-018 decision 2; `round-versions.ts`, `overlap.test.ts`); a copy with no
  round (`idle`) is ruled against the latest version of any copy. The rule
  remembers the latest 16 rounds taken (`ROUNDS_KEPT`), and so does the list of
  rounds played to their end: a read shows only the newest round, so an older
  one's copy does not come again. A copy of a round it no longer remembers is
  taken as a new round's: the Wrapper's per-round order rule keeps an older
  round's copy from coming again.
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
- **The `sound` capability** (W-38, ADR-020). The game starts muted and takes
  each `{ schema: "se.controller/1", type: "sound", on }` as whether sound is
  audible now (the player's choice, with the page visible), gating its own Web
  Audio cues (`sound.ts`); it sets `data-sound` (`"true"` or `"false"`) on its
  root, `"false"` from the start, for tests. Muting silences current playback;
  cues skipped while muted do not replay when sound returns. The context is made
  and resumed when sound becomes audible, so the first cue finds it running; a
  cue that finds it not running plays once resume resolves, only if still
  audible and still the latest cue asked for. Playback is best effort under
  browser audio policies and never gates a pick, a result, or `revealed`. A
  result cues once per round, as its reveal begins (`reveal.ts`'s rule), so a
  later copy of an ended round never cues again.

  **Its own Sound button** (`render.ts`, `mount.ts`; ADR-020, RFC-012): a switch
  (`role="switch"`, `aria-checked`) named "Sound", shown only while the copy's
  status is `active` (Coin Flip and boards; a book round never shows it), when
  the frame takes input (W-58). Its `aria-checked` and `data-sound` follow the
  sound the game plays with. While the Wrapper answers `sound`, a press sends
  `{ schema: "se.controller/1", type: "sound", on }` with the opposite of the
  current value to the parent's origin and changes nothing: the button follows
  only the `sound` the game then receives. If no `sound` arrives in time, the
  fallback keeps the game's own default, muted, and the button is the game's own
  control: a press flips its sound directly and sends nothing. A late `sound` is
  still taken, and the Wrapper's control comes back.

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
  the known `currentMultiplier` in place of result words (including ×0). Keep
  the reason, such as a crash or expiry, separate. The game receives no stake or
  money and must not infer the credited amount. The same build plays both games
  at one origin.
- **The book-slot page.** The same build plays a book round (`playback`, W-50 to
  W-56), so the staging game origin serves `book-slot-v1` from the one page at
  its root, beside `coin-flip-v1` and `cash-or-crash-v1`, with no deploy change.
  The game's `hello` declares `presentations: ["steps", "playback"]` and all
  seven statuses, and it renders by the copy's `presentation`. On a `playback`
  copy it plays the base mode: the mode it shows is `config.model`, and it
  offers the player no choice and sends no `action` (a book round takes no
  pick). A book round shows four statuses (W-54): `idle` (place a bet in the
  Wrapper), `starting` (the round is being prepared), and `won` and `lost` (the
  draw); a `playback` copy in any other status is ignored like a malformed copy.
  The draw is shown at once, with no timed animation, so the Wrapper's result
  and the game's agree when they show: the drawn row (`Book <index>`), its
  display multiplier (`×<payoutMultiplier>` with two fraction digits, `×1.94`,
  as Coin Flip shows its own; never an amount), and the events as an ordered
  list, one item per event, `<index>. <type>`, and its `data`, when present, as
  compact JSON text set with `textContent` only (never parsed as markup). That
  text is cut to `EVENT_DATA_TEXT_LIMIT` code points, a named constant of 200,
  with `…` added when it is cut; the cut counts code points, never UTF-16 code
  units, so a surrogate pair is never split. The page knows nothing of the
  package's event types: a real slot renderer is the game developer's. The
  copy's parser takes the `playback` allow-list exactly (W-38). Two contract
  rules hold for every event: its `type` is always present, and its `data` is
  absent or an object. A copy with an event that breaks either, a `config.draw`
  outside `won` and `lost`, or an extra field is ignored like any malformed
  copy. A `won` or `lost` copy without `config.draw` is not malformed (the
  schema makes the draw optional): the page shows the status with no draw and no
  events, and is not ignored. The finished book shows the draw's display
  multiplier instead of result words. Without a draw it gives a neutral end
  heading rather than inventing a multiplier. The game receives no money or
  free-bet marker; only the Wrapper displays the credited amount. A `data`
  object may hold numbers for display; the page shows them as text and never
  treats one as money. The page names no event type and no `data` shape of any
  package: generic text, shown at once with no animation. The page's parser
  holds a `data` to the bounds of the Wrapper's copy too (at most 32 levels and
  10 000 values over the Snapshot), so a cycle or a deep value never reaches it.
  When a book copy hides the board while a tile holds focus, the heading takes
  it, under the rule of `document.hasFocus()` (book views only).
- **Statuses.** Every status the bridge forwards is shown: `idle` (place a bet
  in the Wrapper), `starting`, `active` (the two calls), `resolving`, `won`,
  `lost`, and `canceled` (with `closeReason: expired` said, and the reveal when
  there is one). The calls are shown only while the round is `active`, on its
  current step, and not called yet.
- **In the single screen** (RFC-004). The game is visible from `idle` on, in a
  stage whose ratio is the operator's box less the Wrapper's bar (at least 320
  CSS pixels wide and 270 tall), and its frame is inert outside a playable round
  ([W-58](../wrapper/the-single-screen.md#when-the-frame-takes-input)). The game
  already meets W-58's rule for games: it plays its reveal and a book round's
  draw with no input and needs none outside an `active` round. An `active` copy
  reaches it only once the shell's verdict is `ready` (W-38's hold), so it shows
  `starting` while the round is checked.
- **A pick.** A click sends one `action` (`verb: pick`,
  `args: { step, option }`, where `step` is the row's `index`, `id` `pick-<n>`
  from a counter shared by both pages) and holds both calls (or every tile)
  (`aria-disabled`, styled as held: a grey fill, muted text, and a dashed
  border, within WCAG AA on both themes; the chosen call stays pressed) until it
  is answered. The next Snapshot with a higher `version` answers it (the Wrapper
  sends nothing on acceptance). A `reject` answers it only when its `id` is the
  pending pick's; the reason is shown in the alert, and the player may call
  again: `not_legal` (that call is not allowed now), `not_active` (the round is
  not taking a call), `busy` (the last call is still on its way), and `invalid`
  (the game sent a call the Wrapper could not read). A newer Snapshot clears it.
- **Accessibility**, by the Wrapper's rules where they apply (W-45 to W-48): one
  polite, atomic live region holding the heading and its detail, one
  `role="alert"` for a reject, text labels on every control, the calls labelled
  as a group, focus moved to the heading whenever the calls hide while one of
  them holds focus, and when the player's own pick is answered by a Snapshot
  that hides them, so focus never drops to the page while the game's document
  has focus; otherwise an update never moves focus. In both cases the game moves
  focus only while its own document has focus (`document.hasFocus()`), and
  otherwise never calls `focus()`: the Wrapper owns focus at a round's end, when
  it moves focus to its result heading (W-46), so the game yields and focus ends
  there whichever of the two updates comes first. When the game's document does
  not have focus (the Wrapper took it, or the browser window is in the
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
- **Observability.** The game logs nothing, stores nothing, and sends nothing
  but its `hello` and `action` messages to its parent.
- **Tests.** Unit and component tests (Vitest, jsdom) cover the origin and
  source checks, the schema refusal (accessor properties and sparse array items
  included), the rendering per status and per reject reason (Coin Flip, and Cash
  or Crash `[3,3,4]` on hand-written copies of the vendored
  `valid/cashorcrash-*` Snapshots), the board's rows, tiles, marks, focus, and
  terminal multipliers (zero included) with the reason line, the stylesheet's
  rules and contrast, the `settings` parser and the motion per turbo value, the
  `revealed` after a result's reveal, and the capabilities' fallback; for the
  book page, parsing and rendering per status on hand-written copies of the
  vendored `valid/book-playback-*` Snapshots, an event `data` shown as text and
  never as markup, an event without a `type` or with a non-object `data`
  refused, a `won` or `lost` copy without `config.draw` shown with no invented
  multiplier, a `data` text cut at `EVENT_DATA_TEXT_LIMIT` code points with a
  surrogate pair at the cut kept whole, no `action` sent on a book round, and
  the `hello` with both presentations. A build test runs the real Vite build
  with the guard, checks its CSP, and proves the guard fails a runtime import of
  a kit or third-party package, a kit file copied as an asset (by
  `new URL(..., import.meta.url)`, a CSS `url()`, or an `<img src>`, under 4 KiB
  or behind a symlink included), and a worker that imports one, and lets the dev
  server resolve a third-party one. The e2e suite serves the build at
  `https://game.e2e-games.test` and smoke-tests it in a stand-in host page
  ([The e2e harness](./testing-and-ci.md#the-e2e-harness)); a whole round
  through the Wrapper is T-10 and T-11 on the fake round (Coin Flip), T-10 to
  T-12 in the preview run (T-12 on Cash or Crash), and T-24 for a book round.
