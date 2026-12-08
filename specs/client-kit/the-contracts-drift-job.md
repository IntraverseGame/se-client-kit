# The contracts drift job

Part of the [Client kit spec](../client-kit.md), section
[Contract](../client-kit.md#contract): rule 3 of
[How the kit gets its contracts](./how-the-kit-gets-its-contracts.md).

## Purpose

The kit vendors each contract file from a pinned commit (rule 1), and the
`contracts` job checks offline that the copies match `contracts.lock.json` (rule
2). That proves the copies are what the kit pinned, not that they are what the
backend serves. The `contracts-drift` job closes that gap: on a schedule, it
reads the manifest the backend publishes on each environment's public origin and
compares every entry of the lock with it, by name and SHA-256.

It reads public files only, sends no credential, holds none for any repository,
and changes nothing (the lock included): it reports, and a person runs the sync
([runbook](../../runbook/client-kit-release.md#sync-a-contract-into-the-kit)).
It is not a test. It is never part of `pnpm check`, of `ci-ok`, or of the
release.

## Scope

In scope: the lock entries whose source is the backend, which publishes them:
the Play and verify OpenAPI documents, the Snapshot schema `se.snapshot/1` and
its vectors (`valid/`, `invalid/`, `signature/`, `typed-data/`,
`signed-action/`), the fairness kernel's public sets (`kernel/public/v1/*`), and
the Solana entropy reads (`entropy/v1/solana/*`), and the `key-delegation/v1`
notices and vectors.

Out of scope:

- **The signing vectors** (`test/vectors/signing.json`). The contracts
  repository owns and releases them, and the backend does not publish them. The
  job lists their entry as not covered. Their drift is checked by the person who
  runs the sync, until that repository publishes them at a public location with
  a content hash; no such location exists today, and the manifest of the backend
  lists none.
- **The sync itself.** The job opens no pull request and copies nothing. The
  sync still reads committed files from a local checkout at a ref (rule 1), so
  the lock keeps naming the exact source commit.
- **The backend's own check** of this repository's public lock file, which stays
  as it is.

## Where the contracts are published

The backend serves each file it publishes, and a manifest that lists them, under
`/swagger/` on the public origin of each environment, without authentication
(its `specs/contract-publication.md` owns the locations). Each file is served as
the exact bytes committed at its source, so one file has one SHA-256 in every
environment. Each file has a strong ETag, the manifest is served with
`Cache-Control: no-cache`, and the version segment is part of the path. The
`<class>` of a vector is `valid`, `invalid`, `signature`, `typed-data`, or
`signed-action`.

| Published file                                       | Location (a path on the environment's public origin)        | Name in the manifest (the lock's `sourceName`) |
| ---------------------------------------------------- | ----------------------------------------------------------- | ---------------------------------------------- |
| The manifest                                         | `/swagger/contracts/manifest.json`                          | not listed                                     |
| The `/play/v1` OpenAPI document                      | `/swagger/play.yaml`                                        | `play/v1 OpenAPI document`                     |
| The `/verify/v1` OpenAPI document                    | `/swagger/verify.yaml`                                      | `verify/v1 OpenAPI document`                   |
| The `se.snapshot/1` schema                           | `/swagger/contracts/snapshot/v1/se.snapshot.v1.schema.json` | `se.snapshot/1 schema`                         |
| An `se.snapshot/1` vector                            | `/swagger/contracts/snapshot/v1/vectors/<class>/<file>`     | `se.snapshot/1 vectors/<class>/<file>`         |
| A Solana entropy read                                | `/swagger/contracts/entropy/v1/solana/<case>.json`          | `entropy/v1/solana/<case>`                     |
| A public set of the fairness kernel, kernelVersion 1 | `/swagger/contracts/kernel/v1/<set>.json`                   | `kernel/public/v1/<set>`                       |
| The `key-delegation/v1` notices                      | `/swagger/contracts/key-delegation/v1/notices.json`         | `key-delegation/v1 notices`                    |
| The `key-delegation/v1` vectors                      | `/swagger/contracts/key-delegation/v1/vectors.json`         | `key-delegation/v1 vectors`                    |
| The PlayerStart vectors                              | `/swagger/contracts/player-start/v1/vectors.json`           | `player-start/v1 vectors`                      |
| The PlayerStart receipt vectors                      | `/swagger/contracts/player-start/v1/start-receipts.json`    | `player-start/v1 receipt vectors`              |

The kit vendors both PlayerStart files (RFC-008's `signing` slice); a changed
one is a changed vector. The job reads the manifest only: a file's location
matters to a person who reads it, not to the comparison, which goes by name.

**Production.** Staging's edge is verified by a real fetch (the manifest's 192
files, every SHA-256 matching; #138). Production's configuration is meant to
forward `/swagger` by one prefix rule, not a list of files, which would make a
newly published file need no edge change; but that is not yet applied or fetched
through the production hostname, and production's edge is not brought up. A
check is a precondition: at production cutover and after each deploy, fetch the
manifest and every listed file through the production hostname and compare each
SHA-256 (not yet run). Bringing up the production edge is the infrastructure
owner's step, and that action stays open until the check passes. Until then,
leave production's origin secret unset: the job skips an unset origin. Set while
production does not serve the files, production fails as an environment the job
could not check.

**Versions.** Every published file belongs to one version of its contract, which
its name states: `play/v1`, `verify/v1`, `se.snapshot/1`, `kernel/public/v1`,
`entropy/v1`, `key-delegation/v1`, or `player-start/v1`. Within a version a file
changes only additively (rule 4): it keeps its name and location, and its
SHA-256 changes. A breaking change is a new version under a new name and
location, and the old version's location keeps serving through its deprecation
window ([Errors and edge cases](../client-kit.md#errors-and-edge-cases)).

## The manifest

A JSON object:

- `manifestVersion`: the integer 1. A change a reader of version 1 could not
  read raises it.
- `files`: an array with one entry per published file, the manifest itself
  excepted. Each entry has `name` (the public name, as in the table above),
  `path` (the absolute path on the same origin), and `sha256` (the SHA-256 of
  the exact bytes that path returns, as the decoded body: after any content
  encoding such as gzip is removed; 64 lowercase hex digits). These are the
  committed source bytes, the same in every environment. No two entries share a
  `name` or a `path`.

**The name grammar.** A `name` is 1 to 200 characters, each an ASCII letter, a
digit, a space, `.`, `/`, `-`, or `_`, and its first character is a letter or a
digit (`^[A-Za-z0-9][A-Za-z0-9 ./_-]{0,199}$`). Every name the lock pins fits it
(for example `play/v1 OpenAPI document`, `se.snapshot/1 vectors/valid/<file>`,
`kernel/public/v1/seed`; a test holds every pinned name to it). A name the
backend publishes outside it refuses the whole manifest, so the run fails and
the grammar is revisited with the backend. The grammar keeps what the job prints
from the manifest to characters that cannot open an annotation command, a
Markdown or HTML construct, or a new line.

The job ignores members it does not know (a new optional member is additive). It
refuses, as a manifest it cannot read: a body that is not JSON, a
`manifestVersion` other than 1, a `files` that is not an array, an entry without
a string `name`, `path`, or `sha256`, a `name` that breaks the name grammar, a
`path` that does not start with `/`, a `sha256` that is not 64 lowercase hex
digits, and two entries with one `name` or one `path`. A manifest with one bad
entry is refused whole: the job prints nothing from it, the bad entry included.

## What it compares

Its inputs are `packages/contracts/contracts.lock.json` at the commit of `main`
the run checked out, the groups of `tools/contracts-groups.ts` (which entries
are vectors), and the manifest of each environment. It matches each lock entry
whose `source` is the backend repository (its `source` in the lock) with the
manifest entry of the same name (`sourceName` equals `name`) and compares their
SHA-256. It does not download the files, and it does not compare the lock's
`sourceCommit`: the manifest names no commit.

**What a hash cannot tell.** A different SHA-256 says that the bytes differ, not
whether the change is additive or breaking, and the job does not claim to know.
It rests on two facts it can read without opening a file. First, the name states
the version, and the backend's rule is that within a version files change only
additively and that a breaking change is a new version at a new name and
location; so a changed hash under a name the kit pins is a change within its
version, and a new version, or a pinned name that is gone, is the visible sign
of a break. Second, the kit's own rule 1: a released vector file is never
edited, so a changed hash of a vector file contradicts the kit's rule, whatever
the backend calls it. The job therefore reports a difference as drift, names the
file's version (it is in the name), and leaves the diff to the sync: it never
calls a change "additive" or "breaking" by its content.

| Finding          | When                                                                                                                                       | Severity |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| in sync          | a pinned name is served with the same SHA-256                                                                                              | none     |
| `drift-document` | a pinned OpenAPI document, the Snapshot schema, or the key-delegation notices is served with another SHA-256 (a change within its version) | warning  |
| `drift-vector`   | a pinned vector file, kernel set, Solana entropy read, or the key-delegation vectors is served with another SHA-256                        | failure  |
| `missing`        | a pinned name is not in the manifest                                                                                                       | failure  |
| `new-version`    | a name in the manifest is not pinned, and the lock pins its contract only at other versions (for example `se.snapshot/2 schema`)           | failure  |
| `not-vendored`   | any other name in the manifest that is not pinned (a new vector, a new kernel set, a contract the kit does not use)                        | warning  |
| `not-covered`    | a lock entry whose source is not the backend (the signing vectors)                                                                         | notice   |

A name's contract and version are read from it: the contract is what precedes
its version segment (`play`, `verify`, `se.snapshot`, `kernel/public`,
`entropy`, `key-delegation`, `player-start`), the version is the segment itself
(`v1`, `1`). A name without a version segment is `not-vendored` at most.

- **`drift-document`** is a change within a version, additive by the backend's
  rule: the kit syncs it. It is also what the job sees when the kit synced first
  and the environment has not deployed that change yet, so it is a warning.
- **`drift-vector`**: the served file was edited, or the kit's copy is wrong.
  Before the first release the backend may still edit a vector (rule 1's
  `--allow-vector-change`), and the failure stays until the kit has synced it
  and the environment serves it.
- **`missing`**: the backend removed the file or retired its version, which a
  released version never does, or the kit synced a file the environment has not
  deployed yet (kit first). The job cannot tell the two apart; both fail until
  they are settled, and the person who reads it checks which.
- **`new-version`**: a breaking change published at a new location. The old
  version keeps serving through its deprecation window, so nothing the kit pins
  is wrong yet, and the run fails so that moving to the new version is decided
  and not missed.
- **`not-vendored`**: the kit syncs what it needs; it is not an error that the
  backend publishes more than the kit uses.

## When it runs

- Once a day, on a schedule (`schedule`, at a fixed minute that is not on the
  hour), and on demand (`workflow_dispatch`), from `main` only (the job's
  condition is the ref `refs/heads/main`, so a manual run from another branch
  does nothing).
- Never on a pull request or a push: a sync pull request is often ahead of the
  deployments (kit first), and the answer depends on what is deployed, not on
  the change. A pull request from a fork has no secrets, so the job could not
  check anything there either.
- A drift report never blocks a merge, a release, or a deploy.

## The environments it checks

Staging and production, each by the origin of its API (`https:`, the host, and
an optional port, with no path, so no trailing `/`). An origin is an internal
hostname, so it is never written in this repository, in a log, or in a report.
The two origins are **repository secrets** (Settings, Secrets and variables,
Actions, Secrets), `CONTRACTS_ORIGIN_STAGING` and `CONTRACTS_ORIGIN_PRODUCTION`.
They are not credentials; they are secrets so that Actions masks them in every
log, which a variable would not. The workflow reads them through `secrets.*`
into the one step's environment and nowhere else, and the job needs no GitHub
environment. A workflow that runs on a pull request from a fork gets no secrets;
this one does not run on a pull request at all (see
[When it runs](#when-it-runs)): only on `schedule` and `workflow_dispatch`, from
`main`, in this repository.

- An environment whose secret is unset or empty is skipped, with a notice in the
  log, the summary, and an annotation. The job never fails for it, even when
  both are unset: it checked nothing and says so.
- A value that is not an `https:` origin (another scheme, a path, a trailing
  `/`, a query, a fragment, or user information) fails that environment before
  any request is made. A trailing `/` is refused, not trimmed, as the Pages
  deploy refuses it in its origin secrets.
- One environment's failure never stops the other's check.

## Requests

- One `GET` of the manifest per environment per run, with
  `Accept: application/json` and a `User-Agent` that names the job
  (`se-client-kit-contracts-drift`). No cookie, no `Authorization`, no
  credential of any kind.
- A redirect is an error (`redirect: "error"`). A request times out after 30
  seconds. A network error, a timeout, or a 5xx is retried once, 30 seconds
  later; a 4xx is not retried. A body over 1 MiB is refused: the job counts the
  bytes as it reads the body and stops at the limit, whatever `Content-Length`
  says (the header may be absent or wrong).
- The body is data: parsed as JSON and checked as above, never evaluated,
  written to the repository, or echoed.

The backend expects no particular `User-Agent`. An edge that challenges, blocks,
or rate-limits the runner answers with a 4xx or a 5xx, which fails that
environment as could not check; the first run by hand (runbook) shows it.

## What it reports

- **The run log** is the complete record: one line per finding other than in
  sync, `<environment>: <finding> <name> kit=<12 hex> served=<12 hex>` (a `-`
  for a hash the side does not have), and one line per environment that was
  skipped or could not be checked. Each line starts with the environment label,
  so no line can start a workflow command.
- **The job summary.** Per environment: whether it was checked, skipped, or
  could not be checked; the count of in sync and of each finding (always
  complete); and one row per finding other than in sync: the finding, the name,
  and the two hashes (each its first 12 hex digits). The name and the served
  hash come from the manifest, so they are printed only after the manifest
  passed its checks (the name grammar, 64 hex digits); the kit's hash comes from
  the lock, which is public already.
- **The summary is bounded.** The job writes at most 100 rows per environment,
  failure findings first, then warnings, then notices (the findings are sorted
  that way). When rows are cut, the section says so: the list is incomplete, and
  how many findings are in the run log only. A row is at most about 300 bytes (a
  name of at most 200 characters), so the summary stays far below GitHub's 1 MiB
  limit.
- **A name is a code span.** The name grammar allows no backtick, `|`, `\`, `<`,
  or line break, so the span cannot close early, split the cell, or hold markup,
  and nothing in a code span is autolinked (a name such as `www.example.com`
  stays text). Every other cell is a finding id, a fixed text, or hex digits.
- **Annotations, grouped.** One annotation per environment and finding kind, not
  one per finding (GitHub keeps at most 10 of each severity per step):
  `::warning::` for a warning kind, `::error::` for a failure kind or an
  environment it could not check, `::notice::` for a notice or a skipped
  environment. Each is fixed text and a count
  (`staging: 3 not-vendored; see the job summary and the run log`); a name or a
  hash from the manifest never appears in an annotation, so none needs escaping.
- **The run fails** when any environment has a failure finding or could not be
  checked: a network error or timeout after its retry, a 4xx or 5xx, a body over
  the limit, an origin that is not an https origin, or a manifest it cannot read
  (above). The summary tells "could not check" apart from drift. Otherwise the
  run passes, warnings included, and passes when both origins are unset.

GitHub notifies a failed scheduled run as it does any other; the job writes no
issue, comment, or pull request, and never rewrites the lock: re-vendoring stays
a sync, a human-reviewed pull request.

## Errors and edge cases

- **The manifest is briefly behind.** Between a backend merge and its deployment
  the environment serves the previous files. That is the right answer to "what
  does this environment serve", and the next run sees the deployment.
- **The kit is ahead.** After a kit-first sync, the job reports a
  `drift-document` (warning) or a `missing` name (failure) until the environment
  deploys it. Syncing after the environment deploys avoids it.
- **A new version appears** (a new name such as a second Snapshot schema
  version): `new-version`, a failure. Moving to it is a kit change of its own;
  the run stays red until it is decided (a sync of the new version, or the
  decision to wait, which the backend's deprecation window allows).
- **The manifest version rises.** The run fails (a manifest it cannot read)
  until the job's reader is updated to the new version.
- **Both origins unset**, before the secrets are configured: the run passes with
  two notices.

## Security

- The job's `permissions` are `contents: read` only, and it checks out with
  `persist-credentials: false`. It holds no token but the default read-only
  `GITHUB_TOKEN`, and no credential for any repository or service. It sends no
  credential to the backend and reads public files only. Every Action is pinned
  by full commit SHA, and it installs through the local setup action (frozen
  lockfile, lifecycle scripts off), like every other job
  ([Supply chain](./supply-chain.md)).
- It never prints an origin, a request or response header, or any part of a body
  other than a validated name and hash (a manifest entry's `name` that passed
  the name grammar, and its `sha256` that is 64 hex digits). An error names the
  environment (`staging` or `production`) and the status code or the kind of
  error, in text the job wrote itself: the message of a caught error (which can
  carry the request URL) and the URL are never printed or kept, and neither is
  the manifest's path. The origins are masked secrets as well, so Actions hides
  one even if a value leaked into a line; the job does not rely on that.
- What it fetches is untrusted data. Nothing fetched is executed, imported,
  written to the working tree, or uploaded as an artifact. The only file it
  writes is the job summary, and it never writes the lock.

## Observability

The job emits its run log, its job summary, and its annotations, all public.
They hold the environment labels, the public names, and the hashes, and never an
origin, a header, or any part of a body other than a validated name and hash. It
emits no telemetry.

## Implementation

- `tools/contracts-drift.ts` holds the pure parts: the manifest reader and the
  comparison over the lock entries, the groups, and a parsed manifest.
  `tools/contracts-drift-run.ts` holds the request layer (it takes `fetch` and
  `sleep` as parameters, so the tests never wait or reach the network) and the
  loop over the environments. `tools/contracts-drift-report.ts` writes the log,
  the summary, and the annotations. `tools/check-contracts-drift.ts` is the
  command-line script: it reads the origins from the environment and the lock
  from `packages/contracts`.
- The root script `pnpm run contracts:drift` runs it
  (`tsx tools/check-contracts-drift.ts`); it is a plain script, not a wireit
  script, and not part of `pnpm check` (it reaches the network). Its unit tests
  (`tools/contracts-drift*.test.ts`, run by `pnpm test`) are hermetic.
- The workflow `.github/workflows/contracts-drift.yml` runs
  `pnpm run contracts:drift`, with the two secrets as the environment of that
  one step. It adds no dependency.

Acceptance criteria:

1. A lock and a manifest that agree give a passing run with every backend entry
   in sync and the signing vectors not covered.
2. Each finding of the table above is produced by its case, with its severity,
   and only a failure finding or a check that could not be made fails the run; a
   name is matched by name, never by path.
3. Each manifest refusal above fails that environment as could not check, and
   the other environment is still checked.
4. A redirect or a network error, a 4xx, a 5xx after its retry, a timeout, and a
   body over 1 MiB (counted while reading, with a wrong `Content-Length`) each
   fail that environment as could not check; a 5xx is retried once after 30
   seconds and a 4xx is not; the tests use an injected `fetch` and `sleep`, and
   take no real time.
5. An unset origin is skipped with a notice and never fails the run, with both
   unset too; an origin that is not an https origin fails before any request.
6. The request carries no credential (only `Accept` and `User-Agent`), and no
   origin, header, or part of a body other than a validated name and hash
   appears in the log, the summary, or an annotation; a test runs every error
   path (a network error whose message holds the request URL, a timeout, a 4xx,
   a 5xx, a redirect, an oversized and an unreadable body, a refused origin) and
   finds the origin string in none of the output.
7. The workflow runs on `schedule` and `workflow_dispatch` only, with
   `contents: read`, reads the origins from `secrets.*` into that step's
   environment only, and is not part of `ci.yml` or `pnpm check`.
8. A manifest with a `name` that breaks the name grammar is refused whole.
9. A name is written as a code span (`www.example.com` stays
   `` `www.example.com` ``); a list over 100 rows says it is incomplete, and the
   log lists every finding.
10. A run writes nothing to the lock (its SHA-256 is the same after the run).

**Amended 2026-12-08 (RFC-009, ADR-015).** The job's list of compared files
gains the player-seeded start's, as the backend's manifest names them (the
Snapshot schema `se.snapshot/2` and its vectors, `round-commitment/v1`,
`player-start/v2` and its receipt vectors, the kernel's `round-seed` file). The
job turns red if an environment publishes the new names before the kit that
vendors them has merged, and stays green the other way round, so the backend is
told when the kit's change is ready to merge.

## References

- [How the kit gets its contracts](./how-the-kit-gets-its-contracts.md) (rules 1
  to 4), [The `contracts` package](./the-contracts-package.md),
  [Testing and CI](./testing-and-ci.md), [Supply chain](./supply-chain.md).
- [ADR-001](../../decisions/ADR-001-toolchain-and-signing.md) decision 5 and its
  amendment note of 2026-11-17 (publication does not replace vendoring), and
  [wrapper.md OQ-6](../wrapper.md#decided-questions) (vendor now, publish
  later).
- Issue #138.
