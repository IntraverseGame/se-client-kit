# The `contracts` package

Part of the [Client kit spec](../client-kit.md), section
[Contract](../client-kit.md#contract).

`contracts` holds the **data** the kit vendors from the backend and **nothing
else**. It has no logic: no validator, no client, no encoder, no helper. The
logic packages read it and never write to it.

- **Fun Mode (ADR-021).** The contracts carry demo play as the backend's Fun
  Mode defines it: `SessionContext.mode` (`se.snapshot/2`, an enum of `real` and
  `demo`, sent only as `demo`), `RedeemResponse.mode` (`demo` only; the play
  client keeps dropping it), `RoundVerification.demo` (`true` only for a demo
  round), and the `context-mode-*` Snapshot vectors (one valid, two invalid).
  They arrive by sync like any other change; nothing here is edited by hand.
- **Contents.** The Play API and verify API OpenAPI documents (those two only),
  the Snapshot JSON Schema, the signing vectors, the Snapshot vectors (`valid/`,
  `invalid/`, `signature/`, `typed-data/`, the canonical `typedData` bytes of
  signed actions, and `signed-action/`, signed actions made by an independent
  signer from a public test key: the same public development key as
  `packages/signing/src/fixtures/keys.ts`, anvil account 3, test-only and never
  funded, embedded in the vector and never edited out; with `keys.ts` these are
  the only files that may hold it, per AGENTS.md), the public vector sets of the
  SuperEngine fairness kernel, kernelVersion 1 (`kernel/public/v1/seed`,
  `kernel/public/v1/shuffle-draw`, `kernel/public/v1/steps-derive`,
  `kernel/public/v1/derive`, `kernel/public/v1/round-secret-hash`,
  `kernel/public/v1/coin-flip-payout`, `kernel/public/v1/weighted-draw`,
  `kernel/public/v1/book-draw`, `kernel/public/v1/book-table-commitment`,
  `kernel/public/v1/book-seed`, and `kernel/public/v1/steps-payout`; data for
  the verify page's tests, with no kernel logic here), the recorded verify
  bodies `verify/v1/<case>` (`steps-cancel`, `steps-cash-out`, `steps-expired`,
  `steps-full-depth-win`, and `steps-loss`: the verify API's answers for five
  recorded steps rounds; `batched-config` and `batched-book`: its answers for
  two recorded rounds with a batched record; test data read by the verify page's
  tests), the key-delegation contract `key-delegation/v1` (its notices,
  `key-delegation/v1 notices`, which the shell, the signing page, and the verify
  page read at run time, and its vectors, `key-delegation/v1 vectors`, which
  `signing`, the shell, and the e2e suite replay in tests), the signed start's
  vectors `player-start/v1` (`player-start/v1 vectors` and
  `player-start/v1 receipt vectors`, which `signing` replays in tests), the
  types generated from the documents and the schema (`openapi-typescript` for
  the OpenAPI documents, with `exportType` so every object is a `type` alias,
  and `emptyObjectsUnknown` so an object schema without properties is a record
  of `unknown` values; a leftover `export interface` fails the generation;
  `openapi-typescript` is pinned at 6.7.6, which has no TypeScript dependency,
  reads the document from a `file:` URL, and is given a `fetch` that refuses, so
  a reference outside the document fails the generation; every `$ref` in the
  vendored documents is local, which a test checks
  ([ADR-004](../../decisions/ADR-004-openapi-typescript-6.md));
  `json-schema-to-typescript` for the Snapshot schema, which gives the
  structural types only: the conditional blindness rules stay with the validator
  in `snapshot`; its `export interface` declarations are rewritten as
  `export type` aliases after generation, since it has no option for that, and
  its "This interface was referenced by ..." notes are dropped from the doc
  comments; an interface that extends another, or a note in another shape, fails
  the generation), each Snapshot schema without its annotations (the generator
  drops every `title`, `description`, `$comment`, and `examples` of a schema
  object, following the schema's structure: a key of `properties` or `$defs` is
  a name, so `PlayProblem`'s `title` property stays, and `const`, `enum`, and
  `default` data is kept; the validation keywords keep their order and their
  pointers, so every value gets the document's result and issues, which a test
  in `snapshot` checks over every vector and seeded mutations of them), the
  **lock file** `contracts.lock.json` (source, source commit, and SHA-256 per
  artifact), and the input of the drift-check job (the lock file itself,
  compared with the manifest each environment serves:
  [The contracts drift job](./the-contracts-drift-job.md)). Generated files are
  committed and never edited by hand.
- **Two entry points** (`package.json` `exports`):
  - the **runtime entry** (`.`) exports the schemas, each Snapshot schema
    without its annotations, and the generated types. It is the only entry any
    production code may import;
  - the **test-only entry** (`./testing`) exports the vectors. Only test files
    may import it, and the Wrapper's local design system page
    (`apps/wrapper/dev/`, served by `pnpm dev:design`, never built or shipped).
- **Source layout (pinned).** Inside `packages/contracts/src/`, the **runtime
  sources** are `index.ts` (the runtime entry), `schemas/` (the vendored OpenAPI
  documents, `schemas/play.v1.openapi.yaml` for `/play/v1`, the Snapshot schema,
  and the key-delegation notices, `schemas/key-delegation/v1/notices.json`), and
  `generated/` (the generated types, and the Snapshot schemas without their
  annotations). The **test-only sources** are `testing.ts` (the test-only entry)
  and `vectors/`: every vendored vector (`vectors/signing.json`, from the
  contracts repository's `test/vectors/signing.json`; `vectors/snapshot/valid/`,
  `vectors/snapshot/invalid/`, `vectors/snapshot/signature/`,
  `vectors/snapshot/typed-data/`, and `vectors/snapshot/signed-action/`; and
  `vectors/kernel/v1/`, the fairness kernel's `seed.json`, `shuffle-draw.json`,
  `steps-derive.json`, `derive.json`, `round-secret-hash.json`,
  `coin-flip-payout.json`, `weighted-draw.json`, `book-draw.json`,
  `book-table-commitment.json`, `book-seed.json`, and `steps-payout.json`,
  recorded in the lock under their set ids; `vectors/verify/v1/`, the seven
  bodies' files, recorded under their manifest names (`verify/v1/steps-cancel`,
  and so on, one group each); `vectors/key-delegation/v1/vectors.json`, recorded
  as `key-delegation/v1 vectors`; and `vectors/player-start/v1/`, the files
  `vectors.json` and `start-receipts.json`, recorded as
  `player-start/v1 vectors` and `player-start/v1 receipt vectors`), and any
  module that only the test-only entry uses. Nothing else belongs in `src/`. A
  module that both entries import is a runtime module by definition, so it lives
  under `schemas/` or `generated/` and holds no vector data. (`test/vectors/...`
  is the path in the backend's contracts repository, which is already public by
  name; `contracts.lock.json` records each artifact's public name and the path
  in this package, never a path inside a private repository.) The runtime
  modules are `schemas/snapshot.ts` (the schema as data of unknown shape),
  `schemas/key-delegation-notices.ts` (the notices document as data of unknown
  shape, exported as `keyDelegationNotices`; its readers check it with
  `signing`'s `readKeyDelegationNotices`, since `contracts` holds no logic),
  `generated/snapshot.ts` (its structural types),
  `generated/snapshot-validation.ts` and `generated/snapshot-v2-validation.ts`
  (each Snapshot schema without its annotations, as data of unknown shape,
  exported as `snapshotValidationSchema` and `snapshotValidationSchemaV2`:
  `snapshot`'s validators and the verify page read these, so a bundle carries
  the rules without the prose, while `snapshotSchema` and `snapshotSchemaV2`
  stay the documents as vendored), and `generated/play.ts` and
  `generated/verify.ts` (the Play API and verify API documents' types; the
  documents themselves, `schemas/play.v1.openapi.yaml` and
  `schemas/verify.v1.openapi.yaml`, are not imported by any module, only read by
  the generator); the test-only module is `vectors/catalog.ts`, generated, which
  imports every vector and exports `signingVectors`, `snapshotVectors` (`valid`,
  `invalid`, `signature`, `typedData` from `typed-data/`, and `signedAction`
  from `signed-action/`), and `kernelVectors` (`v1` from `kernel/v1/`, keyed by
  file name: `seed`, `shuffle-draw`, `steps-derive`, `derive`,
  `round-secret-hash`, `coin-flip-payout`, `weighted-draw`, `book-draw`,
  `book-table-commitment`, `book-seed`, and `steps-payout`), `verifyBodies`
  (`v1` from `verify/v1/`, keyed by file name: the seven cases above),
  `keyDelegationVectors` (`v1`, the `key-delegation/v1 vectors` file as data of
  unknown shape), and `playerStartVectors` (`v1` from `player-start/v1/`, keyed
  by file name: `vectors` and `start-receipts`).

- **Tarball.** What is published is the allow-list of check 3 below. The
  manifest still exports `./testing` for the kit's own tests; the published
  package has no such file. `contracts.lock.json` is not in the tarball: it
  stays in this repository, and each release's notes state the contracts it was
  built against.
- **Public types.** The runtime entry names its public types one by one; a new
  definition in a vendored schema becomes public API only when it is added
  there, and a test fails while a generated type is neither exported nor
  deliberately left out. `Snapshot1` is left out: it is the generator's
  structural copy of `Snapshot`, which the schema refers to from
  `PlayProblem.snapshot`; so is `Amount1`, its structural copy of `Amount` for
  `Snapshot.payout` (a `$ref` with a description of its own, which the generator
  emits as a type of its own); so are `StartReceipt1` and `StartReceipt2`, the
  generator's structural copies of `StartReceipt` (the Snapshot's and
  `PlayProblem`'s `startReceipt`). The Snapshot schema's signed-start
  definitions are exported as `BookStart`, `BookStartFallback` and
  `StartReceipt`. The Snapshot schema's key-delegation definitions are exported
  as `SnapshotKeyDelegation` (renamed on export, so it never meets `signing`'s
  own `KeyDelegation` type, the delegation as the wallet signs it) and
  `KeyDelegationDomain`; the Play API document's `KeyDelegationRequest` and the
  verify API document's `KeyDelegationEvidence` stay inside `PlayApiComponents`
  and `VerifyApiComponents`, with no public type name added. The Play API
  document's types are its three roots, renamed on export: `PlayApiPaths` (by
  path and method), `PlayApiOperations` (by `operationId`), and
  `PlayApiComponents` (its schemas and responses); its empty `webhooks`,
  `$defs`, and `external` are left out. The generator appends one more type,
  `operationRoutes` (exported as `PlayApiOperationRoutes`): each operation's
  literal path and method by `operationId`, read from the generated `paths`,
  since two operations of one shape (a move and a cash-out) are the same type
  structurally and `paths` alone cannot tell them apart; a `paths` member it
  cannot read fails the generation. The document embeds a copy of the Snapshot
  schema's definitions, so `PlayApiComponents["schemas"]["Snapshot"]` duplicates
  `Snapshot`; `play-client` never reads it (a Snapshot answer stays `unknown`).
  The verify API document's types are named the same way: `VerifyApiPaths`,
  `VerifyApiOperations`, `VerifyApiComponents`, and `VerifyApiOperationRoutes`
  (two operations: `getRoundVerification`, `GET /verify/v1/rounds/{roundId}`,
  and `getVerifierStatus`, `GET /verify/v1/status`). The document is its own: it
  embeds no Snapshot, its `Amount` is an object (`amount` as a base-10 string of
  base units, `currency`, `decimals`), its `Kernel` carries the round's kernel
  `version`, and its errors are `application/problem+json`. The lock records its
  public name, `verify/v1 OpenAPI document`. Its `BookVerification` carries the
  mode's rows as the optional `table` (`BookTableRow`: `id`, `weight`,
  `multiplierMilli`), in `VerifyApiComponents` with no public type name added
  ([How the kit gets its contracts](./how-the-kit-gets-its-contracts.md), rule
  4).
- **Display numbers are not amounts.** The generated Snapshot types carry two
  JSON numbers from the contract: `Amount.normalized` and `Multiplier`, both
  display-only by the contract's own definition. They are never an input to
  arithmetic on an amount; amounts are `Amount.value`, a string of base units,
  read as `bigint` (the money rule in `AGENTS.md`). The validator and amount
  readers in `snapshot` follow this, and so does the Play API document's copy of
  the same definitions. The `CreateRoundAuth` integers (`entropyChainId`,
  `prepareWindow`, `domain.chainId`, and `newRound`'s `gameId`, `gameVersion`,
  `circuitVersion`) are JSON numbers bounded by the schema at or below 2^53 - 1
  and are not amounts; `newRound.betAmount` and `expiry` are strings (`Uint128`,
  `Uint256`), read as `bigint`.
- **Vectors never reach a browser bundle.** Three checks, all required:
  1. a lint rule (an import restriction) fails any import of the test-only entry
     from a file that is not a test file or a test helper, and
     `pnpm check:contracts` fails a non-test source file that imports it
     directly or reaches it through any chain of relative imports (a production
     file that imports a fixture that imports the entry), naming the file and
     the chain; the dev page `apps/wrapper/dev/` is exempt from both;
  2. the build fails when a vector would reach an output.
     - **The Wrapper and the verify page** (`apps/verify`) use a Vite plugin
       (`tools/test-only-entry-guard.ts`, shared by both builds, and part of the
       worker pipeline `worker.plugins`, so `new Worker(new URL(...))`,
       `?worker`, `?sharedworker`, and their `&inline` and `&url` forms are
       covered) that fails the build, and the dev server's module requests, the
       moment a module in the graph, direct or transitive, (a) is the specifier
       `@intraverse/se-client-contracts/testing`, (b) resolves to or loads a
       path under `contracts/{dist,src}/{testing,vectors}` (case-insensitive: a
       relative import, a `?raw` or `?url` import, what `import.meta.glob`
       expands to), or (c) writes such a path in its text, which catches
       `new URL("<path>", import.meta.url)` assets and CSS and HTML `url()` and
       `src` paths. Script modules are parsed with Vite's `parseAst` and every
       string literal and template element is tested by its decoded value, as is
       and normalized (backslashes, `//`, `/./`, `x/..`); a project script the
       parser cannot parse is refused. Other modules (CSS, HTML, JSON) are
       tested as written, with HTML character references, percent-sequences, and
       both decoded, each also normalized. A comment or string that merely
       mentions such a path fails the build on purpose. A project stylesheet
       that mentions `@import`, or a CSS Modules `composes: x from "./y.css"`,
       is refused (Vite reads the file itself, bypassing every plugin).
       Third-party code under `node_modules` is covered by the resolve layer,
       not the literal scan.
     - The guard is off only under Vitest (`command: "serve"`), and cannot be
       turned off for a build: a build with `VITEST` set, in any mode but
       `production`, with `NODE_ENV` other than `production`, or with
       `VITE_USER_NODE_ENV` set is refused, and the build reads no env files,
       which keeps the release artifact one build with one digest
       ([supply chain](./supply-chain.md); `build-refusals.test.ts`). A new
       plugin pipeline in the Wrapper's config must add the guard. Real Vite
       builds over fixtures prove each case
       (`apps/wrapper/src/test-only-entry-guard*.test.ts`).
     - **Not covered:** a path assembled at run time, and the dev server's
       dependency pre-bundling (dev only, nothing ships). The guard does not
       look at `public/`, which Vite copies verbatim into `dist/` (the Wrapper
       has none); the output canary catches a vector copied there.
     - **The output canary** (`pnpm check:build-output`, part of `pnpm check`
       and the `build` job) is independent of the input syntax: it fingerprints
       every file under `packages/contracts/src/vectors/**` (and the compiled
       `dist/testing.js` when present) and fails if any emitted file in any
       `dist/` (the test-only chunks of `contracts` itself excluded) is a
       byte-for-byte copy of a vector (SHA-256, so a renamed file does not
       matter) or contains a vector's exact content, its minified JSON form, the
       JSON-escaped form of either (a source map's `sourcesContent`), or its
       base64 form (a data URI), with the trailing newline trimmed and LF or
       CRLF line breaks. The substring forms apply only to vectors of at least
       64 bytes. A missing `packages/contracts/src` fails the check. **Limits:**
       data transformed so that none of those forms remains (a JavaScript
       literal with unquoted keys, a re-encoded, compressed, wrapped-base64,
       hex, or UTF-16 copy) and a vector below the minimum size inlined into
       another file are not detected; the lint rule, the guard, the
       runtime-graph check, and review cover those.
     - **The libraries** are covered by `pnpm check:build-output` as an
       allow-list over the `contracts` runtime entry (tsdown bundles, so a
       vector has no file of its own in `dist/`). It follows the import graph of
       `dist/index.js` and `dist/index.d.ts` (relative specifiers in quotes and
       substitution-free templates; a computed `import()` is not followed, but
       the canary still scans every emitted file) and reads every chunk's source
       map. The test-only chunk must not be reachable; no runtime chunk imports
       a `contracts` subpath by name; every reachable chunk has a source map
       unless its lines are only blanks, line comments, and pure re-exports or
       imports; a map lists at least one source and has no `sourceRoot` other
       than empty or `.`; a source that climbs above the package root fails; and
       every source is a runtime source (`src/index.ts`, `src/schemas/`,
       `src/generated/`). It also requires every `package.json` `exports` target
       to exist in `dist/`, fails if another package's output mentions the
       test-only entry, and fails on any test file, build state, or file in a
       package `dist/` that is not a `.js` (with its `.js.map`) or a `.d.ts`.
       **Known limit:** a namespace re-export (`export * as ns from ...`) in the
       `contracts` runtime source makes rolldown emit a helper chunk with code
       and no source map, so the check fails closed; use named re-exports.
       **Residual weakness:** the check trusts the source maps; the lint rule,
       the guard, and review are the other layers.
  3. the published `contracts` tarball excludes the test-only entry (the `files`
     field). Every library's `files` restricts its tarball to its `dist` output
     (npm always adds `package.json` and the README): `["dist"]` for `signing`,
     `snapshot`, `play-client`, and `shell`, and for `contracts` an allow-list
     that fails closed: `dist/index.js`, `dist/index.js.map`, `dist/index.d.ts`,
     and `dist/runtime/`. Its tsdown config writes a shared chunk to
     `dist/runtime/` only when every module in it is a runtime source, and any
     other chunk to `dist/chunks/`, which is never published.
     `pnpm check:package-files` (part of `pnpm check` and the `build` job)
     evaluates each `files` against the built `dist/`: every file the runtime
     entry loads must be selected, and in `contracts` nothing else
     (`tools/package-files.test.ts` holds the manifests to the same rules
     without a build). The release dry run's tarball check
     (`tools/package-tarball.ts`, on the `pnpm pack` output) reads what npm
     would serve: each package contains its `package.json`, `README.md`, and
     `LICENSE` and otherwise only `dist/` files its `files` selects; no
     `devDependencies`; every `exports` target present except `./testing`, which
     must be absent, as must any `testing` or `vectors` path; the build-output
     checks and canary pass over every packed file; and the packed packages
     import in Node while `./testing` does not resolve.
- **Dependencies.** `contracts` depends on no other kit package and has no
  runtime dependency. `snapshot`, `play-client`, and `shell` (for the
  key-delegation notices alone) depend on its runtime entry, and so do the
  `verify` and `signing-page` apps; the test-only entry has these consumers,
  **all of them tests and all of them development dependencies**: the unit tests
  of `signing`, `snapshot`, and `shell`; the Wrapper's component tests; the
  verify page's unit tests (the fairness kernel's and the key-delegation
  vectors); the signing page's unit tests (the key-delegation vectors); and the
  e2e suite (its fake Play API and the replay wallet of T-50), plus one
  development-only non-test consumer: the Wrapper's local design system page
  (`apps/wrapper/dev/`, which reads the Snapshot fixtures; its Vite config
  refuses a build). It never reaches a published tarball or a browser bundle
  (the three checks above).
- **Replaceable by design.** The backend publishes the files the kit vendors at
  public locations with a manifest of their hashes, not as a package; that
  publication does not replace the copies (ADR-001): the kit keeps vendoring
  them, and the `contracts-drift` job compares the lock with what each
  environment serves ([The contracts drift job](./the-contracts-drift-job.md)).
  If the backend ever publishes its contracts as a package (which would need its
  own ADR), `contracts` is the one package that is replaced by that dependency
  (or becomes a thin re-export of it). No logic package changes, because none
  holds a copy or an import path of its own.
- **The lock file lives here.** A contract sync touches one package.

## The player-seeded start's files

The package vendors, beside the rest, the Snapshot schema `se.snapshot/2` with
its generated types and its `valid/` and `invalid/` vectors, the vectors
`round-commitment/v1`, `player-start/v2` (its vectors and its receipt vectors),
and the kernel's `round-seed` file (the `kernel/v1` folder group picks it up),
and the batched record's vectors `record-statement/v1`, `batch-head/v1`, and
`anchoring/batch/v1` (its `leaf` and `batch` files). A sync that asks for the
flag that allows a vector change means something already published was edited,
and stops. The catalog types, the lock tests, and the set lists in `AGENTS.md`
follow. A set is retired by one release that removes it from the lock, the
catalog, and the package, never by an in-place edit (ADR-015, decision 6); a
retired name is never published again.
