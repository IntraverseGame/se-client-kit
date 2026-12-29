# Testing and CI

Part of the [Client kit spec](../client-kit.md), section
[Contract](../client-kit.md#contract).

The kit's tests are the executable half of
[wrapper.md's test plan](../wrapper.md#test-plan).

| Level     | Tool                                 | What                                                                                                                                             |
| --------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Unit      | Vitest                               | per package; the signing, Snapshot, transcript, and fairness kernel vectors (the verify page's); the token schedule; redaction                   |
| Component | Vitest and jsdom                     | the Wrapper renders every `valid/` Snapshot (the payout ones too); the reference game's message handling and rendering per status                |
| e2e       | Playwright                           | win, loss, cash-out, offline, typed errors, two tabs, the sandbox, accessibility, the no-secret scan, the token lifecycle, the wallet delegation |
| Static    | oxlint, stylelint, oxfmt, TypeScript | lint (oxlint for TypeScript, stylelint for CSS), format check (oxfmt, for every file type it supports), `tsc --noEmit`, import-direction rules   |
| Tooling   | Vitest, tsx                          | `tools/`: the lint fixtures that prove a violation fails (TypeScript and CSS), the allow-list check, the test-only-entry check                   |

**CI jobs** (GitHub Actions, one required aggregate job `ci-ok`; the `main`
ruleset requires no status check, so `ci-ok` is the one to keep green):

| Job                 | What it runs                                                                                                                                                                                                                               |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lint`, `format`    | oxlint and stylelint; the oxfmt check                                                                                                                                                                                                      |
| `typecheck`, `unit` | `tsc --noEmit`; `pnpm test`                                                                                                                                                                                                                |
| `allow-list`        | the dependency allow-list                                                                                                                                                                                                                  |
| `contracts`         | the hash check against `contracts.lock.json`, the generated-files diff (Snapshot types, Play API types, vector catalog), and the check that the test-only entry is imported only by tests                                                  |
| `build`             | every workspace (the Wrapper's build writes and checks its manifest), `pnpm check:build-output` (no vector in any bundle or release output), `pnpm check:package-files`, `pnpm check:size-budget`; the bundle e2e runs is the one released |
| `e2e-fake`          | Playwright against the in-repo fake Play API, one job per project (`chromium`, `firefox`, `webkit`; checks named `e2e-fake (chromium)` and so on)                                                                                          |
| `a11y`              | `pnpm check:a11y` (below)                                                                                                                                                                                                                  |
| `audit`             | `pnpm audit`, every dependency, failing on high and critical advisories only                                                                                                                                                               |
| `dependency-review` | pull requests only                                                                                                                                                                                                                         |
| `release-dry-run`   | changesets applied on a scratch copy, the five tarballs packed, checked, and imported as a consumer would, the Wrapper artifact built twice with one digest, and held to the size budget; no token, no network                             |

Each `e2e-fake` job installs only its own browser
(`playwright install --with-deps <project>`, at the lockfile's
`@playwright/test` version; apt times out a stalled download after 30 seconds,
retries it three times, and waits up to a minute for the package lock; each
install attempt is bounded to 10 minutes and retried once after clearing what a
killed attempt left; the job's limit is 30 minutes) and runs only that project
(`SE_E2E_PROJECT`). It runs the harness's own tests, a smoke run on the
Wrapper's release bundle, the Wrapper's browser rows that run on the fake Play
API, and a smoke run on the reference game's build
([The e2e harness](#the-e2e-harness)).

Two more workflows are separate from `ci-ok` and `pnpm check` (which stays
offline): `release` (changesets/action on every push to `main`;
`changesets-mode` decides, `version` opens the bump pull request, `publish` in
the protected `release` environment publishes and tags, and `wrapper-build`,
`attest`, `wrapper-assets`, and `production` attest the Wrapper, attach it to
its release, and deploy it;
[release runbook](../../runbook/client-kit-release.md#release)), and
`contracts-drift` (once a day and on demand, never on a pull request; see
[The contracts drift job](./the-contracts-drift-job.md)).

The workflows hold no secret and run with `permissions: {}` at the top and
`contents: read` per job; in the release workflow `changesets-mode` adds
`pull-requests: read`, `version` has `contents: write` and
`pull-requests: write`, `publish` has `contents: write` and `id-token: write`,
`attest` adds `id-token: write` and `attestations: write`, and `wrapper-assets`
has `contents: write`; no job holds both a pull-request write and an OIDC token.
Every Action is pinned by full commit SHA on the Actions allow-list
([supply chain](./supply-chain.md), Pinned toolchain;
`tools/actions-allow-list.test.ts`).

**The commit-msg hook** (`.githooks/commit-msg`, a plain Bash script installed
once per clone by `pnpm hooks`, which sets `core.hooksPath`; no lifecycle script
runs it, so a clone without it has none) keeps AI attribution out of the history
([ADR-003](../../decisions/ADR-003-agent-workflow-and-approvals.md)). It refuses
a commit message that holds a co-author trailer naming an AI model or tool or a
`[bot]` account, a line that starts (after any symbols) with "Generated with" or
"Generated by" and names one, or the address `noreply@anthropic.com`. Names
match as whole words, so a human co-author named Kai or Haider passes. Before
matching it drops lines that start with `#` and everything below the scissors
line, as git's cleanup does for a message written in the editor. It fails closed
("could not check the commit message") if it cannot read the message or a
command fails. Its limits, each left to review: it runs only locally (CI checks
no message, and GitHub's server-side merges run no hook); `--no-verify` skips
it; with `-m` or `-F` and no editor git keeps `#` lines while the hook drops
them, so an attribution on a `#` line passes; it assumes `#` as the comment
character; and it catches only the wordings above (`Assisted-by:`, "Made with
…", an indented trailer, or a `Signed-off-by:` naming an AI are not refused).
`tools/commit-msg-hook.test.ts` (in `test:tools`) runs it, under the `C` and
`C.UTF-8` locales, on messages it must refuse (a bare `noreply@anthropic.com`,
an "AI Assistant" co-author, a trailer above a 20,000-line body) and pass (the
human co-authors "Kai Smith" and "Haider Ali"), checks that a missing message
file is refused, makes a real `git commit -v` whose staged diff holds the
address below the scissors line, and checks that the hook is executable (tracked
as `100755`) and that `hooks` is that exact script with no `prepare` or install
lifecycle script.

**The accessibility check** (`pnpm check:a11y`, and the `a11y` job in CI, which
`ci-ok` needs; not part of `pnpm check`, which the release's `publish` job runs
with no browser installed) runs the e2e suite's accessibility specs in Chromium
against the fake Play API (`e2e#a11y`): the audit harness's own test
(`accessibility.spec.ts`), the HUD's (T-14b, `hud-accessibility.spec.ts`), the
round's states and keyboard play (T-14, `t14-every-state.spec.ts`), the verify
page's axe and keyboard rows (VT-7, `verify-page-accessibility.spec.ts` and
`verify-page-keyboard.spec.ts`), and the signing page's
(`t50-signing-page.spec.ts`). It needs a Playwright browser, as `pnpm test:e2e`
does (`SE_E2E_BROWSER_CHANNEL` picks an installed one); it has no `files`, so it
runs every time, like `e2e#test`. The same specs also run in `e2e-fake` on every
project. It is kept out of `pnpm check`, so `pnpm check` needs no browser.

**The size budget** of the Wrapper's release output (`tools/size-budget.ts`,
unit-tested) is checked by `pnpm check:size-budget` (part of `pnpm check`, and
run by the `build` job), by the release dry run, which prints it in its summary
and reports a problem once, and by the publish step; any measurement over its
limit fails them. Two measurements, each with a limit in bytes (equal to the
limit passes):

- wrapper output: 380928 bytes (372 KiB). Every file of `apps/wrapper/dist/`,
  uncompressed: what the release artifact holds.
- wrapper page, gzip: 111616 bytes (109 KiB). `index.html` and every `.js` and
  `.css` file, each compressed on its own with gzip at zlib's default level and
  summed: about what a player's browser downloads. Another Node's zlib can
  differ by a few bytes; the measurement CI makes, with the pinned Node, is the
  one that counts.

**The verify page's budget** (V-16 of [the verify page](../verify-page.md)) is
held apart from the Wrapper's: the files under `verify/` do not count in the two
measurements above, and have two of their own, checked by the same three places
with the same rules. The budget is what keeps the page small enough to review
and quick to load, so each raise is a reviewed change to `tools/size-budget.ts`
and this list:

- verify output: 226304 bytes. Every file under `verify/`, uncompressed.
- verify page, gzip: 72704 bytes. `verify/index.html` and every `.js` and `.css`
  file under `verify/`, each compressed on its own with gzip at zlib's default
  level and summed.

**The signing page's budget** (SP-14 of [the signing page](../signing-page.md))
is held apart from both the same way: the files under `signer/` count in neither
of the four measurements above, and have two of their own, checked by the same
three places with the same rules. This list and `tools/size-budget.ts` change
together:

- signer output: 78848 bytes. Every file under `signer/`, uncompressed.
- signer page, gzip: 29696 bytes. `signer/index.html` and every `.js` and `.css`
  file under `signer/`, each compressed on its own with gzip at zlib's default
  level and summed.

A budget with no measurement, a measurement with no budget, a missing Wrapper
`dist/`, and an output without `index.html`, `verify/index.html`, or
`signer/index.html` (an empty `dist/` included) are failures too, never a pass.
Raising a limit is a reviewed change to `tools/size-budget.ts` and this list
together (a test keeps them equal). The packages' tarballs have no budget
(none).

## Task orchestration and caching

The scripts are [wireit](https://github.com/google/wireit) scripts, declared in
the `package.json` that owns them with their `command`, input `files`, `output`,
`dependencies`, and `packageLocks: ["pnpm-lock.yaml"]`, so the lockfile and the
shared configuration (`tsconfig.base.json`, `.oxlintrc.json`) are inputs of the
scripts that read them. A task whose inputs are unchanged is skipped and its
outputs restored from the cache.

- **Local:** `.wireit/` in each worktree (git-ignored; like `node_modules`, it
  is per worktree). `pnpm clean:cache` empties it.
- **CI:** no task cache. Every workflow sets `WIREIT_CACHE=none`, so each job
  runs its scripts from a clean checkout, and no wireit cache helper runs
  (`.github/actions/setup` caches only the pnpm store, and not in a release
  job). There is no remote cache service (ADR-001 rejected one because it needs
  a credential). CI sets `WIREIT_LOGGER=simple`, so the log shows each script's
  run or skip. The GitHub Actions cache mode (`WIREIT_CACHE=github`) is off:
  every CI run is a clean build, with no third-party cache helper step and no
  cache credentials. The release workflows stay at `none` too. The
  `release-dry-run` job, which builds with no cache, takes about 35s.
- **A restored build is not trusted to have left its output.** Whatever left a
  kit package's `dist/` missing (a failed cache restore as above, a missing
  wireit dependency), the tool that reads it must not fail with an error that
  names no cause. So every script that reads a kit package's `dist/` runs
  `tools/check-kit-dist.ts <script> [path...]` before its tool: each workspace's
  `typecheck` and `test`, the Wrapper's Vite `build`, and the e2e suite's
  `test`, which also names the apps' `dist/index.html` it serves by path. The
  guard follows the workspace's `workspace:` dependencies (its own
  `devDependencies` included, then each package's `dependencies` and
  `peerDependencies`) through its `node_modules` links and fails, naming each
  file, when a kit package is not linked, its manifest cannot be read, it has no
  `exports` or uses a form the guard does not model (a subpath pattern such as
  `"./*"`, a fallback array), or an `exports` target (`types` and JavaScript
  alike) or a named path does not exist. It prints one line when everything
  exists. Not guarded, because they read no kit `dist/`: the libraries' tsdown
  builds (kit packages stay external, declarations come from oxc) and the
  reference game's build and tests (type imports only, enforced by its
  package-import guard). `tools/kit-dist-workspaces.test.ts` holds every
  `typecheck`, `test`, and `build` of a workspace with a kit dependency to
  running the guard first with its own name, listing the guard's three files
  (`tools/check-kit-dist.ts`, `tools/kit-dist.ts`, `tools/kit-dist-fs.ts`), and
  depending on the `build` of everything the guard checks, unless it is declared
  there as reading no kit `dist/`. Procedure:
  [runbook/development/ci-failures.md](../../runbook/development/ci-failures.md).
- **A cache hit never replaces a gate that could fail.** A script is cached only
  if it declares `files`; the gating checks (`lint`, `format:check`,
  `test:tools`, `check:deps`, `check:contracts`, and the contracts hash check
  when it lands) list every file they read, the test suites list the files they
  read outside their package or depend on the task that produces them, and
  `test:e2e` and `format` declare no `files`, so they always run (the e2e
  package's `test` still declares, as `external` `env`, the variables it reads:
  `SE_E2E_PROJECT`, `SE_E2E_BROWSER_CHANNEL`, and `CI`, so a cache key would
  follow them if it ever got `files`; `test:preview`, which `pnpm check` never
  reaches, declares the preview variables the same way). `lint:ts` depends on
  the build of every kit package: oxlint's import plugin follows an import of a
  kit package through its `exports` into its `dist/` and opens those files, so
  it must not run while a build rewrites them. So `pnpm lint`, and CI's `lint`
  job, build the five packages first (or restore them from the cache). Before
  this edge, a lint with no `dist/` passed without following those imports:
  `import/no-cycle` silently skipped every edge into another package. The two
  Vite builds (the Wrapper's and the reference game's) declare `NODE_ENV` as
  `external` `env`, since `NODE_ENV=development vite build` makes a development
  build, and the Wrapper's build refuses any `NODE_ENV` but unset or
  `production`, any mode but `production`, a set `VITE_USER_NODE_ENV`, and env
  files (`apps/wrapper/src/build-refusals.test.ts` proves each in both
  directions, with a planted `.env` and a `VITE_USER_NODE_ENV` in the
  environment, each beside its control); the tsdown builds do not read it.
  `tools/wireit-edges.test.ts` holds these edges and declarations. `pnpm audit`
  is a plain CI step, never cached, because its result depends on the advisory
  database and not on repository files.
- **Every input is listed.** A script lists every file its command reads: the
  sources of a workspace as `src/**` (all file types: JSON schemas and vectors,
  CSS, SVG, assets), `public/**` for a Vite app, its top-level `*.ts`
  (`vite.config.ts` and the files it imports), `index.html`, `package.json`, its
  tsconfigs, the shared `tsconfig.base.json` and `tsdown.base.ts`, the env and
  PostCSS files Vite loads, and the lockfile (`packageLocks`). A `build`
  excludes only test files (`src/**/*.test.ts`) and the Wrapper's scratch
  fixture `src/fixtures/guard-scratch.ts`; `test` and `typecheck` keep the
  fixtures. `tools/wireit-inputs.test.ts` checks this mechanically: it walks
  every workspace and holds each script's `files` to the files on disk and to
  probes for files that do not exist yet (a `contracts` schema or vector, a
  Wrapper `public/` file, an env file), and it fails on a script that has a
  command and no `files` unless it is declared to run every time (`format`,
  `check:readmes`, `e2e#test`, `e2e#a11y`). The audit runs inside `test:tools`,
  and it reads every file of every workspace, so `test:tools` lists the
  workspace trees (`packages/*/**`, `apps/*/**`, `e2e/**`, without `dist/`,
  `node_modules/`, `.wireit/`, `coverage/`, `test-results/`,
  `playwright-report/`, and `*.tsbuildinfo`): a new or edited workspace file
  re-runs the audit instead of restoring a cached pass, and the audit holds
  `test:tools` to those trees too. Its matcher approximates wireit's globs
  (`path.matchesGlob` with dotfiles on): extglobs and bracket expressions are
  not interpreted as wireit does, and it applies every `!` pattern to every
  include where wireit applies one only to the includes before it (which can
  only cause a false alarm). A test file that shipped code imports would be
  outside a `build`'s inputs; a lint rule keeps tests out of the graph.

**Test tooling notes.** The DOM for component tests is **jsdom**: it is the most
complete DOM for the axe accessibility checks, and the pieces it lacks (Web
Locks, `crypto`, `fetch`) are injected fakes in the shell's tests anyway. The
**formatter** is oxfmt alone, for TypeScript, JSON, Markdown, YAML, and HTML
(oxfmt covers Markdown and YAML as of 0.72, so prettier was dropped);
`pnpm format` writes and `pnpm format:check` verifies. Files that must stay as
written are listed in `ignorePatterns` of `.oxfmtrc.json` (the lockfile,
changelogs and changesets, and the agent and skill files, whose single-line
frontmatter some agent tools require). The Snapshot types come from
`json-schema-to-typescript`, the typed client's from `openapi-typescript`; both
are development dependencies that write committed, generated files
([ADR-001](../../decisions/ADR-001-toolchain-and-signing.md)).

## The e2e harness

The Playwright suite (`e2e/`, the private `@intraverse/se-client-e2e` workspace)
stands on fixtures in `e2e/tests/harness/`. None of it is shipped, so it may
import the test-only entry of `contracts`.

- **Hermetic origins.** Every origin is a Playwright route on the test's browser
  context, under the reserved `.test` domain: the Wrapper's release bundle
  (`apps/wrapper/dist`, unmodified) at `https://wrapper.e2e.test`; the suite's
  test pages (`e2e/tests/pages/`) at `https://pages.e2e.test`; the reference
  game's build at the game origin D, `https://game.e2e-games.test`, on another
  registrable domain (W-37), the redeem's `gameOrigin` and the only
  `gameOrigins` entry; the release's signing page (`dist/signer/`, with the
  `/signer/*` headers of `headers.json` and its own configuration document) at
  `https://signer.e2e-signer.test`, named as `signingPageOrigin` only in the
  wallet delegation's tests (T-50). The harness also serves the Wrapper's
  `/environment-config.json`, a valid `preview` document
  (`harness/environment-config.ts`) whose hosts are all under `.test`. A
  catch-all route registered first refuses every other HTTP request, and a
  catch-all WebSocket route closes every WebSocket (code 1008); both are
  recorded, and a test that made either fails. Traffic a route cannot see (a
  worker's WebSocket, WebRTC) is blocked at the browser:
  - Chromium runs with `--host-resolver-rules=MAP * ~NOTFOUND`
    (`harness/browser-flags.ts`, development and CI alike), so no host name
    resolves. An IP literal is not a host name; the flag is not relied on to
    stop it. `hermetic-workers.spec.ts` (Chromium only) proves it with a worker
    socket and a service worker socket aimed by name at a loopback listener, and
    a control launch without the flag.
  - Firefox and WebKit launch with a proxy at a dead loopback port
    (`http://127.0.0.1:9`) and no bypass; Firefox also runs with WebRTC off and
    sends localhost through the proxy
    (`network.proxy.allow_hijacking_localhost`). WebKit has no WebRTC
    preference, so every context gets an init script
    (`harness/context-blocks.ts`) that deletes every `RTC…` and `webkitRTC…`
    global in every frame, including a window an iframe's `contentWindow`,
    `contentDocument`, or `window.open` hands out; the worker fixture refuses
    Playwright's context reuse in WebKit. `hermetic-proxy.spec.ts` and
    `hermetic-webrtc.spec.ts` (Firefox and WebKit only) prove the blocks against
    loopback listeners the test owns, each with a control launch, after failing
    if anything accepts a TCP connection at `127.0.0.1:9`. The suite's only open
    sockets are its own, on loopback.
  - The static origins answer a missing file, or a path with a malformed `%`
    escape, with a 404.
- **The fake Play API** is a route at the configuration's `playApiBaseUrl`
  (default `https://wrapper.e2e.test/play/v1`). It answers from the vendored
  contract only: its routes, each operation's listed statuses, and each request
  body's fields are tables held to the Play API document's generated types at
  compile time. Request bodies are decoded strictly (an unknown or missing field
  is `INVALID_ARGUMENT`; the start's `keyDelegation` is `null` or an object,
  T-43), and every route but the redeem needs a valid play token
  (`UNAUTHENTICATED`). A test scripts each operation's answers in order: a
  Snapshot is a `valid/` Snapshot vector sent as vendored; a problem is a
  `valid/` `PlayProblem` vector sent with a status the operation lists; a
  `network-failure` aborts the connection; a `hang` never answers. A script
  naming an unknown vector, a vector of the wrong definition, or an unlisted
  status is refused when queued. A call with no scripted answer or an unknown
  route is answered `INTERNAL` or `NOT_FOUND` and fails the test; no status the
  document does not list is invented.
  - The redeem and refresh answers are the fake's own: one single-use launch
    code (`redeemAgain()` allows one more redeem, with a new token: the cloned
    tab of T-17), play tokens a refresh rotates (older ones revoked),
    `Cache-Control: no-store`, the `Date` header and deadlines from the fake's
    server time, and `gameOrigin` D with `gamePath` `/`. Server time is fixed
    (`FAKE_NOW`) and moves only by `advanceServerTime(ms)` (T-36); a token lives
    15 minutes (`FAKE_TOKEN_LIFETIME_MS`) unless `setTokenLifetime(ms)` says
    otherwise (`harness/fake-play-time.ts`). Launch code, session id, and tokens
    derive from a seed with SHA-256.
  - Each request is recorded with whether its token was valid and which issued
    token it was (`tokenIndex`, 0 the redeem's), never the token itself.
  - Field values are not checked against the document's patterns, and responses
    are not re-validated at run time: the types and the per-vector check are
    enough, and the suite does not import `snapshot`.
  - `own-problem` answers a code no vector holds; `snapshot-version` serves a
    `valid/` Snapshot at another `version` (W-29: only `version` is replaced, an
    integer at or above the schema's minimum, and a `version` definition with a
    keyword beyond `description`, `type`, and `minimum` allows no override); an
    `invalid/` Snapshot is served for W-28 only. The harness's own checks are
    the `fake-play-*.spec.ts` files.
- **The launch URL** is `fake.launchUrl(wrapperUrl)`: `<wrapper-url>#<code>`,
  the whole fragment being the launch code (`#lc_…`). A launch is a new
  navigation. The T-rows build launch URLs through `harness/wrapper-page.ts`.
- **The seeded random source** (T-13): `crypto.getRandomValues` is replaced in
  every page and frame by a seeded generator (mulberry32, after the platform's
  own checks, which still throw), and every draw is reported to the test, so the
  suite knows the key's bytes. Each document restarts the stream from the seed.
  Workers and `crypto.randomUUID` are not stubbed.
- **The secret scan** (T-13) checks, for the whole context: console messages and
  uncaught errors; every request, response, and WebSocket URL; every URL a frame
  navigated to; and, at scan time, each frame's document URL, `history.state`,
  `localStorage`, `sessionStorage`, IndexedDB, Cache Storage, cookies
  (`HttpOnly` included), service worker registrations, and the origin private
  file system. It looks for the fake's launch code, every play token it issued,
  every 32-byte draw, and any secret a test adds: a string raw, URL-encoded, and
  in base64 and base64url; bytes in hex (any case), base64, base64url,
  comma-separated decimals, and one big-endian decimal number. Anything shaped
  like a launch code or a play token (`lc_` or `pt_` and 43 base64url
  characters) is a finding too. The one navigation to the launch URL is allowed,
  once. A finding names the channel and the secret's label, never its value. Not
  covered: request and response bodies, a base64 form not aligned with the start
  of a larger string, and workers. The scan trusts the page's built-in APIs; the
  Wrapper is tested as built, not as an adversary of the suite.
  - **A read error fails the scan** (`unreadable`, naming the channel and the
    error's name), with two excuses: a `SecurityError` in a frame whose origin
    is `"null"` as an init script recorded it before any page code (a sandboxed
    frame has no such storage; a `SecurityError` in a frame with a real origin,
    or one where the page overwrote `self.origin`, is reported); and, in WebKit
    only, an `UnknownError` reading the origin private file system when a write
    probe in the same frame fails too. The probe goes through a frozen capture
    of the needed APIs made before page code, writes only under a name a lookup
    without `create` found free, and fails when the root cannot be had. Any
    other error, browser, or frame is reported (`secret-scan-opfs.spec.ts`).
  - Its negative tests run a deliberately leaking page that leaks one secret
    through one channel (WebSocket, `history.state`, the origin private file
    system, the key as a decimal number included); the scan must fail for each,
    pass the same page leaking nothing, fail on an unreadable channel and an
    unserializable console argument, excuse an opaque frame, and see a draw made
    just before it. The Firefox service worker and WebKit origin private file
    system leak tests are skipped with a reason (neither is writable there). The
    forms and the redaction are tested in Node alone (`secret-needles.spec.ts`).
- **The accessibility audit** (T-14) is an axe scan (`@axe-core/playwright`)
  with the tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`,
  optionally limited to a selector; best-practice rules are not applied. A page
  with known violations proves it fails. axe resolves rules with a page timer,
  so under `page.clock` it runs only while that clock moves; an audit is bounded
  at 20 s of real time. On CI the whole run is bounded too (`globalTimeout`, 10
  minutes, set only when `CI` is set). Firefox crashes its content process when
  one element's `ariaLabelledByElements` is read from both the page's world and
  Playwright's isolated world, so `auditAccessibility` configures axe to read
  the id-reference attributes, never their properties
  (`harness/accessibility.ts`); a test may then locate by name or label before
  an audit (`accessibility.spec.ts` proves both directions).
- **The network control** (T-15): `goOffline` and `goOnline` toggle the
  browser's offline emulation and cut the fake Play API with it; `cutPlayApi`
  fails only the Play API. `sent` is every Play API call the page sent, its body
  decoded, from the context's `request` event, in memory and never logged. In
  Firefox an offline request fails before any route sees it (so the fake records
  none), while Chromium and WebKit route it (`OFFLINE_ROUTED`, asserted per
  project). `goOnline` restores the browser before the fake, so the first
  request after it can fail once and the transport repeats it: assert at least
  one read before an action, not exactly one.
- **What runs.**
  - The harness's own tests; a smoke run on the Wrapper's bundle with no launch
    code (it loads, accepts the served configuration with no outside request,
    error, or warning, passes the audit, leaves nothing for the scan, goes
    offline and back; a control serves a broken document and sees the
    configuration-error state); a smoke run on the reference game in a stand-in
    host page (`pages/game-host.html`, sandboxed at the game origin): the
    `hello` arrives, a Snapshot renders, a click asks for a pick, a reject shows
    in the alert, a self-posted message and a message outside the schema are
    ignored, the audit passes, and an unframed game talks to nobody; the
    session's open (`session-open.spec.ts`).
  - The Wrapper's browser rows the fake's vectors can drive: T-13, T-14a, T-17,
    T-18, the game's mount at D (`game-mount.spec.ts`), parts of T-15 and T-16
    ([wrapper.md, Test plan](../wrapper.md#test-plan) lists which), and T-36
    (`t36-token-lifecycle.spec.ts`). T-36 installs the page's clock paused at
    the session's open, moves it only from the test (one run where no call is in
    flight, 2 s steps where failures must time out), and reads the page's own
    record of each Play API call and its page time from a pass-through `fetch`
    (`harness/page-call-record.ts`); a call is marked answered once its body was
    read through a clone, and a test waits for that mark before moving the clock
    again.
  - The rows that need a round the shell lets play (T-10, T-11, T-14, T-15's
    signed action and its resend of a move lost offline, T-16's round errors)
    run on the player-seed rounds of the vendored `round-commitment/v1` and
    `player-start/v2` vectors and the kernel's `round-seed` file, laid over the
    vendored `snapshot-v2/valid/` documents (`harness/player-seed-round.ts`,
    `player-seed-source.ts`, `player-seed-snapshot.ts`, `round-play.ts`); T-12
    plays a Cash or Crash `[3,3,4]` round over the same flow
    (`player-seed-steps.ts`), and T-24 a book round. The suite cannot sign or
    recover a signature (it may not import `signing`), so the engine's
    `RoundCommitment` and `StartReceipt` are the vectors', and the seeded random
    source scripts the key draw (the vectors' public action key, read from
    `contracts` at run time) and then the seed's `fresh` part, so the start the
    Wrapper signs is the vector's `PlayerSeedStart`. The fake engine
    (`harness/player-seed-engine.ts`) answers `getSnapshot`, `rounds:start`, the
    sessionless `rounds/{roundId}/start`, and `rounds:continue` with computed
    answers: the bet gets the signed commitment; the one start (checked against
    the vector's digest, `fresh`, and typed text; the signature is not
    recovered) gets the receipt of the scripted result, and a resend the same
    one; a config round is then `starting` and `active` a version later, a book
    round `won` at once, and a late or mismatching receipt leaves it `canceled`;
    scripts lose a bet's or a start's answer, set the receipt's result, tamper
    the commitment, or give a wrong reveal. These rows prove the flow, the order
    of the checks, one start per round, and what the tab keeps (W-85); they do
    not prove the signature's recovery, and the fake gives a receipt only for
    the vector's exact start.
  - A row that cannot run is a `test.fixme`, reported as skipped, never as
    passed. Every spec runs in all three projects except
    `hermetic-workers.spec.ts` (Chromium only) and `hermetic-proxy.spec.ts` and
    `hermetic-webrtc.spec.ts` (Firefox and WebKit only).
  - **Focus from the frame.** A parent's `focus()` while its frame has the focus
    (W-46's move from the game frame to the result or error heading) does not
    move focus in every Firefox build, so the Wrapper blurs the frame element
    first; with the blur it moves in every project (`focus-from-frame.spec.ts`,
    `harness/frame-focus.ts`). T-14 asserts W-46 in every project: the result
    heading focused, the game's heading not, and the game's document without
    focus.
  - T-9a's e2e cases
    ([the test plan](../wrapper/operator-embedding.md#the-test-plan-for-t-9a))
    run in all three projects against a fake operator page
    (`e2e/tests/operator`, `harness/operator-page.ts`) at
    `https://casino.e2e-operator.test` (a lobby and a deposit page) and an
    unlisted `https://pages.e2e-unlisted.test`; the bundle is served without
    `frame-ancestors` by default and with it where a case asks
    (`serveWithFrameAncestors`); a Snapshot answer may carry the operator's
    `context.links`. Every project's browser has `location.ancestorOrigins`,
    asserted; with `referrerpolicy="no-referrer"` on the operator's iframe,
    Playwright's Firefox build masks the entry (`"null"`) and the Wrapper
    refuses.
- **The verify page's fake** (`harness/fake-verify-api.ts`, `verify-rounds.ts`,
  `verify-page.ts`; [the verify page](../verify-page.md#test-plan)): a route at
  `verifyApiBaseUrl` (the Wrapper's origin plus `/verify/v1`) answering a round,
  not found, a scripted error (the document's `Problem` body), an unreadable
  body, or an abort; canned rounds built at run time from the vendored round
  (matching, one tampered field per check, not ended, unknown kernel, a shape of
  three options; each lists the kernel's public vector sets as
  `kernel.vectorSets`), the vendored book round `won` and `lost` with a tampered
  copy per check 5 to 8 (`verify-book-rounds.ts`), and two recorded rounds
  (`recorded-rounds/`, a `won` and a `lost` one, each with a tampered copy); and
  the host's rewrite of `/verify/rounds/*` and `/verify/status` to the bundle's
  `verify/index.html`. It also answers the verifier status as scripted
  (`answerStatus`, bodies in `verifier-status.ts`). Its tests are
  `fake-verify-api.spec.ts` and `fake-verify-book-rounds.spec.ts`. VT-5 is
  `verify-page.spec.ts`, `verify-page-recorded.spec.ts`, and
  `verify-page-book.spec.ts`, which fail, never skip, if the bundle lacks the
  page. The catch-all route still refuses and records any other request (VT-8's
  last clause).
  - VT-6 (`verify-link.spec.ts`): the Wrapper's verify link after a win opens
    the page in a new page, which reaches V-6, and after T-24's book round,
    V-8's book reason.
  - VT-7 (`verify-page-accessibility.spec.ts`, `verify-page-keyboard.spec.ts`):
    axe on every state, keyboard, focus, live regions, 200 % zoom.
  - VT-8 (`verify-page-policy.spec.ts`): the page served with the built
    `headers.json` `/verify/*` policy, its placeholder filled as the deploy does
    (the `verifyPolicy` option of `verify-page.ts`): no
    `securitypolicyviolation`, the policy enforced, `integrity` on every script
    and stylesheet and enforced by the browser, no request outside the
    configured origins.
  - VT-28 (`verify-page-status.spec.ts`): the verifier status page under the
    built policy: axe on every state, narrow widths, links, refresh, and retry.
- **The Wrapper page's scripts** (`wrapper-page-integrity.spec.ts`): the built
  page has exactly one script, a module script with `integrity`, and the entry
  served with changed bytes never runs (the launch code stays in the fragment,
  `#app` stays empty, no Play API call) and the browser reports the integrity
  failure, in all three projects.
- **Locally**, `pnpm exec playwright install chromium` (in `e2e/`) installs the
  browser once; `pnpm test:e2e` runs the `chromium` project unless
  `SE_E2E_PROJECT` names another (`firefox`, `webkit`). Where Playwright's
  download is unavailable, `SE_E2E_BROWSER_CHANNEL=chrome` runs the Chromium
  project on an installed Chrome; CI never uses it.
- **Browser starts.** Every browser the suite starts goes through `startBrowser`
  (`harness/browser-start.ts`, development and CI alike), which launches it with
  the project's options; a remote browser (`connectOptions`) fails the worker. A
  start is the launch and the first context, each with 10 s.
  - One start at a time per user on the machine, under a lock file created
    exclusively in the temporary directory and named for the user's id
    (`harness/start-lock.ts`). A lock whose holder is gone, or older than 60 s,
    is taken over (not atomically, so two starts may overlap once, no worse than
    without the lock). On macOS an installed Chrome whose start overlaps
    another's can deadlock for good, so a longer timeout does not help.
  - A start that times out has deadlocked: the process group of the browser it
    launched is killed with SIGKILL (found with `ps`: a child of the worker that
    leads its own group and was not a child before the launch; listing and
    signals run in one synchronous turn, and only the group is signalled, never
    a bare process id), one stderr line says so, and exactly one new browser is
    started under the same hold of the lock. A second timeout fails the start,
    and any other error fails it at once. No test or assertion is run again.
- **Telemetry.** The harness writes nothing but Playwright's own report, the
  start lock (a process id and a counter), and the one stderr line of a killed
  start. A finding's detail, a refused URL or WebSocket, and the fake's record
  of unexpected calls have every form of every known secret and anything
  secret-shaped replaced by `[redacted]`.

**Where the preview-stack e2e runs, and the preview mode** (RFC-002). The
SuperEngine preview stack is private, so a public CI job cannot reach it without
a credential. This repository owns the e2e **suite** and its `preview` mode; a
job owned by the backend repository checks this repository out at a **pinned
commit**, installs with `--frozen-lockfile`, builds the Wrapper and the
reference game, and runs `pnpm test:e2e:preview` against its own throwaway
stack. That job holds no secret that this repository sees. The same suite runs
against the fake Play API in this repository's own CI, so a change here is
checked without the backend. Only the fake-API suites are deterministic and
hermetic; the preview run (wrapper.md T-10 to T-12, and so AC1) talks to a real
stack, is **not hermetic**, and is never part of `pnpm check` or of this
repository's required CI jobs. The procedure is
[`runbook/preview-e2e.md`](../../runbook/preview-e2e.md); the pin lives in the
backend repository.

- **The project and how it is reached.** `preview` is a fourth Playwright
  project (`e2e/playwright.config.ts`), Chromium only, never the default. The
  only way to run it is `pnpm test:e2e:preview`, which runs the e2e package's
  `test:preview` script: a `tsx` launcher
  (`e2e/tests/preview-support/run-preview.ts`) that sets the entry marker
  `SE_E2E_PREVIEW_ENTRY=script` and starts `playwright test --project=preview`.
  The config defines the project **only when the marker is set**; asked for
  without it (`pnpm test:e2e` with `SE_E2E_PROJECT=preview`, or a bare
  `playwright test --project=preview`) it throws a refusal that names the
  script. The marker guards against an accidental run; it is not a security
  boundary, and it is not a variable the backend's runner sets. `test:preview`
  declares no `files` and no `output`, so wireit never caches it, and no script
  but the root `test:e2e:preview` depends on it, so `pnpm check` never reaches
  it. Playwright (1.64.0) loads the config in the runner process and again in
  every worker process: the marker is an environment variable the workers
  inherit, and the check is the same in each.
- **Variables**, parsed only under the marker, by the pure
  `preview-support/preview-environment.ts` (a function of an environment passed
  as a parameter: it reads no `process.env` and does nothing at import). A
  missing or malformed one fails in the config or the global setup, before any
  browser starts, with a message that names the variable and a reason from a
  closed set and holds no value. Origins are serialized origins as in W-37
  (`https://host[:port]`, or `http:` on a loopback host only; no path, query,
  fragment, or credentials; no wildcard). `SE_E2E_PREVIEW_ORIGIN` (required):
  serves the Wrapper page and the environment document.
  `SE_E2E_PREVIEW_LAUNCH_COMMAND` (required): the **absolute** path of the
  launch hook's executable. `SE_E2E_PREVIEW_GAME_ORIGIN` (required): the one
  `https:` game origin both games run at, different from the preview origin; the
  suite serves the reference game's build at it by a route.
  `SE_E2E_PREVIEW_ALLOWED_ORIGINS` (optional): comma-separated origins the
  browser may reach besides the preview origin, such as the verifier's record
  endpoint. There is no variable for a launch code, a token, a key, or a funding
  endpoint.
- **The launch hook.** Called once per session a test opens, as
  `<command> <game id>` with `coin-flip` or `cash-or-crash` (the kit's own
  labels for the backend to map), without a shell, with standard input closed
  and standard error dropped, a timeout (15 s) that kills the child's whole
  process group, and a bounded output (4 KiB). It receives the runner's
  environment plus `SE_E2E_PREVIEW_ORIGIN`, funds a new player, and prints one
  line: the launch URL, validated exactly (one line, the preview origin, no
  credentials, no query, the path `/`, a fragment of 1 to 128 characters that is
  the launch code). Every failure is a `LaunchHookError` holding an exit code
  (or none) and a reason (`start`, `exit`, `timeout`, `output`, `line`), never
  the command or any output, and no `cause`.
- **The browser** gets a minimal explicit environment (`launchOptions.env`:
  `PATH`, `HOME`, `TMPDIR`, `LANG`, and nothing else), never the runner's, so no
  `SE_E2E_*`, proxy, or credential name reaches it. The runner must not rely on
  any variable reaching the browser.
- **The network.** `guardPreview` replaces the hermetic guard in the preview
  fixtures only: a request (or WebSocket) to an origin on the allow-list (the
  preview origin and the listed ones, exact match, no pattern) continues to the
  network and any other is aborted and recorded **as an origin only**, never a
  URL, because the path or query of a URL can hold a key. The shared game origin
  is not on the list: a route fulfils it from `apps/reference-game/dist`. The
  browser-level block stays: Chromium's `--host-resolver-rules` is
  `MAP * ~NOTFOUND` plus an `EXCLUDE` per host of the allow-list. Chromium
  applies the rules to an IP literal too, so a literal is excluded as well, an
  IPv6 one without its brackets. The fake projects' flags are constants and are
  not computed from any variable. A request the test makes itself (the verify
  API read, the environment document) is checked on the same list and refused
  before it is sent, naming the origin only, and follows no redirect, since only
  its first URL is checked.
- **The environment document check** (global setup, and again in each test's
  fixture): the document is fetched as the Wrapper fetches it (no credentials,
  no cache, no redirect, 15 s). `environment` other than `preview`, or `local`
  from a loopback preview origin, stops the run; `playApiBaseUrl` and
  `verifyApiBaseUrl` are read from the document, never derived from the preview
  origin; every origin the browser would reach (the two API bases) must be on
  the allow-list, and `gameOrigins` must list the shared game origin; a failure
  names the check or the origin only. The Wrapper's own rules (its boot rule)
  are not relaxed. A best-effort comparison of the served page's hashed asset
  names with `apps/wrapper/dist` is reported on a mismatch and never fails the
  run; the primary check is that the runner hands the stack and this project the
  same pin.
- **The rows in preview mode** assert properties the contracts promise, read
  from the Snapshots the browser received (in memory, never logged), not vector
  bytes. T-10 and T-11 play Coin Flip rounds until a win (T-10) or a loss (T-11)
  is seen, at most 40; each round's stake is the fourth bet option the Wrapper
  offers, since a payout is floored to the currency's base unit and at the
  smallest one a win can pay back exactly the stake; for every round that ends:
  the Wrapper reached `active`, the heading agrees with the Snapshot, the round
  id shown is the Snapshot's, the verify link is present, and the verify API
  answers 200 with a `status` and a `payout` that agree (as `bigint`); the
  payout line shows `payout.formatted` whenever the payout is present, a payout
  of 0 included, led by "+" when it is above 0 (W-31, W-34). T-12 launches Cash
  or Crash `[3,3,4]`, picks the first tile of row 0 until a pick survives (at
  most 40 rounds), cashes out with the Wrapper's control (W-24), and asserts
  `won`, the payout line, the verify API's agreement, and that nothing is
  offered after the close; the last-surviving-move half is not played against
  the stack. T-12 depends on the stack certifying Cash or Crash `[3,3,4]`. The
  accessibility audit runs on the result state. W-29 is not a row: a helper
  records the `version` of every Snapshot response of a session and, among
  responses that did not overlap another Snapshot response in time, asserts it
  never decreases.
- **The secret scan stays on** in every preview test, over every channel it
  reads, with no weaker needle set. The launch code is registered before the
  navigation, the play token when the `sessions:redeem` response is read, and
  the shaped patterns stay on. The action key is a draw the preview fixtures
  script with **one key per test generated in Node** (`crypto.randomBytes(32)`),
  never the public vector key; tracing must be off (the scripted bytes are an
  init-script argument), and the bytes are never logged, attached, or written.
  The draws after the key's are the seed made before each bet (W-83), public and
  stored by design, so they are scripted too and are not secrets of the scan.
  Every failure message goes through `redactSecrets`; the hook's output, the
  launch URL, the token, and the key are never in a test title, annotation,
  attachment, or the report. A navigation failure is rethrown redacted, since
  Playwright's message names the URL.
- **Tests of the mode itself** are hermetic and run on every change. In
  `e2e/tests/preview-guard/` (run by `pnpm test:e2e`): the variable parser, the
  launch-line validator, the launch hook against absolute-path fixture scripts
  (success, a non-zero exit, a timeout that leaves no child behind, over-long
  output, a sentinel on either stream that appears in no error), the browser
  environment, the allow-list's `--host-resolver-rules`, the bounded loop, the
  version helper, the Snapshot readers, and the config's decisions; and, in the
  Chromium project only, against a loopback test server the test owns,
  `guardPreview` (an allowed origin continues, a disallowed one is refused and
  recorded as an origin with no path or query, WebSockets), the environment
  document check, and the game origin fulfilled by a route. Those tests launch a
  browser of their own with the preview project's flags. The preview specs
  (`e2e/tests/preview/`) are not run by this repository's CI.
  `tools/e2e-preview-*.test.ts` (run by `pnpm test`) assert that the root
  `check` script's closure holds neither preview script, that the config has no
  `preview` project without the marker and refuses it, that the fake projects
  ignore the preview specs and keep their launch options, that no `harness/`
  module and no fake-project spec reaches `preview-support/`, and that every
  preview spec awaits a clean secret scan.
- **The pin** is a full 40-character commit SHA of this repository's `main` (and
  the release version it corresponds to, once one exists); a branch or a tag
  alone is not a pin. It moves only by a backend pull request that reads the
  runbook's **Changes** table. The kit records every rename of a variable,
  change of the hook's contract, and change of an assertion that needs something
  new from the stack. The runbook records the current pin.
- **The numbers:** the per-test timeout is 2 minutes, the run timeout 15
  minutes, the launch hook's 15 s, and the wait for one step of a round 30 s;
  each is one constant (`preview-config.ts`, `launch-hook.ts`,
  `preview-rounds.ts`). The browser's environment names are `PATH`, `HOME`,
  `TMPDIR`, and `LANG`; a name is added only when a runner needs one (the
  runbook's Troubleshooting).
- **The selection** of the preview project's specs is one regular expression
  anchored to the tests directory's absolute path (Playwright matches a string
  `testMatch` or `testIgnore` against the file's absolute path, so a `preview`
  directory in the checkout path would select every spec); the fake projects'
  `testIgnore` is the same expression, and
  `tools/e2e-preview-checkout-path.test.ts` runs Playwright's listing in a copy
  whose path has a `preview` directory to show the selection is the same
  wherever the repository is checked out.

## The player-seed rule set's tests (RFC-009, ADR-015)

- **The fake Play API** answers the rule set from the vendored version 2
  vectors: the harness cannot sign for the engine, so a round's commitment,
  receipt, and reveal are the vectors' (T-67, T-68).
- **The storage scans allow exactly W-85's named evidence keys** in
  `sessionStorage` and still fail on any other key, any other storage, and a
  launch code, play token, or action key in any key, value, console message, or
  request (T-13, T-56, T-64). `t56-earlier-round.spec.ts` asserts the evidence
  exception instead of "no storage". `tools/shared-origin.ts` keeps forbidding
  storage on the verify page (V-36).
- **The size budgets** (the Wrapper's and the verify page's) are measured after
  a change and any rise recorded in `tools/size-budget.ts` and here together, by
  the measured amount.
- **The specs of the rule set** (T-67 to T-69, VT-25): a config round and a book
  round, a bet with no answer, a start resent after a dropped answer, a late
  refusal, a bad commitment, a wrong reveal, a reload mid-round, the session
  ended with an unfinished book start, a new launch in the same tab, a full
  store, and the verify page with and without evidence, with a missing record
  and a differing record.
- Any change to the sync, generate, size-budget, or config-parity tools runs
  `pnpm test:tools`.
