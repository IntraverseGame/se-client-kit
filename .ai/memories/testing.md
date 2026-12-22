---
description: How tests are organized and the gotchas of each layer. Read before writing or changing tests.
---

# Testing (agent context)

Rules: [specs/client-kit/testing-and-ci.md](../../specs/client-kit/testing-and-ci.md) and the
[Wrapper test plan](../../specs/wrapper.md#test-plan); procedure for adding
tests: [write-tests skill](../skills/write-tests/SKILL.md). The tests name
their own cases; this note holds only the conventions and traps.

## Rules of thumb

- Deterministic and hermetic; no secrets; tests never import another package's
  internals. The one exception to hermetic is the preview-stack e2e (T-10 to
  T-12), run from the backend-owned job and never part of `pnpm check`.
- Assert on typed error `code`s, not messages; on money as strings or `bigint`.
- Read an amount from a vector, never write it down. Never weaken a vector
  assertion to go green. A test never prints or snapshots a key or token.
- Property tests use a seeded generator, never `Math.random`
  (`packages/snapshot/src/test/arbitrary.ts`).
- A test must survive `pnpm check`'s load (load average 20 to 60), where Vitest
  gives a test 5 s and Playwright 30 s. Setup identical for every test is made
  once and shared read-only (the stub executables of
  `tools/fixtures/stub-bin.ts`; the seeded sessions of
  `packages/shell/src/transcript-property.test.ts`). `test.slow(true, reason)`
  or a longer timeout is the last lever, with its reason on the same line,
  never a way to hide setup that can be shared.
- Stub executables: macOS assesses every new executable on its first exec
  (hundreds of ms, seconds under load), so a fresh stub per test times out.
  `installStub` writes each distinct body once to a per-user store and
  hard-links it read-only into each test directory; data goes in files beside
  it or in the environment, never in a new body per test. Never `chmod` a
  stub of your own. The store is safe to delete.
- Workflow-step scripts run through `tools/fixtures/workflow-step.ts`, which
  runs them as Actions does (`bash --noprofile --norc -eo pipefail`); a test
  without `-e` once missed a failing step. `tools/workflow-text.ts` is a small
  block-style reader (no YAML parser in the repository).
- **Every vendored `valid/` Snapshot vector is valid to the kit**, book rounds
  included: no consumer filters one out. **Every vendored `invalid/` vector
  breaks only its own rule**: T-5 checks the first issue is at `failsAt` and
  every reported issue is at `failsAt` or below. A vector that also fails
  elsewhere is the backend's to replace, never a reason to loosen the check.
- Released vector files are never edited, and are never regenerated from this
  repository's code: they were produced by an independent implementation, and
  that independence is the point. Never rewrite a signed field of a vector and
  leave the signature stale; a case that needs another source or chain issues
  the round again with a key drawn at run time from a seeded source.
  Prefer adding a vector to adding a one-off assertion.
- Keys: tests draw keys from an injected random source or read the vector's
  test key from `contracts`' test-only entry at run time; never write a key
  into a file, not even a comment (AGENTS.md lists the only exceptions).

## Layers

- **Unit** (Vitest) beside the code of each package: no real network, disk,
  timers, or clock; inject a clock and a random source; one behavior per test.
  Tests are typechecked by `tsconfig.test.json` (Node and Vitest types);
  `tsconfig.json` covers shipped source only. oxlint forbids conditionals in
  test bodies: put branching in module-level helpers.
- **Vector replay:** wire and crypto formats replay vendored vectors read
  through the test-only entry of `contracts`. Only tests may import that entry
  (lint rule and build check). Each fixture module that reads it is the only
  importer in its package (`src/fixtures/vectors.ts` and friends). Kernel sets
  are replayed by the verify page's tests, with each set's vector count
  asserted so none is skipped; `tools/contracts-lock.test.ts` checks every set
  is locked. ShuffleDraw's rejection limit has its own unit tests, since no
  vector rejects.
- **Component** (Vitest with jsdom, `// @vitest-environment jsdom`): the
  Wrapper's tests mount the UI with `apps/wrapper/src/fixtures/app.ts` (manual
  clock, scripted Snapshot read port, recording clipboard, switchable online
  state) or, for the session wiring, over a scripted stand-in of the shell's
  `PlaySession` (`fixtures/fake-session.ts`, `fixtures/wired.ts`). The tests
  cannot import `snapshot` (lint): golden `valid/` vectors stand for validated
  input. A deep recording proxy checks the UI reads no field outside its input
  type and never `normalized`. jsdom has no layout, no `matchMedia`, and lacks
  `HTMLDialogElement.showModal`: use the fixtures that supply them. axe is not
  a component-test dependency; the axe scan of every state is e2e.
  The reference game's tests drive the controller and page with a fake parent
  and hand-written Snapshot copies: the game may import only types from the
  kit. `build.test.ts` and `package-import-guard.test.ts` run real Vite builds
  over scratch sources in a real-path scratch directory (macOS's `tmpdir()` is
  a symlink); keep the parser-mutant tests (`plain-data.test.ts`, the accessor
  and sparse-array cases of `protocol.test.ts`).
- **Shell tests** inject everything: a recording seeded random source (its
  first draw is the key, so leak scans know the key's bytes), seeded UUIDs, an
  in-memory lock manager shared between sessions to stand for tabs, a manual
  wall clock, and a scripted Play API transport (`fixtures/fake-play.ts`).
  `no-secret.test.ts` replaces storage, cookie, URL, network, and messaging
  globals with recording getters for a whole session. Player-seed rounds run on
  a scripted engine (`fixtures/seeded-engine.ts`) that signs its commitment
  under a runtime key drawn at run time (`fixtures/signed-start.ts`); never
  write a key down to sign a test round. Snapshots meant to reach the game need
  a higher `version` than the round's, or the bridge drops them and a hold
  test passes vacuously. Token times come from fixture timestamps. A guard of
  the round flows is pinned alone with stand-ins, so each guard is tested on
  its own.
- **Play client operations** run against a fake Play API server built from the
  vendored document (`fixtures/fake-play-server.ts`); its routes, answers, and
  per-operation error statuses are held equal to the document's by tests, and
  it refuses a call without the token where the document requires one. The e2e
  fake (`e2e/tests/harness/`) is separate (e2e may not import `play-client`)
  but follows the same design: tables held to the generated types, strict
  bodies, the token rule.
- **Wallet delegation:** no real wallet and no key. The accepted vector's
  action key is the signed-action test key the seeded random source already
  gives; a fake redeem of the vector's session and expiry makes the shell's
  typed data the vector's own. The vector's expiry is in the past, so unit
  tests start their injected clock before it and e2e installs `page.clock`
  before it. A **replay wallet** (stub EIP-1193 provider announced through
  EIP-6963) answers only the vector's exact `typedData`. The vector spells the
  action key in lowercase and the expiry as a number, the page sends EIP-55 and
  a decimal string: compare as `signing`'s own vector test does. Signing-page
  waits run on injected clocks. A signature that recovers to the zero address
  cannot be made for the page's build, so that case mocks `recoverKeyDelegation`
  with `signing`'s own refusal. Check 9 reads no clock (the expiry is compared
  with `acceptedAt`).
- **Verify page unit tests:** states run on an injected `fetch`, clock, and
  address bar; the view in jsdom. Evidence is built from vendored vectors
  through the page's own verify API reader; `tools/verify-api-fields.test.ts`
  and `tools/verify-api-patterns.test.ts` hold the readers to the vendored
  document. Signed-action lists take signatures from the vendored vectors and
  sign any other list with an ephemeral `createSigner` key made in the test.
  `render-not-established.test.ts` fails on a "not checked" kind of line inside
  a panel: a new such line belongs in its pattern. The default book body
  carries no `book.table` (check 8 not checked); a test that needs one sets
  it. `tools/config-parity.test.ts` runs shared configuration documents through
  the Wrapper's and the verify page's validators and requires the same verdict.
  The verify page may not use `navigator.locks`, `BroadcastChannel`, storage,
  or workers (`tools/shared-origin.test.ts`, a text scan including comments).
- **Tools tests** (`tools/*.test.ts`, `pnpm test:tools`) prove the repository's
  own checks and workflows:
  - `tools/import-direction.test.ts` runs the real oxlint over scratch files
    with cases in `tools/fixtures/`; add a case with every new package or rule,
    written from the spec, not from the config. `tools/css-lint.test.ts` does
    the same for stylelint.
  - Workflow tests (`release-workflow*.test.ts`, `pages-*.test.ts`,
    `release-*.test.ts`) hold the layout of `release.yml`, `pages.yml`,
    `pages-prod.yml`, and `pages-prod-check.yml` (triggers, job graph,
    permissions, environments, who gets the token, `shell: bash` with
    `set -euo pipefail`) and run their step scripts with stub `gh`, `git`, and
    `npm`. Stub `git` must answer `ls-remote` per pattern as real git does
    (an annotated tag's `^{}` line only when the `^{}` pattern is passed); a
    stub that listed it for the bare ref once hid an unpeeled tag.
  - `tools/actions-allow-list.test.ts` holds every `uses:` to the allow-list in
    `specs/client-kit/supply-chain.md`. Every `.github/**/*.yml` is a
    `test:tools` input.
  - `tools/pages-headers.test.ts` needs `bash` and `jq` locally and reads the
    built `apps/wrapper/dist/headers.json` (tools may not import an app's
    source). The Pages configuration builder is tested in the Wrapper app.
  - `tools/commit-msg-hook.test.ts` runs `.githooks/commit-msg`; the hook is
    local only, CI checks no commit message.
  - Dependency, index-file, test-only-entry, size-budget, contracts-lock,
    contracts-notices, and drift tests keep the allow-list, the rules, the
    limits, and the lock equal to their specs and ADR tables.
  - The Wrapper's tests that write files do so only under `tmpdir()` and clean
    up; loading the real `vite.config.ts` makes Vite write and delete a bundled
    config under `apps/wrapper/node_modules/.vite-temp/`.
- **Build and release checks:** `pnpm check:build-output` (only `.js` + map and
  `.d.ts` in library `dist/`, no test file, no vector reachable from the
  `contracts` runtime entry), `pnpm check:package-files`,
  `pnpm check:size-budget` (limits kept equal to the testing spec's list), and
  `pnpm release:dry-run` (about 15 s; packs the five libraries, imports them
  as a consumer, builds the Wrapper artifact twice; not part of `pnpm check`).
  Known gap: nothing tests that the dry-run and release-build CLIs still call
  `checkReleaseSize`; the required `build` job enforces size on `main`.
- **Static:** lint, format check, `tsc --noEmit`, the import-direction rules.

## Contracts and the cache

- CI recomputes the hash of every file in `contracts` against its lock file and
  regenerates the types to fail on a diff.
- Tests are wireit scripts; a passing run is cached by its declared `files`. A
  test that reads a file outside the package's `files` (a vector, a schema, an
  ADR) must list it or depend on the task that produces it. `e2e` has no
  `files`, so it always runs. `pnpm clean:cache` forgets every result.

## e2e (Playwright)

- Runs against an in-repo **fake Play API** that answers from the contract's
  vectors, so CI needs no private service. Preview-stack e2e runs elsewhere,
  against a pinned commit: the `preview` project exists only under the
  launcher's entry marker, is reachable only through `pnpm test:e2e:preview`,
  is refused by the generic routes, and is never part of `pnpm check`. Preview
  specs never import the fake APIs or the round checks, and no `harness/`
  module imports `preview-support/`. Playwright matches a string
  `testMatch`/`testIgnore` against the absolute path, so the project selects
  its specs by a regular expression anchored to the tests directory
  (`previewSpecPattern`). Runbook: `runbook/preview-e2e.md`.
- Harness: `e2e/tests/harness/` (spec: testing-and-ci.md, "The e2e harness").
  Import `test` and `expect` from `harness/fixtures.ts`, never from
  `@playwright/test`. Every test is hermetic (all origins are context routes
  under `.test`; any other request fails the test) and has the seeded
  `crypto.getRandomValues`. `harness/vectors.ts` is the suite's only importer
  of the test-only entry. A launch must be a new navigation (a fragment-only
  change does not reload).
- **Projects:** `chromium`, `firefox`, `webkit`; `pnpm test:e2e` runs one,
  `SE_E2E_PROJECT` (default `chromium`); CI's `e2e-fake` is a matrix. Local
  `SE_E2E_BROWSER_CHANNEL=chrome` uses an installed Chrome. WebKit on macOS
  does not Tab onto buttons (default keyboard setting), so keyboard specs fail
  locally on a Mac (14 known failures, also on `main`); CI's Linux WebKit is
  the reference.
- **Hermetic guard:** beyond the routes, Chromium runs with
  `--host-resolver-rules=MAP * ~NOTFOUND`; Firefox and WebKit use a dead-port
  proxy (`http://127.0.0.1:9`, no bypass), Firefox also disables WebRTC, and
  WebKit deletes every `RTC…` global through an init script
  (`harness/context-blocks.ts`, applied to the worker's browser and to proofs'
  own launches; Playwright's context reuse bypasses `newContext`, so the worker
  fixture throws in WebKit when `_reuseContext` is on). Proofs
  (`hermetic-*.spec.ts`) fail if anything accepts on `127.0.0.1:9`. A test that
  makes a refused request on purpose clears it with `hermetic.takeRefused()`.
  Chromium applies host-resolver rules to IP literals too: an IP-literal host
  needs its own `EXCLUDE` (IPv6 without brackets). Tracing stays off (the key's
  bytes are an init-script argument; the round fixture fails a traced test).
- **Secret scan:** `secretScan` (call `allowLaunchNavigation`, then
  `expectClean`; an unreadable channel is a finding; excuses are narrow: a
  `SecurityError` in an opaque frame, and WebKit's OPFS `UnknownError` whose
  same-frame write probe fails too). Leak-channel tests skipped per browser
  carry reasons (`service-worker` in Firefox, `origin-private-file-system` in
  WebKit). Every preview spec awaits `secretScan.expectClean()`.
- **`fakePlayApi`:** script answers with `answer` (once) / `answerEvery`
  (`valid/` vectors by name, `snapshot-version`, `network-failure`, `hang`); an
  unscripted call, or a problem the operation does not list, fails the test
  (clear expected ones with `takeUnexpected`). `redeemAgain()` allows one more
  redeem (cloned tab). Mind W-29: Snapshot versions are fixed, so never answer
  a later read with an equal version; the vectors share one round id, so a
  second round in one test cannot become playable (one round per session; the
  transcript refuses a second open of a round id).
- **Round tests** use `harness/round-play.ts`'s `test`: it overrides
  `randomDraws` so the Wrapper's key draw is the `signed-action/coinflip-cancel`
  vector's test key (read at run time) and scripts the seeds drawn before each
  bet. Rounds are the player-seed rounds of the vendored vectors over the fake
  engine (`harness/player-seed-*.ts`; the suite signs nothing). The shared
  `test` alone has no round the shell lets play.
- **Clock:** the round `test` installs `page.clock` before load, unpaused: the
  Wrapper's timers run in real time, and `advanceUntil` or `page.clock.runFor`
  moves them forward. Keep it running: a paused clock stops anything waiting on
  a page timer the test does not move, notably every axe audit (axe resolves
  each rule with `setTimeout(…, 0)`). Write no assertion that needs a timer not
  to fire. `advanceUntil` gives up after 15 s real time (about 10 s of page
  clock): before waiting on a 30 s background read, `runFor(30_500)` first.
  `auditAccessibility` is bounded at `AUDIT_LIMIT_MS` (20 s). On CI
  `globalTimeout` is 10 minutes. T-36 pauses the clock on purpose (below).
- **Offline and resend (T-15):** read attempts from `network.sent(id)`, not
  `fakePlayApi.served`: Chromium and WebKit route an offline request (recorded,
  then aborted), Firefox fails it before any route. `network.sent` sees a
  request before the fake records it, and Chromium fails offline requests
  before the fake records them: read `served` only after the answer it records
  shows on the page, and `expect.poll` a count that includes offline requests.
  `goOnline` can let a reconnect read hit the still-cut fake and be repeated:
  assert "reads only, at least one, then the one resend", never an exact list.
  Script the resend's answer, then `answerEvery` with a check that refuses
  anything more, so a third send fails the fake's teardown.
- **T-36 token lifecycle:** pauses `page.clock` before load (`install` a minute
  before the open, `pauseAt` the open; `pauseAt` the install time itself throws
  once real time has passed). Never read `fakePlayApi.served` right after a
  `runFor`: the fake records a request a round trip later and before it
  answers; read "nothing before/after" from the page's own record of its calls
  and wait for `untilEveryAnswerRead` before the clock moves past an answer.
  Assert the refresh is still tried in the second half of the old token's
  remaining life, not an attempt count. Controls: `advanceServerTime`,
  `setTokenLifetime`.
- **Focus:** after a move in the game, focus is on the Wrapper's result heading
  (W-46). The Wrapper blurs the focused game iframe element before focusing the
  heading, so it does not depend on browser differences in how a parent's
  `focus()` moves focus out of a frame (`focus-from-frame.spec.ts` pins each
  project's outcome). T-14 asserts: heading focused, the game's heading not
  focused, the game's document without focus.
- **Single screen (W-57, W-58):** the game frame shows from its mount, so
  "iframe visible" proves nothing. A ready round is the frame without `inert`
  and the status "Your round is in play" (`playableFrame` / `isPlayable`,
  `toReady`, `awaitActive`). A state that stops the round is the stage's cover
  (`coverHeading`), not the status heading. Use the `TEXT` constants for the
  start control. Component tests read the screen through `fixtures/screen.ts`.
  Layout specs embed the Wrapper in fixed operator boxes and try scrolling
  rather than reading `scrollWidth` (Chromium on Linux counts a 15 px gutter
  that macOS overlay scroll bars do not, so a gutter overflow shows in CI only;
  reproduce with Debian's `chromium` in Docker through
  `playwright-core run-server`). A layout probe cannot add a `<style>` under the
  Wrapper's CSP, but CSSOM `insertRule` works.
- **Embedding (T-9a):** the fake operator page (`harness/operator-page.ts`) on
  `OPERATOR_ORIGIN` or `UNLISTED_ORIGIN` says `hello` every 250 ms until
  `welcome`. `startEmbedding` does not wait for the frame (Firefox gives a
  frame refused by `frame-ancestors` no name). Every project's browser has
  `ancestorOrigins`, so a listed operator that sends no `hello` opens; the
  path without the list is a component test (`operator-gate.test.ts`).
- **Game origin:** the reference game's build is served at
  `https://game.e2e-games.test` (`GAME_ORIGIN`) for every test and is the
  configuration's only `gameOrigins` entry; a test that serves another game
  there registers its route after.
- **Browser start (macOS):** every browser starts through
  `harness/browser-start.ts` (`startBrowser`): one start at a time per user
  (`harness/start-lock.ts`), each part with 10 s; a timed-out part is a
  deadlock (a Chrome whose start overlaps another's can deadlock in
  RunningBoard), so its process group is killed and one new browser starts. It
  retries the start only, never a test or an assertion. The kill signals only
  groups led by this process's own new children (`ppid`, `pgid === pid`), never
  a bare pid: keep it that way. A test that hangs at `browser.newContext`, or a
  launch that times out before any test, is this; `test.slow()` cannot fix it.
  A test that launches a browser of its own passes its launch to `startBrowser`.
- **Accessibility audits:** `auditAccessibility` configures axe to read
  id-reference attributes, never their properties (a Firefox page crash; see
  the spec). Audit a page that animates under reduced motion or after the
  `getAnimations()` `finished` promise; reduced motion stops fades but not a
  busy spinner, so await the fade's animation, never every animation of a busy
  page. `locator.waitFor` backs off to 500 ms, longer than a 200 ms fade: read
  an arrival animation from the page.
- **Verify page e2e** uses `harness/verify-page.ts`'s `test` (`fakeVerifyApi`,
  `verifyPage`): script a round with `answerEvery`/`answer` from
  `harness/verify-rounds.ts` and open it with `verifyPage.open`. Rows run
  against `apps/wrapper/dist/verify/index.html` and fail with a message if the
  bundle lacks it (never skip). A check's heading is named by number and title;
  a badge's glyph is text (`✓matches`); call `openEveryCheck` before asserting
  a compared value is visible. A matching `won` or `lost` round cannot be built
  from the vectors: `harness/recorded-rounds/*.json` are two the backend
  recorded (fixtures, not vectors, ignored by the formatter; select with
  `test.use({ verifyRounds: "recorded" })`). `verifyRounds: "book"` serves book
  rounds built from `valid/book-lifecycle-*` (the vector's `roundSecretHash` is
  a placeholder; the builder computes SHA-256). `verifyPolicy: true` serves the
  page with the built `headers.json` `/verify/*` policy and records
  `securitypolicyviolation` events. A route cannot `fetch()` a fake origin:
  serve changed bytes from `WRAPPER_DIST`. The status page
  (`VERIFY_STATUS_URL`) needs `answerStatus`: an unscripted status read is an
  unexpected call and fails the test.
- **Free bets (W-74):** the fake answers `listGrants` with `{ grants: [] }`
  when nothing is scripted, remembers served stakes (a start with a grant id
  must carry its stake as `bet`, else 400; a stale or never-served grant is 422
  `FAILED_PRECONDITION`), and pages grants as the document says (an opaque
  token that holds `+`, `/`, `&`, `=` so an unencoded one fails). An `answer`
  serves one request, so a longer list needs `answerEvery`. Every Wrapper
  session reads the grants after its redeem and before its first Snapshot read,
  and once after each round ends: specs that list the fake's calls in order
  include `listGrants`, and ones asserting "only reads after the last move"
  allow it.
- **Bar and receipt:** the round receipt (W-59) is a popover built only while
  open: open it with `openReceipt` (component and e2e helpers); a result's
  payout is `.se-status .se-amount`. `fixtures/screen.ts`'s `Shown.controls`
  lists the round's controls only (menu links included, bar furniture left
  out); `barShown` is the bar's text without popovers (the own-numbers guard of
  W-34). A change of a call in flight or a run re-renders only the stepper and
  the start control, never the status heading that holds the focus. The
  reference game declares `inset`, so every e2e Wrapper session gets `layout`
  and, from 62rem, a floating bar over the whole frame; `H_min` changes once
  after the game's `hello`. `t95-vertical-controller.spec.ts` adds `controller`
  to the reference game's `hello` (`harness/game-with-controller.ts`); while a
  test holds the game's page the bar is hidden, so a role query there needs
  `includeHidden`.
- Browser CI jobs, for reference: `lint`, `format`, `typecheck`, `unit`,
  `allow-list`, `contracts`, `build`, `e2e-fake (chromium|firefox|webkit)`,
  `audit` (`pnpm audit --audit-level high`, every dependency; the weekly
  `audit.yml` reports every severity), `dependency-review` (pull requests), and
  the aggregate `ci-ok`. `release.yml` and `contracts-drift`
  ([spec](../../specs/client-kit/the-contracts-drift-job.md)) are their own
  workflows, never in `ci-ok` or `pnpm check`.

## Commands

- `pnpm test` runs every workspace's `vitest run` (each workspace with tests is
  listed in the root `test` dependencies; a package gets a `test` script with
  its first real test) plus `test:tools`; `pnpm test:e2e` runs Playwright (the
  harness's tests, the preview mode's hermetic tests, and smoke runs on the
  Wrapper's bundle and the reference game's build). `pnpm check` is everything.
