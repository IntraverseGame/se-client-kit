# Client kit (`se-client-kit`)

Status: **Draft, for human review.** The repository exists (public, default
branch `main`) and holds this knowledge layer, the toolchain, and the packages
and apps, which are built and tested; nothing is released. The decisions behind
it are [ADR-001](../decisions/ADR-001-toolchain-and-signing.md). The Wrapper's
behavior is [wrapper.md](./wrapper.md).

## Purpose

- `se-client-kit` is one **public** GitHub monorepo (organization
  `IntraverseGame`) that holds **everything the player's browser runs**: the
  Wrapper, as headless shell logic and as UI, and the libraries the shell is
  made of. There is no other frontend repository.
- **Why public.** The player trusts this code with the key that can cash out
  their round. A player, an operator, an auditor, or a game developer must be
  able to read exactly what holds that key, build it, and compare it with what
  is served. Closed code asks for trust; the kit's design asks for a check.
- It is also how the contracts the SuperEngine backend publishes (the Play API,
  the Snapshot, the signing vectors) get a second, independent implementation,
  in a different language, tested against the same vectors.

## Scope

In scope: the repository layout and packages, how each package gets its
contracts, versioning and compatibility, the supply chain, what must never be
public, the tests and CI jobs, and who owns what.

Out of scope: the Wrapper's behavior ([wrapper.md](./wrapper.md)) and the verify
page's ([verify-page.md](./verify-page.md)); the signed-action grammar (the
backend's signed-action spec); the Cloudflare account, the Pages project, its
token, and the DNS, which are created outside this repository (the kit's deploy
job is in scope:
[How the Wrapper reaches the SuperEngine origin](#how-the-wrapper-reaches-the-superengine-origin));
the procedure to release ([runbook](../runbook/client-kit-release.md)).

## Boundary

The kit is a repository of packages and apps. These are its ownership lines.

- **The kit owns:**
  - all browser code: the shell, the UI, the libraries;
  - the `contracts` package (the data vendored from the backend and its lock
    file), and the typed client, the Snapshot validator, and the signing code,
    as implementations of contracts it does not define;
  - the browser e2e suite (its tests; where some of them run is in
    [Testing and CI](./client-kit/testing-and-ci.md));
  - its releases: npm packages and the Wrapper bundle.
- **The SuperEngine backend owns** (the source of truth, in private
  repositories):
  - the Play API contract (an OpenAPI document per surface) and its versioning;
  - the Snapshot schemas `se.snapshot/1` (old rounds, vendored for their
    evidence; the kit starts none) and `se.snapshot/2` (the `player-seed` rule
    set), and their golden vectors;
  - the signed-action spec and its vectors;
  - the key-delegation contract `key-delegation/v1`: its notices and their
    vectors ([RFC-006](../rfcs/archived/RFC-006-wallet-delegated-action-key.md),
    accepted; vendored since slice S2 of #220);
  - the signed start's vectors `player-start/v1` (its `PlayerStart` vectors and
    the engine's receipt vectors;
    [RFC-008](../rfcs/active/RFC-008-signed-start-for-book-rounds.md); vendored
    since its `signing` slice);
  - the player-seeded start's vectors (RFC-009, ADR-015): `round-commitment/v1`,
    `player-start/v2` (its vectors and the engine's receipt vectors), and the
    kernel's `round-seed` file in `kernel/public/v1`; the retirement rule for
    vendored sets is in ADR-015, decision 6;
  - every rule of what the backend accepts, and its error codes;
  - the preview stack the end-to-end tests run against, and the deploy of a
    released Wrapper to the SuperEngine origin.
- **The contracts repository owns** the registry contract and the signing
  vectors file (`test/vectors/signing.json`, generated with `viem`).
- **Neither side imports the other's code.** They share contracts (documents and
  vectors), copied into the kit with a recorded source commit and a content hash
  ([Contracts](./client-kit/how-the-kit-gets-its-contracts.md)). No git
  submodule is used.

## Contract

### Repository layout

```text
se-client-kit/
  packages/
    contracts/      DATA ONLY: the vendored contracts, generated types, the lock file
    signing/        EIP-712 and secp256k1
    snapshot/       validator and render helpers for se.snapshot/2
    play-client/    typed /play/v1 client
    shell/          headless part of the Wrapper
    game-sdk-ts/    the game SDK: the se.controller/1 types and the game-side client (RFC-013)
  apps/
    wrapper/        the Wrapper UI (Vite)
    reference-game/ a minimal sandboxed game for tests and as a sample
    verify/         the verify page (Vite)
    pages-proxy/    the Pages sites' same-origin API proxy (one worker module)
    signing-page/   the wallet signing page, on its own origin (Vite)
  examples/         the game SDK's examples, private, never published (vanilla-ts, pixi, steps-ts)
  docs/game-sdk/    the game SDK's public guides and reference (Markdown)
  e2e/              Playwright suite and the fake Play API
  tools/            repository checks and their tests (allow-list, test-only entry)
  .changeset/       pending release notes
  package.json, pnpm-workspace.yaml, pnpm-lock.yaml, .node-version
  tsconfig.base.json, tsdown.base.ts, .oxlintrc.json, .oxfmtrc.json, stylelint.config.mjs
  .github/          workflows, the setup action, CODEOWNERS, dependabot
```

Every workspace is a pnpm package with wireit scripts (see
[Task orchestration](./client-kit/testing-and-ci.md#task-orchestration-and-caching));
the root `package.json` fans them out. Exactly: the six `packages/*` have
`build` (tsdown) and `typecheck`, and all but `contracts` have `test` (Vitest);
`apps/wrapper` and `apps/reference-game` have `build` (Vite), `typecheck`, and
`test` (Vitest with jsdom); `e2e` (`@intraverse/se-client-e2e`, private) has
`typecheck`, `test` (Playwright, on the release builds of the Wrapper and the
reference game,
[The e2e harness](./client-kit/testing-and-ci.md#the-e2e-harness)), and
`test:preview` (the [preview run](../runbook/preview-e2e.md)), and no `build`;
`apps/verify` (`@intraverse/se-client-verify`, private) has `build` (Vite,
[Verify page](./verify-page.md#build-and-release-v-15-to-v-17)), `typecheck`,
and `test` (Vitest); `apps/pages-proxy` (`@intraverse/se-client-pages-proxy`,
private) has `build` (`tsc`, its one worker module), `typecheck`, and `test`
(Vitest) ([The Pages API proxy](#the-pages-api-proxy)); `apps/signing-page`
(`@intraverse/se-client-signing-page`, private) has `build` (Vite,
[Signing page](./signing-page.md#build-release-and-deploy-sp-14-sp-15)),
`typecheck`, and `test` (Vitest with jsdom). **A package gets a `test` script
with its first real test**, not before: a `test` script that passes with no
tests would be a green check that checks nothing, so `contracts`, which has no
test of its own, has none. The root `test` runs every workspace's `test` but
`e2e`'s (the root `test:e2e` runs that one), the `tools/` tests (`test:tools`),
and `check:readmes`. The pull request that adds a package's first test adds its
`test` script and its entry in the root `test` dependencies.

Directories are `packages/<name>` and `apps/<name>`. The npm names are
`@intraverse/se-client-<name>` (scope `@intraverse`, decided in
[ADR-001](../decisions/ADR-001-toolchain-and-signing.md)); the apps keep the
prefix and are never published. The `intraverse` npm organization is claimed and
owned by the org owners; nothing is published yet, and the packages publish
through npm trusted publishing ([Supply chain](./client-kit/supply-chain.md)).

### Packages

The package table (published name, responsibility, kit and runtime
dependencies), the public-README rules that `pnpm check:readmes` enforces, the
dependency direction, and the lint, code-style, CSS, and tool-script rules. See
[`client-kit/packages.md`](./client-kit/packages.md).

### The `contracts` package

What `contracts` holds (data only), its runtime and test-only entry points, the
pinned source layout, the tarball, the public types, and the three checks that
keep vectors out of every browser bundle and published tarball. See
[`client-kit/the-contracts-package.md`](./client-kit/the-contracts-package.md).

### The `snapshot` package

The `se.snapshot/2` validators, their issues and fail-closed keyword profile,
strictness, the `ValidSnapshotV2` and `ValidPlayProblemV2` narrowing, the amount
readers, and the tests. See
[`client-kit/the-snapshot-package.md`](./client-kit/the-snapshot-package.md).

### The `play-client` request layer

The hand-written request layer under the Play API operations: no kept
credential, the base URL and request options, timeout and cancel, the error
types, the retry classes, the token schedule, idempotency keys, and what is
provisional; then the operations, one function per `operationId` of the vendored
Play API document, and their fake-server tests. See
[`client-kit/the-play-client-request-layer.md`](./client-kit/the-play-client-request-layer.md).

### The `shell` package

The first slice of the headless shell: its public API, the redacting types and
logger, key custody, the signer lock, the transcript state, and what is
provisional. See
[`client-kit/the-shell-package.md`](./client-kit/the-shell-package.md).

### The reference game

The minimal Coin Flip game the e2e suite runs and game developers read, how it
checks every message, and what it shows per status and per reject. Where the
controller protocol's types live is decided: a type-only subpath of `shell`
(`@intraverse/se-client-shell/controller`) until the game SDK,
`@intraverse/se-client-game-sdk-ts`, takes them (RFC-013, ADR-024; the game then
depends on the SDK alone at run time); the lint, the game's build, and
`pnpm check:build-output` enforce that it is type-only. See
[`client-kit/the-reference-game.md`](./client-kit/the-reference-game.md).

### The cryptography

The fixed-type EIP-712 encoder and secp256k1 signing in `signing`: what it
encodes today, key custody in the signer, the `SigningError` codes, the
transcript helper, the action grammar, and the vectors. See
[`client-kit/the-cryptography.md`](./client-kit/the-cryptography.md).

### The design tokens

One look across the Wrapper, the verify page, and the signing page without an
import between them: a shared block of scale tokens held byte for byte in each
stylesheet, one palette every colour token takes its value from, and the
measures of the shared elements. See
[`client-kit/the-design-tokens.md`](./client-kit/the-design-tokens.md).

### How the kit gets its contracts

Vendor now, publish later: which backend documents are copied into `contracts`,
the lock file, and the rules to vendor, verify offline, detect drift, sync
additive changes, and review before publish. See
[`client-kit/how-the-kit-gets-its-contracts.md`](./client-kit/how-the-kit-gets-its-contracts.md),
and for the scheduled comparison with what each environment serves,
[`client-kit/the-contracts-drift-job.md`](./client-kit/the-contracts-drift-job.md).

### Versioning and compatibility

- The kit uses semantic versioning per package, managed by changesets. The
  published packages (`contracts`, `signing`, `snapshot`, `play-client`,
  `shell`, and `game-sdk-ts`) version independently; the Wrapper bundle has its
  own version and a release record. The changelogs are generated by
  `@changesets/changelog-github` (`.changeset/config.json`, repository
  `IntraverseGame/se-client-kit`), which needs a GitHub token only when
  `changeset version` runs in the release job: the `GITHUB_TOKEN` the Actions
  runtime provides to that job with least privilege, never a stored secret and
  never in the repository
  ([release runbook](../runbook/client-kit-release.md#release)).
- **The game SDK** (`@intraverse/se-client-game-sdk-ts`, RFC-013 decisions 116
  and 130) stays on `0.x` until a pilot studio ships a game on it, then goes to
  `1.0.0`. The support promise (each major supported for at least 12 months
  after the next major ships, ADR-026) starts at `1.0.0`; the deprecation policy
  applies on `0.x` already. Its compatibility with Wrapper releases is published
  in `docs/game-sdk/`, and its version gate is
  [W-110](./wrapper/the-game-owned-hud.md).
- **Contract compatibility.** A kit built for `/play/v1` and `se.snapshot/2`
  keeps working through every additive change that stays within the schema it
  was built against; a change that adds a Snapshot field, `status`, or error
  `code` needs a kit release that syncs it (rule 4 of
  [How the kit gets its contracts](./client-kit/how-the-kit-gets-its-contracts.md)).
  A breaking change is a new surface prefix (`/play/v2`) or `se.snapshot/2`,
  served alongside the old one for a deprecation window, and a new **major** of
  the affected kit packages. **One pre-release exception** (decided with
  [OQ-7](./wrapper.md#decided-questions), before any release): `se.snapshot/1`
  made `proofs.createRoundAuth` required on a config Snapshot that carries
  `proofs`, and existing `valid/` and `invalid/` vectors were changed or removed
  with it; the kit vendored that change as is
  ([rule 4](./client-kit/how-the-kit-gets-its-contracts.md)). After the first
  release, `/1` takes additive changes only.
- The kit states what it was built against in `contracts.lock.json` and in each
  release's notes: the Play API prefix, the Snapshot schema id, and the signing
  vector set. A Wrapper release is served only against a matching backend
  contract
  ([release runbook](../runbook/client-kit-release.md#verify-before-and-after)).
- The release cadence is independent of the backend's: the kit can ship a UI fix
  without a backend release, and the backend can ship an additive change that
  stays within the synced schema without a kit release.

### Supply chain

Lockfile and install policy, the runtime-dependency allow-list, the pinned
toolchain, provenance, credentials, bundling, the reproducible build, and the
vulnerability and license checks. See
[`client-kit/supply-chain.md`](./client-kit/supply-chain.md).

### How the Wrapper reaches the SuperEngine origin

The Wrapper must be served from the SuperEngine origin and from nowhere else: it
is SuperEngine code whose shell holds the player's key, and the game runs on
another origin.

1. The release workflow builds the Wrapper and publishes a **release bundle**:
   hashed static files, an integrity manifest (SHA-256 per file, from which
   Subresource Integrity attributes are generated), the attestation, and a
   headers file with the recommended `Content-Security-Policy` (no
   `unsafe-inline`, no `unsafe-eval`, `connect-src` limited to the SE origin and
   the Play origin, `frame-src` the game origins),
   `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`, a
   `Permissions-Policy`, `Strict-Transport-Security: max-age=31536000` (no
   `includeSubDomains` and no preload: the zone is shared with the operator
   team, so each SuperEngine origin sends its own), and
   `Cross-Origin-Opener-Policy: same-origin-allow-popups` (it isolates the
   Wrapper when it is the top page, on a standalone launch, and keeps the
   signing window it opens; `same-origin` would cut that window's opener, W-49g;
   a framed Wrapper's is ignored). The bundle carries the verify page under
   `verify/` and the signing page under `signer/`
   ([Signing page](./signing-page.md), SP-14). The bundle is one file,
   `se-client-wrapper-<version>.tar` (a deterministic tar of the build output),
   identified by its **digest**, `sha256:` and the SHA-256 of that file; the
   release dry run requires two builds of the same commit to give the same
   digest ([Supply chain](./client-kit/supply-chain.md), Reproducible build). A
   published release attaches the tar and its `.sha256` to a GitHub release (tag
   `@intraverse/se-client-wrapper@<version>`), the released Wrapper's durable
   home; its build-provenance attestation, of the tar's digest, is stored on the
   repository and in the public Sigstore transparency log
   ([ADR-005](../decisions/ADR-005-release-attestation-and-artifact-upload.md);
   [Supply chain](./client-kit/supply-chain.md), Provenance).
2. This repository's CI **deploys `main` to Cloudflare Pages**
   ([ADR-008](../decisions/ADR-008-pages-deploy-with-wrangler.md), which
   supersedes ADR-001 decision 9; `.github/workflows/pages.yml`), to four
   staging projects on four hostnames: the Wrapper's, the verifier's, the
   reference game's (at its own origin, on another registrable domain than the
   Wrapper's, W-37; see [The game's site](#the-games-site)), and the signing
   page's (at its own origin, with no custom domain, on another registrable
   domain than the Wrapper's; see
   [The signing page's site](#the-signing-pages-site)), the last only when its
   origin is configured (`PAGES_SIGNER_ORIGIN`). **Every push to `main` deploys
   staging**, with no switch (no repository variable gates a job; the human,
   2026-10-27). **Production**
   ([ADR-009](../decisions/ADR-009-production-pages-deploy-trigger-and-source.md);
   `.github/workflows/pages-prod.yml`): the release workflow runs
   `changesets/action` on every push to `main`; with pending changesets it opens
   or updates the bump pull request, and on the push that merges it, it
   publishes and creates a tag and a GitHub release per released package. In the
   same run, separate jobs attest the Wrapper tar, attach it and its `.sha256`
   to the Wrapper's release, and deploy production (no reference game:
   production frames the real game origins; the signing page's site, the
   production project (the `pages-prod` secret `PAGES_SIGNER_PROJECT`), only
   when production's `PAGES_SIGNER_ORIGIN` is set): a job with no secret
   downloads the tar by tag, checks its digest, and runs `gh attestation verify`
   against the tag's commit; the proxy worker is built with `tsc` at the tag's
   commit; the configuration is built in the environment `pages-prod-config`,
   which holds no deploy credential, in production mode (below); and the deploy
   job (`pages-prod`, no required reviewer for a release's own deploy, alone in
   the concurrency group `pages-prod`) refuses any other digest. Production's
   signing page project name is the `pages-prod` secret `PAGES_SIGNER_PROJECT`,
   beside the two others, and is required only with `PAGES_SIGNER_ORIGIN`.
   **Before it publishes**, the release checks production's settings
   (`.github/workflows/pages-prod-check.yml`, which the `publish` job needs;
   ADR-009, amendment notes of 2026-11-17 and 2026-11-21): the same production
   configuration build in the same environment at the release commit, followed
   by the deploy's own headers step on the documents (which also refuses a
   `_headers` line over the Pages limit of 2,000 characters), and, in
   `pages-prod` with no repository code, the deploy's own settings step (the
   token, the account id, and the two project names set, the names Pages project
   names, and different; and, when production names a signing page,
   `PAGES_SIGNER_PROJECT` set, a Pages project name, and different from the
   other two). The settings check runs after the configuration check
   (`deploy-check` needs `config-check`, whose one output is the digest of the
   signing page's document, empty without one), so a missing
   `PAGES_SIGNER_PROJECT` stops the release too. A missing or refused production
   value stops the release before anything reaches npm. A person can redeploy a
   released tag by dispatching the same workflow, which refuses while a release
   run is not completed, a prerelease tag, a tag that is not a published
   release, and a tag older than the latest published release (a roll back is a
   Pages rollback), and whose deploy refuses a tar whose version is not the
   tag's (ADR-009, amendment note of 2026-11-30); a required reviewer on
   `pages-prod` is a required setting, the human gate of a dispatch. Production
   cannot deploy before the publish path is on (#154). Staging:
   - A build job with a read-only token and no secret builds the Wrapper
     artifact twice (the release dry run) and requires one digest, makes the
     reference game's artifact from the dry run's two builds and requires one
     digest, and builds the [API proxy](#the-pages-api-proxy) worker with `tsc`.
   - A config job, in the same environment, referencing only its configuration
     secrets and never the token, builds and validates the
     [sites' configuration documents](#the-pages-sites-configuration), the
     signing page's with `apps/signing-page/config-check-cli.ts` on the written
     document (no app may import the page, so its own validator runs there). It
     runs repository code in the environment that holds the token: accepted for
     staging only (ADR-008, Risks accepted); production builds its configuration
     in a separate environment with no deploy credential. It uploads the
     documents **encrypted** (`openssl enc`, AES-256-CBC, PBKDF2) with
     `PAGES_CONFIG_KEY`, a secret of the environment of exactly 64 lowercase
     hexadecimal characters (`openssl rand -hex 32`), never in the clear (an
     Actions artifact of this public repository can be downloaded by anyone),
     and outputs the digests of the encrypted files.
   - A deploy job that runs no repository script downloads all of them, refuses
     any whose SHA-256 is not its job's digest, decrypts the configuration
     documents with its own copy of the key (a JSON object is required), and
     lays out the sites from the unchanged artifacts. The Wrapper's site is the
     Wrapper artifact: the Wrapper at `/`, and its copy of the verify page at
     `/verify/`. The verifier's site is the artifact's `verify/` directory plus
     a copy of its page at the root (the page's files are referenced under
     `/verify/`, its build base, and Pages serves the root page for every path
     that is not a file). The game's site is the reference game's artifact,
     unchanged. The signing page's site is the artifact's `signer/` directory
     plus a copy of its page at the root, as the verifier's is; the Wrapper's
     and the verifier's sites leave `signer/` out, and the deploy refuses an
     upload of either that holds it (SP-15). Before any upload, the layout step
     also refuses a Wrapper document that names `signingPageOrigin` with no
     signing page document, and a signing page document with a Wrapper document
     that names none (SP-15; decided by the human, 2026-11-21).

   The Wrapper's and the verifier's sites also get the proxy as their
   `_worker.js`, their own `environment-config.json`, and a `_routes.json` that
   sends only their API paths to the proxy; every site gets its `_headers`
   (below). The signing page's site gets its own `environment-config.json` and
   its `_headers`, and no proxy, `_routes.json`, or `_redirects`
   ([The signing page's site](#the-signing-pages-site)). The job uploads each
   site, unbundled, with the `wrangler` the lockfile pins, and logs every
   digest. A released version keeps its tag, digest, and attestation (step 1);
   Pages serves `main`.

3. The **deploy credential** (a Cloudflare API token scoped to Pages) exists
   only as a secret of the protected GitHub environment `pages-stage`,
   restricted to `main`, and is used by the deploy step alone; it is never in a
   file or a log. The account id, the four Pages project names
   (`PAGES_WRAPPER_PROJECT`, `PAGES_VERIFIER_PROJECT`, `PAGES_GAME_PROJECT`, and
   `PAGES_SIGNER_PROJECT`, the last only with a signing page, each a lowercase
   Pages project name, all different; a missing one fails the deploy first, by
   name), the configuration key `PAGES_CONFIG_KEY`, the site origins, and the
   origin lists are secrets of the same environment (deployment configuration;
   the logs mask them as incidental hygiene, not as a control, and a site origin
   is not confidential: ADR-008, amendment note of 2026-12-01). The environments
   `pages-stage`, `pages-prod-config`, `pages-prod`, and `release` are
   restricted to `main`, a required setting. The API's origin is a variable of
   each Pages project, never in this repository or CI. No hostname and no Pages
   project name is written in this repository.
4. A rollback is a Pages rollback to an earlier deployment, per project
   ([runbook](../runbook/client-kit-release.md#deploy-to-cloudflare-pages)). The
   Wrapper's and the signing page's projects are rolled back together, to
   deployments of the same release, so the Wrapper's `signingPageOrigin` never
   names a signing page of another release (SP-15). The next push to `main`
   deploys again; to hold a rollback, the workflow is disabled until the fix is
   merged.

#### The Pages API proxy

The two sites' hostnames are not the API's, and the API sends no CORS headers.
Each site reaches the API through its own origin instead: a Cloudflare Pages
advanced-mode worker (`apps/pages-proxy`, one module with no import and no
dependency, emitted by `tsc`) deployed as the site's `_worker.js`. It is on the
path of every signed action.

- **Routes.** The site's `_routes.json` sends only the API paths its pages call
  to the worker: `/play/v1/*` and `/verify/v1/*` on the Wrapper's site (the
  Wrapper and its copy of the verify page), `/verify/v1/*` on the verifier's.
  Every other path is a static asset of the site, with its `_headers`.
- **The site's prefixes.** The worker forwards a request only when its path (as
  `URL` normalizes it, so a dot segment cannot leave the prefix) starts with one
  of the site's prefixes: the Pages project's variable `SE_API_PATH_PREFIXES`, a
  whitespace-separated list of `/play/v1/` and `/verify/v1/` (the Wrapper's site
  both, the verifier's `/verify/v1/` only). A missing or empty list, or one with
  any other entry, is a 502 for every API path. Any other path goes to the
  static assets. `/operator/v1/*` is never forwarded: no page calls it (the
  launch code is redeemed with `POST /play/v1/sessions:redeem`).
- **Methods.** Only `GET` and `POST` (the two methods the Play API and the
  verify API use; the APIs are same-origin, so there is no preflight) are
  forwarded. Any other method under an API prefix is answered 405 with
  `Allow: GET, POST`, no body, and never forwarded. A static path keeps its
  assets' own handling of every method.
- **Refused paths.** A path that holds `%2f`, `%5c`, `%2e`, `%25`, or `%3b` (in
  any case), a raw `;`, an empty segment (`//`), or, under an API prefix, a
  trailing `/`, is answered 400 with no body and never forwarded. (A runtime
  that resolves `%2e%2e` before the worker sees the path leaves a path outside
  the prefixes, which goes to the static assets: it is never forwarded either.)
  The query is not looked at.
- **Pass-through.** The method, the path, the query, and the body are forwarded
  unchanged to the upstream origin. The body is the incoming stream, never read,
  parsed, or re-encoded, so a signed action arrives byte for byte. A redirect is
  never followed. The upstream request asks for no caching
  (`cache: "no-store"`).
- **Request headers** (an allow-list). Only `Accept`, `Accept-Language`,
  `Authorization`, and `Content-Type` are forwarded, unchanged: they are the
  ones the Play API and the verify API read (the idempotency key travels in the
  request body, not a header). Every other header is dropped, so `Host`, the
  incoming `CF-Connecting-IP` (Cloudflare sets its own on the forwarded
  request), `Cookie` (the parent domain's cookies would otherwise reach the API;
  the pages never send or need one), `Origin`, the hop-by-hop headers,
  `Forwarded` and the other client-address, host, scheme, port, path, and method
  headers, and any header a client or an extension adds never reach the API.
- **The client IP.** The proxy forwards the client IP in `X-Forwarded-For`: it
  is set from the incoming `CF-Connecting-IP` alone (any incoming
  `X-Forwarded-For`, which the client could have written, is dropped), and
  absent when there is none. The header is trustworthy only if the upstream
  authenticates the proxy; without that, any client can send its own.
- **The answer.** The answer is built from the upstream's status, status text,
  and body, and only these upstream headers: `Content-Type`, `Content-Length`,
  `Cache-Control`, `ETag`, `Retry-After`, `Date` (the Play client reads its
  clock offset from it), and `Vary`. `Location`, `Server`, `Via`, `Link`,
  `Clear-Site-Data`, every CORS header, every `Set-Cookie`, and any other header
  are never returned.
  `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; sandbox`
  and `X-Content-Type-Options: nosniff` are set on every answer. An answer to a
  request that is not a `GET` carries `Cache-Control: no-store`, replacing the
  upstream's; a `GET`'s keeps the upstream's `Cache-Control` as it is (the
  verify API's `public, max-age=3600` for a closed round, `no-cache` otherwise),
  and none is added.
- **A redirect** from the upstream (any 3xx) is never returned to the page: the
  answer is a 502 with no body, and no `Location` leaves the proxy.
- **The upstream.** The origin is the Pages project's production variable
  `SE_API_UPSTREAM_ORIGIN`, exactly an `https` origin (no path, query,
  credentials, or trailing slash), set in each project and never in this
  repository or CI. When it is missing or malformed, when the upstream cannot be
  reached, or when reading a static asset fails, the answer is a 502 with no
  body and no detail.
- **Its own answers** (400, 405, 502) carry the same two security headers and
  `Cache-Control: no-store`.
- **It logs nothing** and emits no telemetry.

With the proxy, the APIs are same-origin: `'self'` in each page's `connect-src`
covers them.

#### The Pages sites' configuration

Each site serves its own environment configuration document
([wrapper.md](./wrapper.md#configuration), and the verify page's V-3),
`environment-config.json` next to its page, written by the deploy; the
artifact's bytes and digest are unchanged. The config job builds them from the
`pages-stage` secrets (`PAGES_WRAPPER_ORIGIN`, `PAGES_VERIFIER_ORIGIN`,
`PAGES_CHAIN_PINS`, `PAGES_GAME_ORIGINS`, `PAGES_OPERATOR_ORIGINS`, and the two
optional ones of the wallet delegation, `PAGES_SIGNER_ORIGIN` and
`PAGES_ACCEPT_PENDING_NOTICES`, and the optional ones of the game SDK,
`PAGES_GAME_SDK`, `PAGES_GAME_SDK_DENY_ORIGINS`, and `PAGES_STEPS_AUTOPLAY`,
below) with `apps/wrapper/pages-config.ts` (with `pages-earlier-pins.ts`), and
validates each with its own page's validator for its site's origin (the
Wrapper's and the verifier's with the Wrapper's, the verifier's without
`earlierPins`, below; the signing page's with the signing page's, SP-3); any
issue fails the job, naming an input or a field, never a value.

**The tool's own rules** (`apps/wrapper/pages-config-rules.ts`; ADR-009,
amendment note of 2026-11-17), beyond the validator's, so that a configuration
job refuses what its deploy would refuse later:

- **In both modes**, every origin the deploy's headers step reads from the
  Wrapper's document must match that step's `origin` pattern (code
  `not-https-origin`): `https`, lowercase dot-separated labels of letters,
  digits, and inner `-`, and an optional port of up to five digits. It holds for
  each game and operator origin, the Wrapper's origin, and the origin of the
  verifier's `recordEndpoint` URL (its scheme and authority, as the step takes
  it). The validator accepts some origins the step refuses (a host with an
  uppercase letter, an `_`, a bracketed IPv6 host, `http` on a loopback host);
  the tool refuses them all, on staging as in production. The pattern is the
  step's, character for character, and a test runs the step's own script on the
  same values to hold the two to one verdict
  (`tools/pages-config-origins.test.ts`).
- **In production mode** (`pages-config-cli.ts --production`, from the
  `pages-prod-config` secrets, the same names as staging's), `environment` must
  also be `production` (code `not-production`, at `PAGES_CHAIN_PINS`'
  `environment`), so a staging-like `preview` or `local` document never reaches
  production. Staging runs as `preview`, without the flag.

An issue names the input and the field (a list entry by its index) with the
code, never a value.

- `PAGES_CHAIN_PINS` holds the pins only (`environment`, `runtimeSigner`,
  `registryDomain`, and the optional `demoSigner`, `drawRegistryDomain`,
  `earlierPins`, and `recordEndpoint`; `CHAIN_PIN_FIELDS` in
  `apps/wrapper/pages-config.ts`). A field of the removed chain reads
  (`entropyChainKind`, `entropyChainId`, `minRpcQuorum`, `tipLagMargin`) fails
  the job (`field ... is not a chain pin`).
- `demoSigner` (ADR-021), when set, goes into both documents right after
  `runtimeSigner`, under the validators' rule for it (a non-zero address; a
  malformed one fails the job as `invalid-signer` at `demoSigner`, for each
  site). It is never a field of an `earlierPins` entry: an entry that carries
  one is not a pair and fails the job. Unset, the documents are what they are
  without it.
- `drawRegistryDomain` (W-75, RFC-008), when set, goes into both documents right
  after `registryDomain`, under the validators' rule for it (`chainId` an
  integer from 1 to 2^53 - 1, `verifyingContract` a non-zero address; a
  malformed one fails the job as `invalid-domain` at `drawRegistryDomain`, for
  each site). Unset, the documents are what they are without it.
- `earlierPins`, a list of `{ registryDomain, runtimeSigner }` pairs
  ([verify page](./verify-page.md), V-3b), goes into the verifier's document
  only, as its last field, since the Wrapper's validator refuses it. An absent
  or empty list writes no field, so the document is what it is without one. Each
  entry is exactly a pair, optionally with a `drawRegistryDomain` of exactly
  `{ chainId, verifyingContract }`, its values under the Wrapper's validator in
  the current pair's place; an entry that is the current pair (its draw domain
  included: the same one, or none on both), or that repeats another (addresses
  compared without case), fails the job. The current pair is refused because it
  is the mark of a half-done edit: the outgoing pair appended while the current
  pins were left unchanged. An issue names the entry by its index and, for a
  malformed signer or domain, that schema field; never a value, or a field name
  the entry supplies.
- `playApiBaseUrl` is the Wrapper's origin plus `/play/v1` in both documents;
  `verifyApiBaseUrl` is each site's own origin plus `/verify/v1` (its own
  proxy); `verifyBaseUrl` is the verifier's origin plus `/verify` in both, so
  the Wrapper's verify link opens `<verifier origin>/verify/rounds/{roundId}` on
  the verifier's site.
- The same documents feed the sites' policies: the deploy reads the Play origin
  (the Wrapper's own), the game origins, and the operator origins for `_headers`
  from the Wrapper's document, and the record endpoint's origin from the
  verifier's, so the policy and the configuration cannot disagree.
- **The wallet delegation's documents come from one input** (SP-15). With
  `PAGES_SIGNER_ORIGIN` set (an `https` origin of the headers step's pattern,
  `not-https-origin` otherwise, and not one of the other sites' origins,
  `overlapping-origins`): the Wrapper's document gets `signingPageOrigin` (that
  origin) and, when `PAGES_ACCEPT_PENDING_NOTICES` is `true`,
  `acceptPendingNotices: true` (with the input unset the field is not written,
  and absent reads as `false`, as the job writes `earlierPins` and `autoplay`
  only when they hold something; any other value of the input fails the job,
  `PAGES_ACCEPT_PENDING_NOTICES: neither unset nor true`, with or without the
  origin; an empty value is unset); the verifier's document gets neither (the
  verify page does not use them); and the job builds a third document, the
  signing page's `environment-config.json`: `environment` (`PAGES_CHAIN_PINS`'
  `environment`), `wrapperOrigins` (`[PAGES_WRAPPER_ORIGIN]`, the Wrapper's site
  alone), and `acceptPendingNotices` exactly as the Wrapper's document has it,
  validated by the signing page's validator for its own origin
  (`apps/signing-page/config-check-cli.ts`, which the job runs on the written
  document: an issue names its field and code, never a value). Without
  `PAGES_SIGNER_ORIGIN`, none of the three is written, the job builds no third
  document, and the deploy uploads no signing page site, so the environment
  offers no delegation (W-62); `PAGES_ACCEPT_PENDING_NOTICES` alone changes
  nothing. Production mode refuses `PAGES_ACCEPT_PENDING_NOTICES` set to `true`,
  with or without `PAGES_SIGNER_ORIGIN` (the validators'
  `pending-notices-in-production`; decided by the human, 2026-11-21), so
  production never offers a `pending` notice. The values are set in the
  deployment's configuration, never written in this repository; the release
  runbook says when to set them
  ([Turning on the wallet delegation](../runbook/client-kit-release.md#turning-on-the-wallet-delegation)).

The Wrapper's build produces these files itself (`apps/wrapper`,
`release-integrity.ts` and `release-headers.ts`), and fails closed if the page
would need a looser policy:

- the page's `<script src>` and `<link href>` carry `integrity="sha256-..."`; an
  inline script, an inline style or `style` attribute, an event-handler
  attribute, or a reference outside the bundle refuses the build;
- the Wrapper's JavaScript is one file: a module script with its own SRI, and no
  `<link rel="modulepreload">`. It is not split into chunks because an `import`
  carries no integrity of its own: in Firefox and WebKit the entry's `import` of
  a split chunk fetches it again without the integrity of the chunk's own script
  tag, so a chunk with changed bytes would run. Only Chromium holds the `import`
  to that tag's SRI, and `modulepreload` and import-map integrity do not reach
  Safari 16, which the build targets (decided by the human, 2026-12-11). A
  `crypto` chunk split out of the entry (#391) was reverted before any release;
- the page carries the environment-independent part of the policy in a `<meta>`
  element
  (`script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; require-trusted-types-for 'script'; trusted-types 'none'`),
  so it holds even where a header is missing;
- `headers.json` holds the recommended headers by path pattern: `/*` for the
  Wrapper's, `/verify/*` for the verify page's ([verify page](./verify-page.md),
  V-16 and Security), and `/signer/*` for the signing page's
  ([signing page](./signing-page.md), SP-13), which replace the Wrapper's for
  that path rather than add to them. A `Cross-Origin-Opener-Policy` header is
  allowed only as `same-origin-allow-popups` on `/*` and `same-origin` on
  `/verify/*` (the verify page opens no window it talks to), and never on
  `/signer/*`; the build refuses any other (`release-headers.ts`, and
  `release-output-check.ts` again on the written `headers.json`; the deploy's
  headers step refuses the same): the Wrapper is the top page on a standalone
  launch, and `same-origin` there would cut the signing window's opener, and the
  signing page's own would cut its opener too (W-49g, SP-13). That holds only if
  the host applies the most specific rule; a host that merges every matching
  rule (some do) would send both policies, and the browser would enforce both:
  the Wrapper's `connect-src` does not list the verify API's origin, so the page
  could not reach a verify API on another origin. The hosting step therefore
  excludes `/verify/*` from `/*`, or serves the Wrapper's rule only with headers
  safe on every path, and checks the real response headers of a preview deploy.
  Pages merges every matching rule, so the Pages deploy writes each more
  specific rule as a detach (`! Name`) of every header of the broader rules,
  then its own headers: `/verify/*` then carries only the verify page's. The
  verifier's site gets the `/verify/*` rule's headers on `/*`. The Wrapper's
  policy is `default-src 'none'`, `'self'` for scripts, styles, images, and
  fonts, `base-uri`, `form-action`, and `object-src` `'none'`, Trusted Types
  required, and three placeholders the deploy side fills from the environment's
  document (the Pages deploy fills them from each site's configuration document:
  the Play origin, the game origins, and the operator origins, each sorted and
  unique; an empty game or operator list is `'none'`; the Play and verify APIs
  are same-origin there, through the proxy):
  `connect-src 'self' {{connectOrigins}}` (the Play API's origin),
  `frame-src {{gameOrigins}}`, and `frame-ancestors {{operatorOrigins}}`
  (`'none'` when the list is empty). `contentSecurityPolicyFor` computes the
  filled policy for a validated document; `verifyContentSecurityPolicyFor` does
  the same for the verify page's (its `connect-src` takes the origin of
  `verifyApiBaseUrl`, which the validated document keeps and which validation
  holds to the page's own origin, verify-page.md V-3a; the deploy's headers step
  adds the record endpoint's origin, V-40). `Permissions-Policy` turns off
  camera, microphone, geolocation, USB, MIDI, display capture, credential `get`,
  and clipboard read (clipboard write is not a recognised feature and is not
  listed), and allows `payment` to the Wrapper's own origin only,
  `payment=(self)` (RFC-013 decision 97: Chromium's silent consumer of the
  activation check, W-106, needs it; no frame the Wrapper embeds gets it, and
  the game's frame is never delegated it, W-37). `web-share`, WebKit's silent
  consumer, and `autoplay` are not listed, so their default allowlist, `'self'`,
  applies. `payment=(self)` belongs to the Wrapper's `/*` rule only: every other
  page that takes the Wrapper's policy (the signing page's `/signer/*` rule, the
  verify page's `/verify/*` rule, and the game's site, below) takes it with
  `payment=()` and with `web-share=()` added, the rest of the list unchanged, so
  none of them can use either API (the verify page since RFC-013 decision 129,
  2026-12-18); this list is proposed for review;
- the verify page (`apps/verify`, built on its own) is copied into the output
  under `verify/` with the same rules: its own `<meta>` policy (the one above
  with `worker-src 'none'`), SRI on every script and stylesheet, which must lie
  under `verify/`, and its files in the manifest (`release-verify.ts`);
- the signing page (`apps/signing-page`, built on its own) is copied into the
  output under `signer/` with the same rules (`release-signer.ts`): its own
  `<meta>` policy (SP-13, without `frame-ancestors`), SRI on every script and
  stylesheet, which must lie under `signer/`, and its files in the manifest. The
  Wrapper's site never serves it (SP-15);
- `integrity-manifest.json` holds the SHA-256 of every other file;
- the Wrapper has no public directory (`publicDir: false`), so every file goes
  through the build;
- after the build has written everything, the output directory is read back from
  disk. Only regular files and directories may be in it: a symbolic link (to a
  file or a directory), a socket, a FIFO, or a device fails the build, and so
  does an output directory that is itself a link. Its files must be exactly the
  manifest's files plus the manifest (a file another step wrote, such as a
  copied `public/` file, fails the build), and each must match its manifest
  hash. The file types are an allow-list, compared in lower case: `.js` and
  `.css`, each loaded by a tag of the page that carries `integrity` (a dynamic
  `import()` chunk, which would load without SRI, fails the build); `.json` for
  `integrity-manifest.json` and `headers.json` only; and `index.html`,
  `verify/index.html`, and `signer/index.html`, each written exactly so, as the
  only HTML. Every other type fails the build (another HTML spelling such as
  `Evil.HTML`, `.htm`, or `.xhtml`, an `.svg`, which can hold a script, a
  `.cjs`, an image, a font); a type the Wrapper needs is added to the allow-list
  explicitly.

#### The game's site

The staging game origin is its Pages project's own origin (`<game origin>`;
configuration, never written in this repository, like the Wrapper's and the
verifier's hostnames). Its W-37 comparison key (the last two labels, ADR-007) is
not the Wrapper's, whose custom hostname differs from it; a Wrapper on a
hostname that shares the game's key would be refused as `same-site`. The redeem
answer gives the game's origin and, in the vendored Play API document, an
optional page path on it (`RedeemResponse.gamePath`), and the Wrapper frames
`<game origin><game path>?parentOrigin=...` (`gameUrlOf`, W-37), with `/` when
the redeem answer has no path. The reference game's page is served at the root.
This site is the reference game's only: other staging games that share one
origin under `/<slug>/` paths are deployed from their own source to their own
Pages project and origin, never to the reference game's, so the two deploys
never overwrite each other, and that origin is added to the staging Wrapper's
`gameOrigins` (decided 2026-10-28; W-37). A shared origin is accepted for
staging; production should give each game its own origin.

- **Layout.** The reference game's `vite build` output (`index.html`, one
  script, one stylesheet), as one deterministic tar,
  `se-client-reference-game.tar` (`tools/reference-game-artifact.ts`), made by
  `tools/reference-game-artifact-cli.ts` from the game's build in both of the
  release dry run's scratch copies (kept with `--keep`; two paths, two time
  zones and locales) with one digest required, and unpacked unchanged at the
  site's root. No proxy, no `_routes.json`, no `environment-config.json`: the
  game calls no API and reads no configuration. The deploy refuses an artifact
  without `index.html` or with a `_worker.js`, `_routes.json`, `_redirects`,
  `_headers`, or `environment-config.json`.
- **Which games.** The one page plays every `steps` round: the catalog's
  `coin-flip-v1` and `cash-or-crash-v1` both name this origin. `book-slot-v1`
  names it too, and the same page plays its book rounds in the game's base mode
  (issue #146, decided 2026-10-28; W-50 to W-56), with no change to the layout
  or the headers: the shell checks a book round under W-52, and signs nothing
  for it ([Book playback](./wrapper/book-playback.md),
  [the reference game](./client-kit/the-reference-game.md)).
- **Headers** (`_headers`, on `/*`), written by the deploy: the page's own
  `<meta>` policy with `frame-ancestors` added, which a `<meta>` cannot carry
  ([the reference game](./client-kit/the-reference-game.md)):
  `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors <the Wrapper's origin> <the operator origins>`,
  the Wrapper's own `Permissions-Policy` (read from its `headers.json` `/*`
  rule, so the two cannot drift; a `headers.json` without one fails the step)
  with `payment=()` in place of the Wrapper's `payment=(self)` and
  `web-share=()` added (RFC-013 decision 97: the game gets neither API),
  `Referrer-Policy: no-referrer`, and `X-Content-Type-Options: nosniff`. Decided
  by the human, 2026-10-27 (W-37 and W-38 leave the game host's headers to the
  host). The Wrapper's origin is the origin of the Wrapper site's validated
  configuration document's `playApiBaseUrl`, so no new value or hostname is
  needed; a document without an `https` origin there fails the step. The
  operator origins are the same document's `operatorOrigins`, sorted and unique,
  as in the Wrapper's own `frame-ancestors`: `frame-ancestors` checks every
  ancestor ([operator embedding](./wrapper/operator-embedding.md#security)), so
  an operator page that embeds the Wrapper, which embeds the game, must be
  listed too. With no operator origin the list is the Wrapper's origin alone
  (never `'none'` beside an origin).
- **What the policy does not do.** It cannot stop an allowed ancestor, an
  operator origin included, from framing the game directly. What keeps such a
  frame from playing is the game's own parent check (`parentOrigin` against
  `location.ancestorOrigins`, `apps/reference-game/src/parent-origin.ts`;
  [the reference game](./client-kit/the-reference-game.md)) and the Wrapper's
  bridge (W-37, W-38): a framer other than the Wrapper is not the Wrapper's game
  frame, its messages carry its own origin, and the game holds no key, no token,
  and no amount.
- **Configuration.** `PAGES_GAME_ORIGINS` (the Wrapper's `gameOrigins`, and so
  its `frame-src`) holds this origin; the deployment's configuration sets it.

<!-- TODO(hosting, #133): deferred to #133 (owner: the deployment). Production hosting: its Pages projects and hostnames, the secrets of `pages-prod` and of the separate configuration environment, which holds no deploy credential, and the real operator origins behind `frame-ancestors` (staging's list holds the staging operators' origins). Hostnames are shared out of band, never written in this repository. Reason: ADR-008 deploys staging only; production is to come. -->

#### The signing page's site

The wallet signing page ([signing-page.md](./signing-page.md);
se-client-kit#220, slice S6b) has a site of its own per environment, on another
registrable domain than the Wrapper's (SP-2, ADR-012).

- **Projects and origins** (decided by the human, 2026-11-20): one Pages project
  for staging and one for production, each served at its own origin, with no
  custom domain. The origins are configuration (`PAGES_SIGNER_ORIGIN` in
  `pages-stage` and in `pages-prod-config`), set in the deployment's
  configuration, never written in this repository; the project names are
  deployment configuration too (not confidential), set as secrets,
  `PAGES_SIGNER_PROJECT` in `pages-prod` and in `pages-stage`, as the other
  names are.
- **Layout.** From the attested Wrapper artifact, unchanged: `signer/` at
  `/signer/`, a copy of `signer/index.html` at the root, its
  `environment-config.json` (the configuration job's third document), and
  `_headers` with the `/signer/*` rule's headers of `headers.json` on `/*`
  (SP-13: its Content Security Policy with `connect-src 'self'` and
  `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`,
  `X-Content-Type-Options: nosniff`, the Wrapper's `Permissions-Policy` with
  `payment=()` in place of `payment=(self)` and `web-share=()` added,
  `Strict-Transport-Security: max-age=31536000`, and no
  `Cross-Origin-Opener-Policy`). No proxy and no API: the deploy refuses a
  `_worker.js`, `_routes.json`, or `_redirects` on this site, as on the game's.
  The Wrapper opens its root (W-66).
- **Together with the Wrapper.** The deploy job uploads it in the same run as
  the Wrapper's site, from the same artifact, only when `PAGES_SIGNER_ORIGIN` is
  set; a rollback rolls both back to the same release (step 4 above).

### Never in the public repository

A public repository cannot take content back once it is cloned, forked, or
cached. The following never enter the kit, in any file, commit, issue, pull
request, workflow log, agent output, or release note:

- secrets: credentials, tokens, private keys (the test keys the vectors were
  signed with are public by design and are the only exception: in
  `packages/signing/src/fixtures/keys.ts`, and in the vendored `signed-action/`
  vectors, which embed the same public test key and cannot be edited; the e2e
  suite and the `shell` package's unit tests may pass the signed-action vector's
  test key to their seeded random stub, read from `contracts`' test-only entry
  at run time, and never copy it into a file), connection strings, signing keys,
  npm or deploy credentials;
- internal hostnames, internal URLs, dashboard links, account identifiers, cloud
  resource names (including hosting project names: they are deployment-specific
  configuration, and a Pages project name is its `pages.dev` label, so it is a
  hostname too; the reason is not secrecy);
- deployment status, rollout schedules, and arrangements with named providers;
- identifiers of private repositories: names, issue numbers, and commit SHAs
  (the lock file's recorded source commit is the single permitted exception;
  prose never repeats it);
- unpublished backend internals: only the player-facing contracts (the Play API
  document, the Snapshot schema bundle, the signed-action specification, the
  signing vectors, the public vector bundle of the SuperEngine fairness kernel,
  kernelVersion 1 (its sets `kernel/public/v1/*`), the key-delegation contract
  `key-delegation/v1`, its notices and their vectors, the signed start's vectors
  `player-start/v1`, and the player-seeded start's: the Snapshot schema
  `se.snapshot/2` and its vectors, `round-commitment/v1`, and `player-start/v2`)
  are shared, and only as copies; no operator, wallet, or admin API document, no
  internal module names or designs. That "wallet" names a backend API document;
  `key-delegation/v1` is not one: it is the player-facing contract a player's
  own browser wallet signs (RFC-006), and it may be copied;
- anything about an operator's credentials or contracts, or a player's data;
- unreleased security findings (they go through `SECURITY.md`).

Every file added from a private source is **reviewed before it is merged**, by
the code owners, against this list. Backend-owned contracts are referenced by
name and version only, never by a link into a private repository.

### Testing and CI

The test levels and tools, the CI jobs, and task orchestration and caching with
wireit (what may be cached and how inputs are listed). See
[`client-kit/testing-and-ci.md`](./client-kit/testing-and-ci.md).

### Environment configuration

The Wrapper's build is identical in every environment; the values come from one
environment configuration document ([wrapper.md](./wrapper.md#configuration))
whose schema the kit owns. The release build **refuses** a configuration fixture
with `acceptPendingNotices: true` and `environment: production` (W-63). The
signing page has a configuration document of its own, with a schema of its own
in `apps/signing-page`, built from the same inputs as the Wrapper's
([signing-page.md](./signing-page.md), SP-3, SP-15).

The optional `gameSdk` field (the game SDK version gate's policy per SDK name,
W-110, ADR-026) is in the Wrapper's validator and the verifier's (validated by
the same rule, unused there, V-3) and in the config parity test; the Pages
configuration job writes none until an environment sets one. So is the optional
`gameSdkDenyOrigins` (the HUD grant's emergency switch, W-104, RFC-013 decision
122, S1; a list of origins under `gameOrigins`' rule; code
`invalid-game-sdk-deny-origins`), which the job writes into both documents from
the `PAGES_GAME_SDK_DENY_ORIGINS` input (whitespace-separated origins), only
when it lists an origin. So is the optional `stepsAutoplay` (a boolean, `false`
when absent, the rollout guard of steps autoplay, W-61, RFC-013 decision 133;
code `invalid-steps-autoplay`). The Pages configuration job writes it into both
documents from the `PAGES_STEPS_AUTOPLAY` input (`true` or `false`; unset writes
nothing; any other value fails the job,
`PAGES_STEPS_AUTOPLAY: not true or false`), passed by every Pages workflow; the
parity cases are in `tools/fixtures/config-game-sdk-documents.ts`.

The verifier's document carries the record endpoint and its chain id (V-40,
[the player-seed rule set](./verify-page/the-player-seed-rule-set.md)); the
Wrapper's never does. Every field is in each closed list at once: the Wrapper's
validator, the verifier's, the Pages configuration tool's `CHAIN_PIN_FIELDS`,
and the config parity test. The fields of the removed chain reads
(`rpcEndpoints`, `entropyChainKind`, `entropyChainId`, `minRpcQuorum`,
`tipLagMargin`, `refuseOldRuleStarts`) are in none of them, and the secrets
change in the runbook's lockstep order. The Wrapper's `connect-src` is `'self'`
and the Play origin, and the verifier's is its own origin and the record
endpoint's, from configuration, in the headers step (kept in step in all three
workflow copies).

### Bootstrap

The repository exists. Bootstrap is the scaffolding that follows this knowledge
layer: the workspace, the six packages and apps (`contracts`, `signing`,
`snapshot`, `play-client`, `shell`, `wrapper`) and the reference game, the lint
and format configuration, the CI workflows, the CODEOWNERS file, and the pinned
versions (ADR-001's table). The toolchain pull request landed the workspace, the
empty skeletons, the lint and format configuration, the CI workflows,
dependabot, changesets, and the pinned versions; CODEOWNERS names one code
owner, a repository admin. Its checklist, and the repository settings the org
owners apply (the `main` ruleset, secret scanning with push protection, private
vulnerability reporting, the publishing environment), are in the
[release runbook](../runbook/client-kit-release.md#bootstrap-the-toolchain).

## Errors and edge cases

- **A contract file in the kit is stale.** The fix is a sync pull request here.
  Until then the kit works against the contract it pinned. The drift job
  ([The contracts drift job](./client-kit/the-contracts-drift-job.md)) compares
  the lock with the manifest each environment serves, and it does not cover the
  signing vectors, which stay the check of the person who runs the sync.
- **A breaking contract change lands first.** It needs a new surface prefix, so
  the old kit keeps working through the deprecation window.
- **A dependency of the kit is compromised.** The lockfile and the allow-list
  limit the exposure to two runtime dependencies; the runbook has the deprecate
  and rotate steps.
- **The kit's vectors and the backend's disagree.** One of them is wrong. Both
  implementations replay the same file, so a disagreement is a failing test in
  one repository, never a silent difference.

## Security

What the kit must never contain is [above](#never-in-the-public-repository).
What the Wrapper must never expose is in [wrapper.md](./wrapper.md#security).
The release path is the main risk: [Supply chain](./client-kit/supply-chain.md)
and the runbook's escalation steps.

## Observability

The kit has no runtime component of its own: the Wrapper emits no telemetry in
the first release ([wrapper.md](./wrapper.md#observability)). The release
workflow's logs are public and hold no secret.

## Open items

| Item                                                                                                                                                                                                                                                                                                                                                                       | Owner                                               | Marker                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Turning the publish path on (#154): the npm trusted publishers, an org owner's confirmation of the OIDC precondition and of a `github-actions[bot]` approval not satisfying the `main` ruleset's code-owner review, and `RELEASE_PUBLISH_ENABLED` (only once the production environments hold their secrets, which #133 sets). The release workflow itself is built (#134) | org owners, with the TPO                            | <!-- TODO(release, #154): org-owner settings (runbook, Bootstrap steps 4 and 6 to 8) -->                                                                                                                                                                                                                                                                                                                                                                                                  |
| The first-publish rehearsal (#208): once, after the first publish, the npm deprecation and dist-tag steps on the first published version and a Pages rollback                                                                                                                                                                                                              | org owners, with the TPO                            | <!-- TODO(release, #208): the first-publish rehearsal, after the first publish (runbook, Roll back or deprecate) -->                                                                                                                                                                                                                                                                                                                                                                      |
| Hosting of the released Wrapper and its deploy credentials (decided for staging: ADR-008's push to Cloudflare Pages; the account, projects, token, and DNS stay the deployment's)                                                                                                                                                                                          | the deployment                                      | <!-- TODO(hosting, #133): deferred to #133; production hosting and the production environments' secrets, `frame-ancestors` source. Reason: staging only; production is to come. -->                                                                                                                                                                                                                                                                                                       |
| Turning the `contracts-drift` job on (#138; the locations and the job are specified and built): the two origin secrets, and a check through the production hostname (staging's edge is verified by a fetch; production's configuration is meant to forward `/swagger` by one prefix rule, not yet applied or fetched)                                                      | org owners, the deployment                          | `CONTRACTS_ORIGIN_STAGING` and `CONTRACTS_ORIGIN_PRODUCTION` ([runbook](../runbook/client-kit-release.md#set-up-the-contracts-drift-job)); at production cutover and after each deploy, fetch the manifest and every listed file through the production hostname and compare each SHA-256 (not yet run; a precondition, and bringing up the production edge is the infrastructure owner's step, which stays open until the check passes); until the origin is set, production is skipped. |
| The preview-stack pin and job                                                                                                                                                                                                                                                                                                                                              | backend repository                                  | the kit's side is the preview mode of the e2e suite ([testing-and-ci.md](./client-kit/testing-and-ci.md), [runbook](../runbook/preview-e2e.md)); the pin and the job live in the backend repository                                                                                                                                                                                                                                                                                       |
| Type-aware lint (`oxlint-tsgolint`, for rules such as `no-floating-promises`)                                                                                                                                                                                                                                                                                              | follow-up pull request (needs an ADR-001 amendment) | <!-- TODO(follow-up): add `oxlint-tsgolint` to the allow-list and enable the type-aware rules -->                                                                                                                                                                                                                                                                                                                                                                                         |

## References

- [wrapper.md](./wrapper.md),
  [ADR-001](../decisions/ADR-001-toolchain-and-signing.md),
  [runbook/client-kit-release.md](../runbook/client-kit-release.md).
- Backend-owned contracts, by name and version: the Play API `/play/v1`; the
  Snapshot schemas `se.snapshot/1` (old rounds' evidence) and `se.snapshot/2`
  and their bundles; the signed-action spec; the signing vectors; the
  key-delegation contract `key-delegation/v1`, its notices and their vectors;
  the signed start's vectors `player-start/v1`; the player-seeded start's:
  `round-commitment/v1` and `player-start/v2`.
- [signing-page.md](./signing-page.md) (the wallet signing page),
  [RFC-006](../rfcs/archived/RFC-006-wallet-delegated-action-key.md),
  [ADR-012](../decisions/ADR-012-the-signing-page-on-its-own-origin.md).
