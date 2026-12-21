# ADR-001 — Pure TypeScript on a pnpm workspace, and hand-written EIP-712 signing over `@noble`

- Status: accepted
- Date: 2026-10-16

## Context

`se-client-kit` is the public home of everything the player's browser runs in
SuperEngine ([specs/client-kit.md](../specs/client-kit.md)): the Wrapper, as a
headless shell and a UI, and the libraries it is built from. The shell holds the
action key that can cash out the player's round and the play token, signs every
action, and renders the Snapshot ([specs/wrapper.md](../specs/wrapper.md)).

Three facts shape how it is built:

- **The code that holds the key is the code to keep small.** Every dependency in
  it is attack surface the player cannot see.
- **It does what the backend does, in another language.** It signs the same
  EIP-712 messages the backend's Go verifier checks and validates the same
  Snapshot the backend serves. Two independent implementations checked against
  the same vectors are where the confidence comes from.
- **It is public and it publishes.** Anyone can read it, and its packages and
  Wrapper bundle are installed and served to players, so the build and the
  release are part of the trust.

## Decision

1. **One monorepo** holds everything the player's browser runs. There is no
   other frontend repository.
2. **Packages** (npm scope `@intraverse`, package names
   `@intraverse/se-client-<name>`; directories are `packages/<name>` and
   `apps/<name>`; a scope other than `@intraverse` is rejected by lint and the
   dependency allow-list):

   | Package                             | Role                                                                                                                                                                                         |
   | ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `contracts`                         | **data only**: everything vendored from the backend (the Play API OpenAPI document, the Snapshot schema, the signing and Snapshot vectors), the types generated from them, and the lock file |
   | `signing`                           | EIP-712 and secp256k1: the fixed set of types, canonical signatures                                                                                                                          |
   | `snapshot`                          | the hand-written validator and the render helpers for `se.snapshot/1`                                                                                                                        |
   | `play-client`                       | a typed client for `/play/v1`, with its types taken from `contracts`                                                                                                                         |
   | `shell`                             | the headless part of the Wrapper: sessions, key custody, transcript, checks, the controller boundary                                                                                         |
   | `wrapper` (app, not an npm package) | the UI, built into a release bundle                                                                                                                                                          |

   The apps `wrapper`, `reference-game`, and `verify` use the same name prefix,
   are never published, and stay `private`. Dependency direction: `contracts` is
   a leaf; `snapshot` and `play-client` depend on it; `signing` depends on
   nothing at run time and takes vectors from `contracts`' test-only entry in
   its tests; `shell` depends on `signing`, `snapshot`, and `play-client`; the
   `wrapper` app depends on `shell`; the reference game depends on nothing but
   the type definitions of the controller protocol. No cycles, enforced in CI.
   The shell is the only code that touches a credential. **`contracts` is data
   only, with two entry points**: a runtime entry (the schemas and generated
   types) and a test-only entry (`@intraverse/se-client-contracts/testing`, the
   vectors). Vectors must never reach a browser bundle: a lint rule limits
   imports of the test-only entry to tests, the build fails if any bundle or
   release output contains a vector, and the published tarball excludes the
   test-only entry.

3. **Toolchain:**
   - **pure TypeScript with no UI framework.** The Wrapper's UI is a bet
     selector, a status, a result, an error panel, and an iframe host; a
     framework would put a large dependency graph in the code that holds the
     key. Native elements also carry most of the accessibility the UI needs;
   - **pnpm** with pnpm workspaces;
   - **wireit** for task orchestration and caching: the scripts are declared in
     each `package.json` with their inputs, outputs, and dependencies, and run
     through `pnpm`. The cache is local; CI keeps it off (`WIREIT_CACHE=none`),
     so the kit uses no remote cache and no cache credential;
   - **tsdown** to build the packages into `dist/` (JavaScript with source maps,
     and declarations without declaration maps), configured by `tsdown.base.ts`
     and a `tsdown.config.ts` per package. One tool bundles the JavaScript and
     the declarations, produces tree-shakeable ESM with a separate chunk per
     entry (so the `contracts` test-only entry stays out of the runtime entry's
     import graph), and its output is deterministic. Declarations come from the
     `oxc` generator over `isolatedDeclarations` (set in the library packages'
     tsconfig): every exported declaration carries an explicit type.
     `tsc --noEmit` stays the type checker. A package's own source is the only
     thing in its `dist/`: a kit package (any `@intraverse/` import) is kept as
     an import (`deps.neverBundle`), a package's `dependencies` stay external,
     and any other package fails the build (`deps.onlyBundle: []`), so no
     development dependency, undeclared package, other kit package, or
     `contracts` vector is inlined past the runtime-dependency allow-list;
   - **tsx** to run the TypeScript scripts under `tools/`, and **stylelint** to
     lint the CSS of the apps (a hand-written `stylelint.config.mjs` with
     explicit rules: no unknown names, no `!important`, no remote URL or
     `@import` under the Wrapper's CSP, no vendor prefixes; no shared config
     package or plugin); both at the root only. `tsx`'s `esbuild` install script
     stays denied in `allowBuilds`;
   - **Vite** to build the apps (the Wrapper, the reference game, and the verify
     page), and **Vitest** for unit and component tests, with **jsdom** as the
     DOM for component tests (the most complete DOM for axe-core checks; Web
     Locks, `crypto`, and `fetch` are injected fakes). The reference game's
     build refuses every bare import in its production module graph, and the
     repository root takes `vite` as a development dependency for the
     test-only-entry guard shared from `tools/` by the apps' builds;
   - **oxc** for lint and format (`oxlint`, `oxfmt`); `oxfmt` formats
     TypeScript, JSON, Markdown, YAML, and HTML, so there is no second
     formatter;
   - **generated types**: `openapi-typescript` for the OpenAPI documents and
     `json-schema-to-typescript` for the Snapshot JSON Schema (structural types
     only; the conditional rules stay in the hand-written validator). Both write
     committed files into `contracts` and are development dependencies;
   - **Playwright** for browser end-to-end tests, with an axe-core integration
     for accessibility (a development dependency);
   - **changesets** for versioning and release notes, with
     `@changesets/changelog-github` as the changelog generator
     (`.changeset/config.json`); it needs a GitHub token only when
     `changeset version` runs in the release job;
   - **GitHub Actions** for CI and release, with **npm provenance** for every
     published package. The packages publish through npm trusted publishing
     (OIDC) from `release.yml` in the protected `release` environment, with no
     stored npm token.
4. **Cryptography in `signing`**: a hand-written, fixed-type EIP-712 encoder
   over `@noble/curves` and `@noble/hashes`, mirroring the backend's Go
   decision. Signatures are canonical 65-byte `r ‖ s ‖ v`, `v` in `{27, 28}`,
   low `s`; recovery rejects any other length, `v`, a high `s`, and the zero
   address; signing is deterministic (RFC 6979). The vectors come from the
   contracts repository's `test/vectors/signing.json` (generated with `viem`, so
   an independent implementation checks the kit) and the worked-round vectors,
   copied into the kit with the source commit noted. The signed-action grammar
   and `T_0` belong to the backend's signed-action spec and are not decided
   here. Adding a type is an edit to the package and a new vector.
5. **Contracts are shared as documents, never code.** The kit copies the Play
   API document, the Snapshot schema and vectors, and the signing vectors into
   the `contracts` package, pinned in its lock file with the source commit and a
   SHA-256 per file. A contract sync touches that one package. No git submodule;
   the kit's CI holds no credential for a private repository. The backend
   publishes these files at public locations with a manifest of their SHA-256;
   that publication does not replace vendoring: the kit copies each file from a
   pinned commit, reviewed in a pull request and recorded in the lock, and a
   scheduled `contracts-drift` job compares the lock with the manifest each
   environment serves
   ([The contracts drift job](../specs/client-kit/the-contracts-drift-job.md)).
   Replacing `contracts` with a published package would need its own ADR.
6. **The Snapshot validator is hand-written** over the schema's small keyword
   profile (no `ajv`): `ajv` compiles validators with `new Function`, which a
   Content Security Policy without `unsafe-eval` forbids, and the same profile
   is already evaluated by a short evaluator on the backend side.
7. **Supply-chain minimum.** A committed lockfile installed frozen; dependency
   lifecycle scripts off by default; GitHub Actions pinned by full commit SHA;
   provenance on every publish; a build that is reproducible from a commit and
   the lockfile; secret scanning with push protection on. Dependencies are saved
   at an exact version, and a version must be at least seven days old when it is
   resolved (pnpm's `minimumReleaseAge`); exact versions are pinned by the
   lockfile, the `packageManager` field, and `.node-version`. Exceptions to the
   release age and trust checks are recorded in
   [supply chain](../specs/client-kit/supply-chain.md).
8. **npm dependency allow-list.** Runtime dependencies of published packages are
   `@noble/curves` and `@noble/hashes`, in `signing` only. Everything else (the
   tools above, `typescript`, `openapi-typescript`, type packages) is a
   development dependency that does not reach a published artifact. A new
   runtime dependency needs an ADR first; a new development tool needs an
   amendment of the table below. The machine-readable allow-list is
   `tools/allowed-dependencies.json`; a test keeps it equal to the table, and
   the `check:deps` script fails on any `package.json` dependency outside it.
9. **The Wrapper bundle** is released with an integrity manifest and an
   attestation, and this repository's CI deploys it to Cloudflare Pages from
   `main`, with the token only as a secret of a protected GitHub environment
   ([ADR-008](./ADR-008-pages-deploy-with-wrangler.md)).
10. **Three TypeScript rules**:
    - **named exports only** in libraries; no default exports;
    - **public entry points only**: a package is imported through its
      `package.json` `exports`, never through its internals;
    - **no import-time side effects**: a published package is tree-shakeable ESM
      and does nothing when imported.

## Consequences

- **A small, reviewable surface.** Two runtime dependencies, one encoder for a
  fixed type set, pinned by vectors another implementation produced.
- **One more package, with a strict rule.** `contracts` must stay free of logic,
  and the vector-isolation checks must stay in CI; a reviewer treats any
  function added to it as a defect.
- **Supply-chain risk is the kit's main risk.** The allow-list, frozen installs,
  SHA-pinned Actions, and provenance bound it; they do not remove it. A
  compromised publishing credential or Action is a player-facing incident
  ([runbook](../runbook/client-kit-release.md)).
- **Contract copies can drift.** The lock file, the offline hash check, and the
  drift job make drift visible; they do not make it impossible.
- **The kit releases on its own cadence**, with a compatibility statement per
  release (the Play API prefix, the Snapshot schema, the vector set).
- **The e2e suite needs the private preview stack for the preview run.** It runs
  from a job owned by the backend repository at a pinned kit commit, and against
  a fake Play API in this repository's CI.

### Dependency table

| Package                                                                                                                                                                              | Kind                         | Why                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@noble/curves`                                                                                                                                                                      | runtime, `signing` only      | secp256k1 signing and recovery with RFC 6979                                                                                                                                                                                                                                          |
| `@noble/hashes`                                                                                                                                                                      | runtime, `signing` only      | Keccak-256 and SHA-256                                                                                                                                                                                                                                                                |
| `typescript`, `vite`, `vitest`, `jsdom`, `oxlint`, `oxfmt`, `@playwright/test`, `@axe-core/playwright`, `@changesets/cli`, `openapi-typescript`, `json-schema-to-typescript`, `pnpm` | development only             | compile, build, test, DOM for component tests, lint, format, accessibility checks, release notes, and the generated types                                                                                                                                                             |
| `wireit`                                                                                                                                                                             | development only             | task orchestration and build and test caching without a separate orchestrator; no cache in CI, no secret                                                                                                                                                                              |
| `@types/node`                                                                                                                                                                        | development only             | type definitions of the Node APIs used by the tooling and the e2e code (a type package; the libraries use none)                                                                                                                                                                       |
| `tsdown`                                                                                                                                                                             | development only             | builds the packages' `dist/` (bundled ESM, declarations, source maps) with a separate chunk per entry; no companion package, no install script                                                                                                                                        |
| `@changesets/changelog-github`                                                                                                                                                       | development only             | the changelog generator of changesets: entries link to the pull request, commit, and author; used by `changeset version` in the release job                                                                                                                                           |
| `tsx`                                                                                                                                                                                | development only             | runs the TypeScript scripts under `tools/` with one behavior across Node versions; no lifecycle script (its `esbuild` install script is denied)                                                                                                                                       |
| `stylelint`                                                                                                                                                                          | development only             | lints the CSS of the apps for correctness and the CSP-driven constraints; hand-written config, no shared config package or plugin                                                                                                                                                     |
| `undici`                                                                                                                                                                             | development only, transitive | the HTTP client `openapi-typescript` 6.x depends on; never used by the generator, and held at 6.29.1 for the generator only (the scoped pnpm override `openapi-typescript>undici`) because earlier releases have published advisories ([ADR-004](./ADR-004-openapi-typescript-6.md))  |
| `ws`                                                                                                                                                                                 | development only, transitive | the WebSocket library `miniflare` (inside `wrangler`) depends on; held at 8.23.0 by a scoped pnpm override (`miniflare>ws`) for an advisory in every earlier release; never imported by the kit; the override goes when `miniflare`'s declared range excludes the vulnerable versions |
| `wrangler`                                                                                                                                                                           | development only             | the Cloudflare Pages deploy (`wrangler pages deploy`) in the Pages workflow's deploy job only; its `workerd` install script is denied ([ADR-008](./ADR-008-pages-deploy-with-wrangler.md))                                                                                            |

`openapi-typescript` stays on 6.x because 7.x needs the TypeScript 5 compiler
API, which the kit's `typescript` 7 does not have
([ADR-004](./ADR-004-openapi-typescript-6.md)). `chokidar@4.0.3`, which `wireit`
needs and which was published without provenance, is the one `no-downgrade`
trust exception; it goes when `wireit` moves off `chokidar` 4.

## References

- [specs/client-kit.md](../specs/client-kit.md),
  [specs/wrapper.md](../specs/wrapper.md),
  [runbook/client-kit-release.md](../runbook/client-kit-release.md).
- Backend-owned contracts, by name and version: the Play API `/play/v1`; the
  Snapshot schema `se.snapshot/1`; the signed-action spec; the signing vectors.
