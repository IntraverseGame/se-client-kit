# AGENTS.md

`se-client-kit` is the public TypeScript monorepo for everything the player's
browser runs in SuperEngine, a trustless real-money game engine: the Wrapper
(whose headless `shell` package holds the player's key and signs every action)
and the libraries it is built from. See [README.md](./README.md).

AI knowledge layer: [.ai/README.md](./.ai/README.md).

**This repository is public.** Everything committed here, including issues, pull
requests, and agent output, is world-readable. See
[Public repository](#public-repository).

## Approvals — never stage or commit on your own

**Do not run `git add`, `git commit`, or `git push` without approvals.** A
change is eligible to be staged and committed only after:

1. a **human** has reviewed and approved it, and then
2. the **reviewer agent** ([`.ai/agents/reviewer.md`](./.ai/agents/reviewer.md))
   has approved it.

Even then, stage and commit only when a human asks, and open a pull request
(`gh pr create`) only after a human confirms it. An approval covers the reviewed
diff only; any further edit needs review again (ADR-003).

Merging into `main` is a separate control: `.github/CODEOWNERS` names one code
owner, and the `main` ruleset requires a pull request with a code owner's
approval and every review thread resolved, dismisses stale approvals on a push,
and blocks force-pushes and deletion. It sets no extra approval count and no
required status check, and organization admins and repository admins may bypass
it; a pull request the code owner authors has no other code owner to review it,
so its merge relies on the repository-admin bypass. It does not replace the two
approvals above.

## Parallel work — worktrees

Several agents and people work in this clone at the same time.

- **Look first.** Before starting, run `git worktree list`. If a worktree
  already holds your task's branch, continue there. Changes you did not make
  belong to someone else: leave them and ask.
- **One task, one branch, one worktree**, beside the clone:
  `git worktree add -b <type>/<slug> ../se-client-kit-worktrees/<type>-<slug> origin/main`.
  Work only there; the main checkout stays on `main`. Never edit, reset, or
  clean another worktree.
- **Clean up only when a human asks** (worktree and branch), after the task is
  merged or abandoned. Never delete a branch that has unmerged work on your own.

Procedure:
[`runbook/development/parallel-work.md`](./runbook/development/parallel-work.md).

## Agent workflow

Role agents live in [`.ai/agents/`](./.ai/agents/); how to invoke them per tool:
[`CONTRIBUTING.md`](./CONTRIBUTING.md#using-the-role-agents).

1. **documenter** — PRD → spec/RFC/ADR when behavior is new or changes.
2. **implementer** — code + tests to the spec; `pnpm check`; then **stops**.
3. **Human review** of the diff.
4. **reviewer** — package-boundary, spec, security, and definition-of-done gate
   on the approved diff.
5. Stage/commit — only on a human's request after steps 3 and 4.

On the pull request, on request: **pr-shepherd** — reviews, follows up, and
answers review comments on GitHub under the person's `gh` account. It drafts
first, posts (review, comment, reply, thread resolution) only after a human has
confirmed the exact text, and never submits an approval (ADR-003). Its fixes go
through steps 3 to 5.

## Asking the human

When you are blocked on an open question, a decision still to make, or a gap in
a spec: **ask, do not guess.** Ask through your host's structured-question tool
(Claude Code: `AskUserQuestion`), with concrete options and a recommended one
when a spec, ADR, or the code favors it. With no such tool, or as a subagent
that cannot prompt, put the same questions in chat or in your final report and
stop at the blocker. An answer is not an approval: it never replaces the gates
above. Procedure:
[`.ai/skills/ask-the-human`](./.ai/skills/ask-the-human/SKILL.md).

## Commands

The toolchain is pnpm workspaces, TypeScript, Vite, Vitest, Playwright, oxlint,
oxfmt, stylelint (CSS), tsdown (the packages' `dist/`), tsx (the `tools/`
scripts), changesets (with the GitHub changelog generator), and wireit for task
orchestration and caching (ADR-001). Use these scripts and never an ad-hoc
equivalent; Node and pnpm are pinned in `.node-version` and `packageManager`.

- `pnpm hooks` (once per clone: points git at `.githooks/`, whose `commit-msg`
  hook refuses AI attribution; every worktree of the clone shares the setting)
- `pnpm install --frozen-lockfile` · `pnpm check` (format check, lint,
  typecheck, unit tests, the dependency allow-list, the contracts check, then a
  build, the build-output check, and the Wrapper's size budget)
- `pnpm check:a11y` (the e2e suite's accessibility specs in Chromium: axe,
  keyboard, focus, target size, text spacing, and forced colours over the HUD,
  the verify page, and the signing page; needs a Playwright browser, as
  `pnpm test:e2e` does; CI's `a11y` job runs it, and it is not part of
  `pnpm check`, which the release's `publish` job runs with no browser)
- `pnpm dev:design` (the design system page, `apps/wrapper/dev/`, at
  `http://localhost:5180/dev/`: the shared tokens and the HUD in every state,
  mounted from the real UI modules with the contracts' vectors; serve-only, its
  Vite config refuses a build, so it is never shipped) · `pnpm dev:playground`
  (the game SDK's playground, `apps/wrapper/playground/`: the real Wrapper UI,
  shell bridge, and HUD wiring over a scripted stand-in play session of the
  contracts' vectors (only the Play API and signing faked), framing a studio's
  `localhost` game; RFC-013) · `pnpm build:playground` (its one build, for the
  hosted playground on its own Pages origin, deployed by
  `.github/workflows/pages-playground.yml`; ADR-028)
- `pnpm test` (unit and component) · `pnpm test:e2e` (Playwright, against the
  in-repo fake Play API) · `pnpm test:e2e:preview` (the `preview` project
  against a real stack, for the backend's job; needs the variables of
  [`runbook/preview-e2e.md`](./runbook/preview-e2e.md); never part of
  `pnpm check`) · `pnpm test:examples` (builds the game SDK's examples and runs
  one smoke each, grant, stake, and bet, in the playground; CI's `sdk-e2e` job)
  · `pnpm test:walkthrough` (runs `docs/game-sdk/walkthrough.md` as written in
  the playground, failing past 5 minutes; CI's `sdk-e2e` job); both in Chromium,
  need a Playwright browser, and are never part of `pnpm check`
- `pnpm lint` (oxlint and stylelint; also `pnpm lint:ts` and `pnpm lint:css`) ·
  `pnpm format` (writes) · `pnpm format:check` · `pnpm typecheck` · `pnpm build`
  (tsdown for packages, Vite for the Wrapper, the reference game, and the verify
  page, `tsc` for `pages-proxy`) · `pnpm check:build-output` (inspect every
  `dist/`) · `pnpm check:size-budget` (the Wrapper's release output within its
  size budget)
- `pnpm check:deps` (every `package.json` dependency is on the ADR-001
  allow-list) · `pnpm check:readmes` (every package and app README follows the
  public-README rules) · `pnpm check:contracts` (only tests, the design system
  page, and the SDK playground reach the `contracts` test-only entry, directly
  or through relative imports) · `pnpm changeset` (add release notes) ·
  `pnpm release:dry-run` (the release dry run: changesets on a scratch copy, the
  library tarballs packed and checked, the Wrapper artifact built twice with one
  digest; publishes nothing; not part of `pnpm check`) ·
  `pnpm run contracts:drift` (the lock against the manifest each environment
  serves; the scheduled `contracts-drift` job; reaches the network, so never
  part of `pnpm check`) · `pnpm clean:cache` (forget cached task results)

The scripts, `contracts:drift` aside, are wireit scripts: each declares its
inputs and outputs, and a script whose inputs did not change is skipped from the
cache in `.wireit/`. `pnpm clean:cache && pnpm check` runs everything. See
[CONTRIBUTING.md](./CONTRIBUTING.md#prerequisites-and-quickstart).

## Architecture rules

Enforced by lint import-direction rules (`.oxlintrc.json`, proven by
`tools/import-direction.test.ts`) and CI, and by review.

- **Packages** live under `packages/`, apps under `apps/`. Dependency direction
  is one way: `contracts` (data only, no logic) is a leaf; `snapshot` and
  `play-client` depend on it; `signing` has no kit dependency at run time and
  reads vectors from `contracts` in tests only; `game-sdk-ts` (the game SDK,
  `@intraverse/se-client-game-sdk-ts`, RFC-013) depends on nothing in the kit
  and has no runtime dependency; `shell` depends on `signing`, `snapshot`, and
  `play-client`, on `contracts`' runtime entry for the key-delegation notices
  alone, and on `game-sdk-ts` as a devDependency for types only (its published
  `.d.ts` imports nothing from it); the `wrapper` app depends on `shell`;
  `reference-game` depends on `game-sdk-ts` alone, and the `examples/*` apps
  (private, never published) on `game-sdk-ts` and, for `pixi`, `pixi.js`
  (example-only, ADR-025); the `verify` app depends on `signing` (and may take
  `snapshot`, `play-client`, and `contracts`' runtime entry), never on `shell`;
  the `signing-page` app (the wallet signing page, on its own origin; ADR-012)
  depends on nothing but `signing` and `contracts`' runtime entry, never on
  `shell`, and no package or app imports it; the `pages-proxy` app (the Pages
  sites' API proxy) imports nothing. No cycles; a package never imports an app.
  `contracts` has a runtime entry (schemas, generated types, and the
  key-delegation notices) and a test-only entry (vectors): only tests may import
  the test-only entry (the consumers are the tests of `signing`, `snapshot`, and
  `shell`, the Wrapper's component tests, the verify page's and the signing
  page's unit tests, and the e2e suite: its fake Play API and its replay wallet;
  all development dependencies; the two consumers that are not tests are the
  Wrapper's dev pages: the design system page, `apps/wrapper/dev/`, served by
  `pnpm dev:design` and never built (decided by the human, 2026-12-11), and the
  game SDK's playground, `apps/wrapper/playground/`, served by
  `pnpm dev:playground` (decided by the human, 2026-12-17), whose one build,
  `pnpm build:playground`, writes `apps/wrapper/playground/dist/` for its own
  Pages origin and is the only output allowed to hold the vectors
  ([ADR-028](./decisions/ADR-028-the-hosted-sdk-playground.md)); no vector may
  reach any other bundle or a published tarball; `pnpm check:contracts` also
  fails a non-test source file that reaches the test-only entry through any
  chain of relative imports. A new package must pass the checks in
  [`add-a-package`](./.ai/skills/add-a-package/SKILL.md).
- **The signing page is the only code that talks to a wallet**, on its own
  origin, through its wallet port's allow-list; the Wrapper has no wallet code
  and never holds a wallet connection
  ([specs/signing-page.md](./specs/signing-page.md)).
- **The shell is the only code that touches a credential** (the action key and
  the play token). The UI receives use cases and read-only state, never a
  secret.
- **A Snapshot is untrusted until validated.** `play-client` returns it as
  `unknown`; only the `snapshot` validator turns it into a typed value.
- Strict TypeScript (`strict`, no implicit `any`); no `any` and no `@ts-ignore`
  / `@ts-expect-error` without a reason on the same line.
- Prefer `type` over `interface`: `interface` only when a class `implements` it,
  or for declaration merging (global or module augmentation), with a
  lint-disable comment that names the rule and gives the reason on the same
  line; extension is an intersection (`type B = A & { ... }`).
- Prefer arrow functions over `function`, exported ones included: write
  `export const f = (a: number): number => { ... };`, not
  `export function f(a: number): number { ... }`. `function` stays only where an
  arrow cannot do the job: a generator (written as
  `const g = function* (): Generator<T> { ... }`), a function that needs its own
  `this` or `arguments`, and overloads. oxlint (`func-style`,
  `prefer-arrow-callback`) enforces it; a reason goes on any disable comment.
- Named exports only in libraries; no default exports (ADR-001).
- `index.ts` is only a package's or an app's entry point (`src/index.ts`) and
  holds only re-exports (`export { ... } from "...";`): no import, declaration,
  or logic. Internal directories have no `index.ts`; name the module after what
  it holds. `tools/index-files.test.ts` enforces it.
- Imports of another package go through its public entry point (`package.json`
  `exports`), never its internals (ADR-001).
- Public packages are tree-shakeable ESM with no import-time side effects
  (ADR-001).
- Standard platform APIs first (`fetch`, Web Crypto where it fits, Web Locks).
- Never edit generated files (typed clients, generated types); regenerate.

## Design work

Any change to what a player sees (the Wrapper's HUD, the verify page, the
signing page) is design work, and uses the two vendored design skills (decided
by the human, 2026-12-11;
[ADR-003](./decisions/ADR-003-agent-workflow-and-approvals.md), decision 8):

- **New UI, or a surface reshaped:**
  [`frontend-design`](./.ai/skills/frontend-design/SKILL.md) — ground the design
  in the subject (a trustless real-money game: the player's money, the proof
  that the round was fair), plan the tokens and the layout, review the plan
  against the brief, then build.
- **Polish or audit of an existing surface:**
  [`unslop`](./.ai/skills/unslop/SKILL.md) — the audit and the direction go to
  the human first; edit only after the answer.

The kit's rules win where a skill differs: the specs (the shared tokens and
palette of [the design tokens](./specs/client-kit/the-design-tokens.md), the
bar's fixed composition of W-57), the Non-Negotiables (money never a JS
`number`, no persistent storage), no web font, image, or script from another
origin, no new dependency without an ADR, and `pnpm check:a11y` green. The
skills' image generation, live-site snapshot, and story-video steps do not apply
here. Judge the rendered result, not the code: `pnpm dev:design` shows every HUD
state at 1280, 1024, 768, and 360 CSS pixels.

## Non-Negotiables

**Code**

- **Secrets stay in memory.** Never log, serialize, or persist the action key,
  the play token, or anything derived from them beyond the session. The
  redacting types and logger of the shell are the only way to log near them. No
  secrets, keys, tokens, or connection strings in code, tests, fixtures, issues,
  or comments. The public development keys the vectors were signed with are
  public by design and are the only exception: they may appear only in
  `packages/signing/src/fixtures/keys.ts` and in the vendored `signed-action/`
  vectors in `packages/contracts` (`src/vectors/snapshot/signed-action/`), which
  embed the same public test key (anvil account 3, test-only, never funded) and
  cannot be edited; `keys.ts` also holds the secp256k1 secret keys 1 and 2, the
  signers of the `player-start/v1` vectors, public by construction (decided
  2026-12-02); key 1 (`START_ACTION_KEY`, also the signer of the
  `player-start/v2` vectors) may also appear in
  `e2e/tests/harness/player-seed-play.ts`, because e2e cannot import `signing`
  and the vectors name only its address. The e2e suite and the `shell` package's
  unit tests may pass the signed-action vector's test key to their seeded random
  stub, read from `contracts`' test-only entry at run time, and never copy it
  into a file. The one exception to "nothing persists" is the **evidence** of a
  player-seeded start
  ([ADR-015](decisions/ADR-015-the-player-seeded-start-in-the-kit.md), W-85):
  both seed parts, the engine's commitment, the player's signed start, the
  engine's receipt, the round id, the game kind, and the round secret `s` only
  after the engine revealed it, only in the tab's `sessionStorage` under the
  keys `se.evidence.v1.*` and `se.evidence.index.v1`, behind the shell's port.
  The action key, the play token, and anything derived from them never enter it;
  `localStorage`, cookies, and IndexedDB stay forbidden.
- **Money amounts are strings or `bigint`, never JS `number`**, at every
  boundary and in every type. Arithmetic on amounts uses `bigint` in base units.
  A decimal value (a rate, a fee) is never a ledger amount; converting one to
  base units uses an explicit, specified rounding mode.
- **No new runtime dependency without an ADR.** The runtime dependencies of
  published packages are an allow-list kept in the kit's ADRs; a new development
  tool needs a recorded decision too. Dependency lifecycle scripts are off by
  default; only an explicit allow-list may run one.
- **Contracts are documents, never code.** The Play API document, the Snapshot
  schema and vectors, the signing vectors, the public vector bundle of the
  SuperEngine fairness kernel, kernelVersion 1 (its sets `kernel/public/v1/*`),
  the key-delegation contract `key-delegation/v1` (its notices and their
  vectors), the signed start's vectors `player-start/v1`, and the player-seeded
  start's: the Snapshot schema `se.snapshot/2` and its vectors,
  `round-commitment/v1`, and `player-start/v2` (its vectors and their receipt
  vectors), are copied into the `contracts` package, not imported from another
  repository. Each copy is pinned in a lock file with its source commit and a
  content hash. No git submodules.
- **Vectors are append-only.** A released version's vector files are never
  edited; a vendored vector file records the source commit it came from.
- Never write to `localStorage`, cookies, or any persistent storage from the
  Wrapper unless a spec says so (a key never persists past the session; the
  evidence store's named `sessionStorage` keys are the one case, ADR-015).
- Never edit generated files; regenerate.

**Tests and specs**

- New behavior needs tests; tests are deterministic and hermetic (no real
  network, no real clock, no secrets). Inject time and randomness. The one
  exception is the preview-stack end-to-end run (T-10 to T-12), which is owned
  by the backend repository's job and is never part of `pnpm check`.
- Spec-Driven Development: implement to `specs/`; update the spec in the same
  change.
- Never weaken a test, a vector assertion, or a lint rule to go green.

**Process**

- The mandatory actions below run in every non-trivial PR.
- No staging or committing without human + reviewer-agent approval (above).
- One logical change per PR; no secrets; no new dependency without an ADR.
- **No AI attribution.** Commits, pull requests, issues, review comments, code,
  and docs name no AI model or agent as an author: no co-author trailer, no
  "Generated with" line, no agent footer. The `commit-msg` hook refuses one in a
  commit message; install it once per clone with `pnpm hooks`, and never bypass
  it (`--no-verify`) to get an attribution through. Existing history is not
  rewritten (ADR-003).

## Public repository

The kit is public so that anyone can read exactly what holds the player's key.
What is published cannot be taken back once cloned, forked, or cached. Never
add, in any file, commit, issue, pull request, log, or agent output:

- credentials, tokens, private keys (other than the public development keys the
  vectors were signed with, in `packages/signing/src/fixtures/keys.ts` and in
  the vendored `signed-action/` vectors of `packages/contracts`, which embed the
  same public test key and cannot be edited; the e2e suite and the `shell`
  package's unit tests may pass that test key to their seeded random stub, read
  from `contracts`' test-only entry at run time, and never copy it into a file;
  secp256k1 secret key 1 may also appear in
  `e2e/tests/harness/player-seed-play.ts`), connection strings, npm or deploy
  credentials;
- internal hostnames or URLs, dashboard links, cloud account or resource
  identifiers;
- unpublished backend internals: only the player-facing contracts (the Play API
  document at `/play/v1`, the Snapshot schema bundle, the signed-action
  specification, the signing vectors, the public vector bundle of the
  SuperEngine fairness kernel, kernelVersion 1, its sets `kernel/public/v1/*`,
  the key-delegation contract `key-delegation/v1`, its notices and their
  vectors, the signed start's vectors `player-start/v1`, and the player-seeded
  start's: the Snapshot schema `se.snapshot/2` and its vectors,
  `round-commitment/v1`, and `player-start/v2`) are shared, and only as copies;
- personal data, or the names, emails, or handles of people unless they are
  already public as maintainers or authors;
- attribution to an AI model or agent (a co-author trailer, a "Generated with"
  line, an agent footer; see [Non-Negotiables](#non-negotiables));
- unreleased security findings (use [SECURITY.md](./SECURITY.md)).

When unsure, leave it out and ask. Every file copied from a private source is
reviewed before it is merged. Reference backend-owned contracts by name only.

## Spec-Driven Development (mandatory)

Specs in `specs/` are the source of truth for behavior and contracts.
Implementation must follow the specs, and specs must be updated in the same
change when behavior changes. The process (rough PRD → spec/RFC → ADR →
implementation → drift sync → review) is canonical in
[`CONTRIBUTING.md`](./CONTRIBUTING.md#development-flow). Mandatory actions for
every non-trivial change:

1. **Spec Drift Synchronization** — reconcile code ↔ specs before merge (skill:
   `.ai/skills/spec-drift-sync`).
2. **Create/Update memories** in `.ai/memories/` when architecture, conventions,
   testing, or operations change; resolve `.ai/memories/working/` entries tied
   to the branch (promote durable parts, delete the file).
3. **Create/Update specs/RFCs** — new behavior updates a spec; proposals go to
   `rfcs/active/`; accepted decisions become ADRs in `decisions/`.
4. **Create/Update and sync runbooks** in `runbook/`.
5. **Telemetry docs, where applicable** — the Wrapper emits no telemetry unless
   a spec says so; anything that emits logs, metrics, or events is documented in
   its spec, with what is and is not allowed in them (never a secret).

## Knowledge maintenance

| If you change...                                    | Review...                                                                                                |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| a new feature / PRD                                 | `CONTRIBUTING.md` flow, `specs/`, `rfcs/`, `decisions/`                                                  |
| package structure or dependency direction           | `.ai/memories/architecture.md`, the packages' spec, lint import rules                                    |
| a package's public API                              | its spec, its tests, changesets, `.ai/memories/architecture.md`                                          |
| a contract copy (the `contracts` package)           | the lock file, vectors and tests that use it, the spec that names it                                     |
| signing or key handling                             | the signing spec, vectors, `.ai/memories/conventions.md`, `SECURITY.md` if the reporting surface changes |
| tests / test tooling                                | `.ai/memories/testing.md`, the testing section of the kit spec                                           |
| build, CI, release, or supply-chain tooling         | `runbook/`, `.github/`, `.ai/memories/development-workflow.md`, a new ADR if a dependency changes        |
| telemetry or logging                                | its spec; confirm nothing secret can reach a log                                                         |
| agent workflow or adapters                          | `AGENTS.md`, `CONTRIBUTING.md#using-the-role-agents`, `.ai/README.md`, ADR-003                           |
| what a player sees (HUD, verify page, signing page) | [Design work](#design-work), the design tokens spec, `pnpm dev:design`, `pnpm check:a11y`                |

## Precedence and secrets

Explicit developer instructions > code/config > specs > decisions > runbook >
memories > working memories > assumptions. Trust the higher source, fix or flag
the lower one. An unaccepted RFC never overrides accepted knowledge. Never write
credentials, tokens, keys, connection strings, internal hostnames, or dashboard
links; use `<!-- TODO -->` markers.
