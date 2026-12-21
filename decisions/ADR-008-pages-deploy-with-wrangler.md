# ADR-008 — Kit CI deploys the Wrapper and the verifier to Cloudflare Pages, with a same-origin API proxy

- Status: accepted
- Date: 2026-10-27
- Supersedes: [ADR-001](./ADR-001-toolchain-and-signing.md) decision 9's pull
  deploy on the SuperEngine side (no deploy credential in this repository)

## Context

The Wrapper and the verify page are hosted on Cloudflare Pages, and **this
repository's CI deploys them from `main`**: two Direct Upload Pages projects
with production branch `main`, one for the Wrapper and one for the verifier,
each on its own hostname, plus a third for the reference game on staging, and a
fourth for the signing page
([ADR-012](./ADR-012-the-signing-page-on-its-own-origin.md)).

The sites' hostnames differ from the API's, and the API sends no CORS headers.
So a same-origin proxy owned by the kit forwards each site's API paths to the
API, and the pages call the API on their own origin. On staging the verify page
lives on the verifier's site, not on the Wrapper's origin.

That puts a deploy credential in a CI job of this public repository, and kit
code on the path of every signed action. The invariants:

- the token exists only as a secret of a protected GitHub environment, never in
  a file or a log;
- the deployed bytes are the reproducible Wrapper artifact, with its digest
  recorded;
- no hostname is written in the repository, and no account id appears in a log;
- the job that uses the token runs no repository tooling (stripping variables
  from a child's environment is not isolation). One job, `config-stage`, runs
  repository tooling in the same GitHub environment that holds the token without
  naming the token; that is an accepted risk for staging
  ([Risks accepted](#risks-accepted)).

Relates to: [ADR-001](./ADR-001-toolchain-and-signing.md) (decision 7, the
supply-chain minimum; decision 8 and the dependency table),
[ADR-005](./ADR-005-release-attestation-and-artifact-upload.md),
[ADR-009](./ADR-009-production-pages-deploy-trigger-and-source.md) (the
production deploy)

## Decision

### 1. The deploy tool: `wrangler` from the lockfile

`wrangler` (Cloudflare's CLI, the only supported client of Pages direct upload)
is a root development dependency at an exact version, resolved through the
lockfile like every other dependency: integrity-checked, held to the minimum
release age and `trustPolicy: no-downgrade`, installed with lifecycle scripts
off, and covered by dependency review, `pnpm audit`, and Dependabot. `workerd`'s
install script only checks the binary its platform package delivers and is
denied in `allowBuilds`, like `esbuild`'s, so `strictDepBuilds` stays on. It is
not a separate workspace project.

It runs one command,
`wrangler pages deploy <site> --project-name <name> --branch main --no-bundle`,
from an empty working directory (so it reads no configuration, `.env` file, or
`functions/` directory of the repository), with metrics off. `--no-bundle`
uploads the proxy worker as the build job made it: nothing is bundled in the job
that holds the token. It is on the allow-list (`tools/allowed-dependencies.json`
and ADR-001's dependency table).

### 2. The workflow: `.github/workflows/pages.yml`, three jobs

On every push to `main`, and by hand from `main` (a redeploy). Every job runs
only from `main` (`github.ref == 'refs/heads/main'`), and the workflow reads no
repository variable. One run at a time, never cancelled half-way
(`concurrency: pages`). To hold a Pages rollback, disable the workflow
(`gh workflow disable pages.yml`) and re-enable it once the fix is merged.

- **`build`**: `contents: read`, no environment, no secret, no cache. It runs
  the release dry run (`tools/release-dry-run.ts`: the Wrapper artifact built
  twice in two scratch copies, one digest required, held to its size budget),
  checks the artifact against its `.sha256`, and builds the proxy worker
  (decision 4) with `tsc` alone, without a source map. It uploads the two files,
  unzipped (`archive: false`), kept one day, and exposes their digests.
- **`config-stage`**: `contents: read`, `environment: pages-stage`, and it
  references only the environment's configuration secrets, never the token or
  the account id. It builds the shell and runs
  `apps/wrapper/pages-config-cli.ts`, which builds the sites' environment
  configuration documents and validates each with the Wrapper's own validator
  for its site's origin (decision 5). It uploads them encrypted, kept one day,
  and exposes the digests of the encrypted files. It runs repository code in the
  environment that holds the token: an accepted risk for staging
  ([Risks accepted](#risks-accepted)).
- **`deploy-stage`**: `contents: read`, `environment: pages-stage`. It runs, in
  order:
  - a check that the token, the account id, and the project names are set (a
    name must be a Pages label: lowercase letters, digits, and inner dashes, at
    most 63 characters; two sites never share a project); it names a missing one
    and prints no value;
  - `actions/checkout` (no persisted credentials), for the lockfile;
  - the local setup composite (`.github/actions/setup`, no cache), which runs
    `pnpm/action-setup`, `actions/setup-node`, and
    `pnpm install --frozen-lockfile --ignore-scripts`;
  - `actions/download-artifact` for each hand-off, then a check of every
    download against its job's digest;
  - the runner's shell, `sha256sum`, `tar`, `cp`, `jq`, and `openssl`: it
    unpacks the artifact, decrypts the configuration documents, lays out the
    sites (decision 3), adds each site's worker, configuration document, and
    `_routes.json`, and writes each `_headers` (decision 6);
  - `wrangler pages deploy`, once per project.

  It runs no repository script: no build, no `tools/` script, no wireit.

**Secrets of `pages-stage`**, all read with `secrets.`: the token
(`CLOUDFLARE_API_TOKEN`) and the account id (`CLOUDFLARE_ACCOUNT_ID`, a secret
so that no log shows it) for the deploy step; the project names
(`PAGES_WRAPPER_PROJECT`, `PAGES_VERIFIER_PROJECT`, `PAGES_GAME_PROJECT`, and
`PAGES_SIGNER_PROJECT` with a signing page); and the configuration values and
`PAGES_CONFIG_KEY` for the config job (decision 5).

**The deployed origins are not confidential.** A site's origin appears in
response headers, in CSP lists, and in the configuration document the browser
fetches, and each Pages project is also reachable at its default
`<project>.pages.dev` hostname. Some sites deliberately use `*.pages.dev`
origins because they need an origin outside the Wrapper's registrable domain
(the signing page, ADR-012; the game, whose origin W-37 refuses on the Wrapper's
site). The controls are the CSP `frame-ancestors` and `connect-src` lists, the
origin allowlists in the configuration document, W-37, the signing page's origin
check, and the backend's own checks. Origins and project names stay out of the
repository as deployment configuration (one repository, many deployments), not
as secrecy; their masking in logs is incidental. The account id, the
`CONTRACTS_ORIGIN_*` secrets, and any backend or internal hostname stay secret.

The production deploy is
[ADR-009](./ADR-009-production-pages-deploy-trigger-and-source.md): its own
deploy environment (`pages-prod`), a separate configuration environment that
holds no deploy credential, and the attested release tar as its source.

### 3. The sites

- **The Wrapper's project**: the Wrapper artifact, unpacked unchanged: the
  Wrapper at `/`, and the artifact's copy of the verify page at `/verify/`.
- **The verifier's project**: the artifact's `verify/` directory, unchanged, and
  a copy of `verify/index.html` at the root. The verify page is built with base
  `/verify/` (its scripts and stylesheets are referenced as `/verify/...`, each
  with SRI), so its files stay under `verify/`. Pages serves the root page for
  every path that is not a file (no `404.html`), so
  `https://<verifier host>/verify/rounds/{roundId}` loads the page, which reads
  its route under `verifyBaseUrl`'s path (`/verify`) and shows the round. A path
  outside `/verify/` loads the page too but shows the empty form. (Building the
  verify page with base `/` would need a second build mode, a second release
  output, a second reproducible artifact, and its own size budget.)
- **The reference game's project** (staging only): the build job keeps the
  release dry run's two scratch copies (`--keep`) and makes the reference game's
  artifact (`se-client-reference-game.tar`, a deterministic tar of its
  `vite build` output) from each (`tools/reference-game-artifact-cli.ts`),
  requiring one digest. The deploy job checks it against that digest, unpacks it
  unchanged at the site's root (the Wrapper frames `<game origin>/`, W-37),
  refuses one without `index.html` or with a Pages control file or a
  configuration document, and uploads it with `--branch main`. The site has no
  worker, no `_routes.json`, and no configuration document. Its origin is in
  `PAGES_GAME_ORIGINS`, and its W-37 comparison key (ADR-007) is the Pages
  registrable domain, which the Wrapper's custom hostname does not share. Its
  `_headers` (decision 6) frames it only by the Wrapper and the operators. The
  policy cannot stop a listed operator from framing the game directly; the
  game's own parent check (`parentOrigin` against `location.ancestorOrigins`)
  and the Wrapper's bridge (W-37, W-38) keep such a frame from playing.

### 4. The same-origin API proxy: `apps/pages-proxy`

A private app, never published, with no dependency, no kit import, and outside
the dependency graph (the lint forbids importing it). One self-contained module,
`src/worker.ts`, emitted by `tsc` as each site's Pages advanced-mode
`_worker.js`. The module has no import, so nothing is bundled, and `--no-bundle`
uploads exactly the bytes whose digest the build job recorded. The Pages runtime
reads every named export of `_worker.js` as an entry point, so it exports only
functions and types. Its behavior, specified in
[specs/client-kit.md](../specs/client-kit.md#the-pages-api-proxy):

- **Routes.** Each site's `_routes.json` sends only its API paths to the worker:
  `/play/v1/*` and `/verify/v1/*` on the Wrapper's site, `/verify/v1/*` on the
  verifier's. The worker checks again: it forwards only under the prefixes of
  the project's variable `SE_API_PATH_PREFIXES` (each one of `/play/v1/` and
  `/verify/v1/`; missing or anything else is a 502), and hands any other path to
  the static assets. `/operator/v1/*` is never forwarded: no page calls it.
- **Refused paths.** A path with `%2f`, `%5c`, or `%2e` (any case) or an empty
  segment is answered 400 and never forwarded.
- **Pass-through.** The method, the path, the query, and the body are forwarded
  unchanged; the body is the incoming stream, never read, parsed, or re-encoded,
  so a signed action arrives byte for byte. Redirects are returned, not
  followed. The upstream fetch asks for no caching (`cache: "no-store"`).
- **Request headers dropped**: `Host`, the incoming `CF-Connecting-IP`, the
  hop-by-hop headers (`Connection` and every name it lists, `Keep-Alive`, `TE`,
  `Trailer`, `Transfer-Encoding`, `Upgrade`, `Proxy-*`), `Forwarded`,
  `X-Real-IP`, `True-Client-IP`, `X-Client-IP`, `Client-IP`,
  `X-Cluster-Client-IP`, `CF-Connecting-IPv6`, `X-Forwarded-Host`,
  `X-Forwarded-Proto`, `X-Forwarded-Port`, `X-Original-URL`, `X-Rewrite-URL`,
  `X-HTTP-Method-Override`, and `Cookie`. `X-Forwarded-For` is replaced with the
  incoming `CF-Connecting-IP` (dropped when there is none). It is trustworthy
  only if the upstream authenticates the proxy.
- **Answers.** The upstream's status, headers, and body come back, with
  `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; sandbox`
  and `X-Content-Type-Options: nosniff` set over the upstream's, and every
  `Set-Cookie` removed. The proxy's own answers (400, 502) carry the same two
  headers and no body. Nothing is cached and no caching header is added.
- **The upstream** is the project's production variable
  `SE_API_UPSTREAM_ORIGIN`, exactly an `https` origin, never in this repository
  or CI. Missing or malformed, an unreachable upstream, or a failed asset read
  is a 502.
- `cache: "no-store"` on a worker's `fetch` needs the project's compatibility
  date on or after 2024-11-11 (runbook).

### 5. The sites' environment configuration documents

The deploy writes each site's `environment-config.json` next to its page (the
path both pages read). The artifact's bytes and digest are unchanged: the
documents are separate, deploy-time files. They are built in the `config-stage`
job, not in the deploy job, because validating them means running the Wrapper's
validator (repository code, which imports the shell), and not in the `build`
job, because their values are environment secrets the build job has no access
to. The job references only the configuration secrets (see
[Risks accepted](#risks-accepted) for what that does and does not guarantee).

**The documents are uploaded encrypted, never in the clear.** An Actions
artifact of a public repository can be downloaded by any signed-in GitHub user,
and a digest of a plain document in a log would let a guessed document be
confirmed offline. The configuration job encrypts each document (`openssl enc`,
AES-256-CBC, PBKDF2 with 600,000 iterations, a random salt) under
`PAGES_CONFIG_KEY`, a secret of `pages-stage` (exactly 64 lowercase hexadecimal
characters, `openssl rand -hex 32`, generated for this purpose alone), uploads
only the encrypted files, and outputs the digest of each encrypted file, never
of a document. The deploy job checks each download against that digest, decrypts
it with the same secret using the runner's `openssl` (no repository code, so the
split of decision 2 stands), and requires a JSON object. The encryption keeps an
artifact unreadable; it is not a signature, and integrity stays with the digest
chain, as for every other hand-off.

The configuration values are secrets of `pages-stage`: `PAGES_WRAPPER_ORIGIN`
and `PAGES_VERIFIER_ORIGIN` (the sites' origins), `PAGES_CHAIN_PINS` (JSON of
the pins, a closed field list), `PAGES_GAME_ORIGINS` and
`PAGES_OPERATOR_ORIGINS` (the origin lists), and with a signing page
`PAGES_SIGNER_ORIGIN`. The field lists, the derived fields (`playApiBaseUrl` is
the Wrapper's origin plus `/play/v1`; `verifyApiBaseUrl` is each site's own
origin plus `/verify/v1`; `verifyBaseUrl` is the verifier's origin plus
`/verify`), and the fields that go to one document only (`earlierPins`,
`recordEndpoint`) are in
[specs/client-kit.md](../specs/client-kit.md#the-pages-sites-configuration).

### 6. The headers: a `_headers` file per site

From the artifact's `headers.json`, with the CSP lists read from the Wrapper's
configuration document (the verifier's holds the same lists), so the policy and
the configuration cannot disagree:

- **the Wrapper's site**: each rule in order; a more specific rule first
  detaches (`! Name`) every header of the broader rules before it, then sets its
  own, so `/verify/*` replaces the Wrapper's policy;
- **the verifier's site**: the `/verify/*` rule's headers, on `/*`;
- **placeholders**: the origins in the configuration (the game origins and the
  operator origins, `'none'` when empty; the verifier's record endpoint origin
  in its `connect-src`), each an `https` origin, sorted and unique. The APIs are
  same-origin through the proxy, so `'self'` covers them;
- **the game's site**: on `/*`, the reference game's `<meta>` policy with
  `frame-ancestors` the origin of the Wrapper document's `playApiBaseUrl` (a
  document without an `https` origin there fails the step) followed by the
  operator origins (the Wrapper's origin alone when that list is empty, never
  `'none'` beside it; `frame-ancestors` checks every ancestor, so an operator
  that embeds the Wrapper must be listed), the Wrapper's `/*` rule's
  `Permissions-Policy` (refused when missing), `Referrer-Policy: no-referrer`,
  and `X-Content-Type-Options: nosniff`;
- **refusals**: a malformed `headers.json` or one without `/verify/*`, an
  unknown placeholder, a line Pages would misread or over 2,000 characters, and
  a site that already holds a `_headers` file.

### 7. Two first-party Actions for the hand-off

`actions/upload-artifact` (ADR-005) and `actions/download-artifact` (same
publisher, `node24`, a bundled `dist/`), both pinned by full commit SHA in the
Actions allow-list of the supply-chain spec. `download-artifact`'s own digest
check (`digest-mismatch: error`) runs before the workflow's.

## Consequences

- **A deploy credential in this repository's CI**, a secret of the `pages-stage`
  environment (restricted to `main`), used only by the deploy step, and masked
  in logs. A compromised release of `wrangler`, its dependencies,
  `pnpm/action-setup`, `actions/setup-node`, or `download-artifact` could read
  it; the SHA and lockfile pins, the 7-day age, and reviewed bumps are the
  defence. The token's scope (Pages edit on one account) bounds a leak to the
  Pages deployments.
- **Kit code on the path of every signed action.** The proxy is small, has no
  dependency, and is unit-tested for each rule above. A change to it is reviewed
  like a change to the signing code.
- **Every install carries `wrangler`'s graph**, never run outside the deploy job
  and a local `wrangler pages dev`.
- **The deployed bytes** are the reproducible artifact, the worker, and the
  configuration documents, each digest-checked and printed, and the generated
  `_headers` and `_routes.json`.
- **Rollback is a Pages rollback** of each project; the next push to `main`
  deploys again unless the workflow is disabled.
- A released Wrapper keeps its tag, digest, and attestation (ADR-005); staging
  serves `main`.

## Risks accepted

- **`config-stage` runs repository tooling in the environment that holds the
  token.** It references only the configuration secrets. GitHub documents that a
  job gets the secrets it references; it does not document that the others are
  withheld from the runner, and a job's code has `sudo` on a GitHub-hosted
  runner. So repository code (the Wrapper's validator, the shell it imports, and
  their development dependencies) runs in a job that the token's environment
  covers. Accepted for staging; production builds its configuration in a
  separate environment that holds no deploy credential (ADR-009).
- **The staging projects' default `pages.dev` hostnames stay reachable.** They
  serve the deployed site and the API proxy; the controls are not secrecy of the
  origin (decision 2). Production decides this per project when it is created
  (ADR-009; the runbook's production checklist).

## References

- [ADR-001](./ADR-001-toolchain-and-signing.md),
  [ADR-005](./ADR-005-release-attestation-and-artifact-upload.md).
- [specs/client-kit.md](../specs/client-kit.md#how-the-wrapper-reaches-the-superengine-origin),
  [specs/client-kit/supply-chain.md](../specs/client-kit/supply-chain.md),
  [specs/verify-page.md](../specs/verify-page.md).
- [runbook/client-kit-release.md](../runbook/client-kit-release.md#deploy-to-cloudflare-pages).
