# Releasing and publishing the client kit

## When to use

Procedures for this repository, `se-client-kit`
([specs/client-kit.md](../specs/client-kit.md),
[ADR-001](../decisions/ADR-001-toolchain-and-signing.md)): scaffolding the
toolchain, syncing a contract and setting up its drift job, releasing the
packages and the Wrapper bundle, checking a release, deploying `main` to
Cloudflare Pages, and rolling back or deprecating one. They hold **procedures
only**: this repository is public, so no credential, token, hostname, or account
identifier appears here, and none may be added. Where a value is needed, this
runbook says which secret or setting holds it, by name.

Repository settings are the org owners' to apply. GitHub's own settings are the
source of truth for what is configured.

## Prerequisites

- Write access to this repository; for settings and secrets, an org owner.
- The change reviewed and approved by the code owner in CODEOWNERS, because this
  repository is public.
- Node and `pnpm` at the versions the repository pins (`.node-version` and
  `packageManager`).
- For a contract sync: access to the private source of the contract (a person,
  never a CI job of this repository).

## Steps

### Bootstrap the toolchain

The repository exists (public, `main`) and holds this knowledge layer. The
toolchain is added by the scaffolding pull request plus the settings below. The
org owners apply the settings; ask them for each.

1. **Scaffolding pull request** (review every file before it is merged, per the
   [never-public checklist](../specs/client-kit.md#never-in-the-public-repository)):
   - `pnpm-workspace.yaml` (with `minimumReleaseAge`, an `allowBuilds` with no
     `true` entry that keeps dependency lifecycle scripts off, and
     `trustPolicy`), the root `package.json` with `packageManager` and the
     wireit scripts, `.node-version`, and `pnpm-lock.yaml`;
   - the packages and apps (`contracts` as data only, `signing`, `snapshot`,
     `play-client`, `shell`, the `wrapper` app) and the reference game, each
     empty but building;
   - the lint, format, and type-check configuration, the import-direction rule
     that enforces the dependency direction of the packages, and the rule that
     only tests import the `contracts` test-only entry;
   - `.github/workflows` (CI, and later release, with every Action pinned by
     full commit SHA and `permissions` set per job), the local setup action
     under `.github/actions/setup`, `.github/dependabot.yml` (github-actions and
     `npm`, each with a 7-day cooldown that matches `minimumReleaseAge`),
     `.github/CODEOWNERS` naming the code owner;
   - the real script list in `AGENTS.md`, `CONTRIBUTING.md`, and the memories.

   Landed by the toolchain pull request: everything above except the release
   workflow and the real CODEOWNERS. Nothing in it needs a repository secret: CI
   runs with no wireit task cache (`WIREIT_CACHE=none`, #53) and caches only the
   pnpm store, with the job's own cache credentials. The release workflow
   (`.github/workflows/release.yml`) and the release dry run landed with the
   publishing work (#12), and its publish path with #134; the publish path stays
   off until steps 5 to 8 are done.

   `.github/CODEOWNERS` names one code owner for `*` and, explicitly, for every
   path that can reach the supply chain or a credential (#3).

2. **The `main` ruleset** (in place; decided by the org owners, 2026-10-27): a
   pull request is required, with review from code owners and every review
   thread resolved; stale approvals are dismissed when new commits are pushed
   (the `version` job force-pushes `changeset-release/main`, so an approval must
   not outlive the commit it saw); force-pushes and deletion are blocked.
   Decided deliberately: the required approval count is 0 (the code owner's
   approval is the required review), no status check is required (keep `ci-ok`
   green before merging; the ruleset does not enforce it), and organization
   admins and repository admins may bypass the ruleset. GitHub never lets an
   author approve their own pull request, and there is one code owner, so a pull
   request the code owner authors merges only through the repository-admin
   bypass. Also a **tag ruleset** on the release tag pattern
   **`@intraverse/*@*`** (ADR-009; decided by the human, 2026-10-28): it blocks
   updating and deleting those tags for everyone but the org owners, so a
   released tag never moves and a tag reliably marks "released", and it allows
   creating them, so the release workflow's `publish` job (through
   `changesets/action`) tags each released package with the job's own token
   (Release, step 3). `changesets-mode` and `publish` read the tags before
   releasing, so a run never tries to overwrite one. The `version` and `publish`
   jobs run repository tooling and hold `contents: write` (accepted by ADR-009).
   Keep **immutable releases** off (off as of 2026-11-17;
   `gh api 'repos/{owner}/{repo}/immutable-releases'` reads it): `publish`
   creates each release published, and `wrapper-assets` attaches the Wrapper's
   tar afterwards with `gh release upload`, which an immutable release refuses.
3. **Secret scanning and push protection** on (they are). Dependabot alerts and
   security updates on. **Private vulnerability reporting** on, so a reporter
   can open a private advisory from the Security tab
   ([SECURITY.md](../SECURITY.md)).
4. **Actions settings:** read-only default workflow token; first-time and
   outside contributors' workflows need approval (GitHub's "Fork pull request
   workflows" setting). The release workflow's `version` job opens the bump pull
   request with `changesets/action` (ADR-009), so the repository setting "Allow
   GitHub Actions to create and approve pull requests" is turned on; until it
   is, `version` fails when it opens the pull request. The job token can then
   approve a pull request, but a `github-actions[bot]` approval is not a code
   owner's approval, so the `main` ruleset still holds; an org owner confirms
   it.
   <!-- TODO(org owners, #154): confirm that a `github-actions[bot]` approval cannot satisfy the `main` ruleset's code-owner review. -->
5. **The publishing environment `release`** (decided by the org owners,
   2026-10-27): there are two required reviewers, self-review is allowed (a
   reviewer may approve a deployment they started), and deployments are
   restricted to `main`. It must exist **before** anyone sets the variable in
   step 8: GitHub creates an environment that a running job names and that does
   not exist yet, without any protection. No publishing credential is stored in
   it (step 6).
6. **npm:** the `intraverse` organization is claimed (scope `@intraverse`,
   packages `@intraverse/se-client-<name>`, decided in ADR-001). It is owned by
   the org owners, not a person; two-factor required. The publish credential is
   **npm trusted publishing (OIDC)** from `release.yml` in the `release`
   environment (decided by the org owners, 2026-10-27): no npm token is stored
   anywhere. Trusted publishing is configured per package on npmjs.com, for each
   of the six packages, trusting this repository, the workflow `release.yml`,
   and the environment `release` (the environment is required: ADR-005's
   precondition). The workflow's `publish` job publishes through its publish
   command (`tools/release-publish.ts --publish`, run by `changesets/action`)
   with the npm CLI that comes with the pinned Node (decided by the human,
   2026-10-28), which exchanges the OIDC token itself; trusted publishing needs
   npm 11.5.1 or later. The workflow file keeps its name, `release.yml`: a
   rename changes every trusted publisher and ADR-005's `--signer-workflow`.
   <!-- TODO(org owners, #154): configure the npm trusted publisher of each of the six packages (the game SDK, `@intraverse/se-client-game-sdk-ts`, included) (repository, `release.yml`, environment `release`). -->
7. **The attestation environment `attest` and the OIDC precondition**
   ([ADR-005](../decisions/ADR-005-release-attestation-and-artifact-upload.md),
   decision 2). The environment `attest` exists: there is no secret and no
   required reviewer, and deployments are restricted to `main`. The workflow's
   `attest` job runs in it, so its OIDC token names `attest`, never `release`.
   Before step 8, an org owner confirms that every npm trusted publisher of the
   kit (step 6), and any other consumer that trusts this repository's OIDC
   tokens, requires the environment `release`; otherwise the `attest` job's
   token could publish. The check is repeated whenever a trusted publisher or
   another OIDC consumer is added. Like `release`, `attest` must exist before
   step 8: GitHub creates an environment that a running job names, and that does
   not exist yet, without any protection.
   <!-- TODO(org owners, #154): confirm the precondition. -->
8. **Turn the publish path on**, only after steps 5 to 7 and the trusted
   publishers exist:
   - the six libraries' `package.json` have no `"private": true` and their
     READMEs no "not published to npm yet" line (done: the libraries were made
     publishable in a reviewed pull request, and `pnpm check:readmes` holds the
     README rule; the Wrapper stays `private`, it is never on npm). The publish
     command still refuses a private package or a version still at `0.0.0`, but
     the variable below, not `private`, is the switch. The first version comes
     from merging the bump pull request, which carries the pending changesets;
   - an org owner sets the repository **variable** (not a secret)
     `RELEASE_PUBLISH_ENABLED` to `true`. Until it is `true`, the workflow's
     `publish` job and every job after it are skipped, and neither the `release`
     nor the `attest` environment, nor the production environments, is named by
     a run. Setting it back to anything else turns publishing off again. Do not
     merge a bump pull request while it is off (Release);
   - before it is set, the production environments `pages-prod` and
     `pages-prod-config` exist, protected, restricted to `main` (a required
     setting, as for `release`), `pages-prod` with a required reviewer (the gate
     of a redeploy by dispatch), and hold their secrets, among them
     `PAGES_CONFIG_KEY`, with one value in both, set under #133
     ([Deploy to Cloudflare Pages](#deploy-to-cloudflare-pages), Production):
     the first release deploys production in the same run. A missing or refused
     value in either environment fails the release's `prod-check` job before
     anything is published (Release); an unset `PAGES_OPERATOR_ORIGINS` still
     deploys with no page allowed to embed the Wrapper, and a deploy token that
     is set but expired or lacks the Pages permission still fails the deploy
     after npm has published;
   - `pages-prod-config`'s values are production's first document, and the
     variable waits for them too;
   - after the first real publish, the one-time rehearsal in
     [Roll back or deprecate](#roll-back-or-deprecate) (#208).
   <!-- TODO(org owners, #154): before RELEASE_PUBLISH_ENABLED is set to `true`: the npm trusted publisher of each of the six packages (step 6), the OIDC precondition (step 7), the production Pages projects and the secrets of `pages-prod` and `pages-prod-config` (#133, the production checklist under Deploy to Cloudflare Pages), and production's first chain document (above). The environments `release`, `attest`, `pages-prod` and `pages-prod-config` exist, restricted to `main`; `release` and `pages-prod` have their required reviewers. -->

### Sync a contract into the kit

Run by a person with access, whenever a contract the kit pins changed at its
source (the `contracts-drift` job says so, or the backend asks):

A sync touches **one package**, `contracts` (`packages/contracts/`).

1. Fetch the source repositories (`git fetch`) so the refs you name are current.
   The working trees do not matter: the sync reads committed files.
2. Write a sources file **outside this repository** (it holds paths on your
   machine). One entry per group: `play-api-document`, `verify-api-document`,
   `snapshot-schema`, `snapshot-vectors-valid`, `snapshot-vectors-invalid`,
   `snapshot-vectors-signature`, `snapshot-vectors-typed-data`,
   `snapshot-vectors-signed-action`, `signing-vectors`, `kernel-vectors-seed`,
   `kernel-vectors-shuffle-draw`, `kernel-vectors-steps-derive`,
   `kernel-vectors-derive`, `kernel-vectors-round-secret-hash`,
   `kernel-vectors-coin-flip-payout`, `kernel-vectors-weighted-draw`,
   `kernel-vectors-book-draw`, `kernel-vectors-book-table-commitment`,
   `kernel-vectors-steps-payout`, `verify-body-steps-cancel`,
   `verify-body-steps-cash-out`, `verify-body-steps-expired`,
   `verify-body-steps-full-depth-win`, `verify-body-steps-loss`,
   `key-delegation-notices`, `key-delegation-vectors`, `player-start-vectors`,
   `player-start-receipt-vectors` (`tools/contracts-groups.ts` is the list).
   Each has `name` (the repository, recorded in the lock), `repo` (your local
   checkout), `ref` (for example the default branch on `origin`) and `path` (the
   file or directory in that repository). The lock records only public names, so
   the paths are not in this repository: the source's own documentation names
   them, or ask its owners. Keep your sources file for the next sync. Copy only
   the Play and verify OpenAPI documents, the Snapshot schema and vectors, the
   signing vectors, the fairness kernel's public sets (`kernel/public/v1/*`),
   `key-delegation/v1`'s notices and vectors, and the signed start's vectors
   (`player-start/v1`); never another surface's document. The notices keep every
   entry too, matched by id: the script refuses a notices file that removes or
   renames an entry, changes an entry's text or hash, moves a status back, holds
   an unknown status, or repeats an `id` or a hash, and no flag lifts that; a
   new entry may appear anywhere, and the order does not matter. **A notice that
   turns `approved`** (after the backend's legal review) reaches players only
   with a kit release that syncs it: production offers the wallet delegation
   from that release's deploy on, where `PAGES_SIGNER_ORIGIN` is set
   ([Turning on the wallet delegation](#turning-on-the-wallet-delegation)).
3. Run `pnpm exec tsx tools/sync-contracts.ts --sources <file>`. It copies the
   files and rewrites `packages/contracts/contracts.lock.json` together. It
   refuses to change or remove a vector that is already locked; pass
   `--allow-vector-change` only before the first release, and say so in the pull
   request. A group you do not mean to move (the signing vectors, for example)
   keeps the ref it was last synced at: name that commit as its `ref`. A file
   the backend only moved to another path reports the move's commit as its last
   commit though its content (SHA-256) is the same: the entry keeps the commit
   it had, so a sync that adds a file moves no other entry (the Solana entropy
   sync did so for the kernel sets).
4. Run `pnpm exec tsx tools/generate-contracts.ts --write` to regenerate the
   types and the vector catalog, then `pnpm check`. Vectors stay on the
   test-only entry; the lint rule, `check:contracts`, and `check:build-output`
   catch an import from non-test code or a vector in an output.
5. Open a pull request. In the description, say what changed and why; the
   reviewers check every copied file against the never-public checklist.

Before the first production release (decided by the human, 2026-11-17): the
contracts were synced from the backend's `main` ahead of the release; sync them
again, the same way, from the backend's release commit before cutover, so the
lock names what production serves.

### Set up the contracts drift job

Once, by an org owner. The job is specified in
[The contracts drift job](../specs/client-kit/the-contracts-drift-job.md), and
its workflow, `.github/workflows/contracts-drift.yml`, is already in the
repository.

1. Add two repository **secrets** (Settings, Secrets and variables, Actions,
   Secrets), each the origin of an environment's API (`https://`, the host, and
   an optional port; no path and no trailing `/`, which the job refuses):
   `CONTRACTS_ORIGIN_STAGING` and `CONTRACTS_ORIGIN_PRODUCTION`. An origin is an
   internal hostname: add it as a secret, never as a variable (a variable shows
   in the public Actions log), and never write it in a file, an issue, or a pull
   request; the backend maintainers give it. The workflow runs only on its
   schedule and by hand, from `main`; it never runs on a pull request, which
   from a fork would have no secrets.
2. Staging's edge is verified by a real fetch (the manifest's 192 files, every
   SHA-256 matching; #138). Production's configuration is meant to forward
   `/swagger` by one prefix rule, not a list of files, but that is not yet
   applied or fetched, and production's edge is not brought up. A check is a
   precondition: at production cutover and after each deploy, fetch the manifest
   and every file it lists through the production hostname and compare each
   SHA-256 (not yet run). Bringing up the production edge is the infrastructure
   owner's step, and that action stays open until the check passes. Leave
   production's secret unset until then: the job skips an unset origin with a
   notice. Set while production does not serve the files, the job fails for
   production as an environment it could not check.
3. Run the workflow once by hand (Actions, `contracts-drift`, Run workflow, on
   `main`) and read its summary: every backend entry in sync, or each finding
   explained (below). From then on it runs every weekday at 09:23 UTC, inside
   staging's working hours (a run while the staging backend is scaled down fails
   with a 530 and says nothing about drift).

The job holds `contents: read` only and no credential, and sends none. To turn
it off, disable the workflow in the Actions tab; deleting a secret only skips
that environment.

### Release

The kit uses changesets, and the release workflow
(`.github/workflows/release.yml`) runs `changesets/action` on **every push to
`main`**
([ADR-009](../decisions/ADR-009-production-pages-deploy-trigger-and-source.md)).
Every Action is pinned by full commit SHA and on the Actions allow-list
([supply-chain spec](../specs/client-kit/supply-chain.md), Pinned toolchain).
The workflow starts with `permissions: {}` and has **no concurrency group**:
each push's run is independent and checks out its own commit, so a later push
never cancels the bump merge's run. Its jobs:

| Job               | Runs                                                                         | Permissions                                                     | Environment                                                         | Repository tooling                                                                                                                                           |
| ----------------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `changesets-mode` | every push to `main`                                                         | `contents: read`, `pull-requests: read`                         | none                                                                | no (shell, git, gh, jq)                                                                                                                                      |
| `version`         | changesets pending                                                           | `contents: write`, `pull-requests: write`                       | none                                                                | yes (`changeset version`, the version-file guard)                                                                                                            |
| `prod-check`      | as `publish` (`.github/workflows/pages-prod-check.yml`)                      | `contents: read` (`deploy-check`: none)                         | `pages-prod-config` (`config-check`), `pages-prod` (`deploy-check`) | `config-check` yes (the shell and Wrapper builds, the configuration builder in production mode, the deploy's headers script); `deploy-check` no (shell only) |
| `publish`         | a release candidate and `RELEASE_PUBLISH_ENABLED` `true`, after `prod-check` | `contents: write`, `id-token: write`                            | `release`                                                           | yes (`pnpm check`, the dry run, the publish command)                                                                                                         |
| `wrapper-build`   | the Wrapper's release has no tar yet                                         | `contents: read`                                                | none                                                                | yes (the dry run)                                                                                                                                            |
| `attest`          | after `wrapper-build`                                                        | `contents: read`, `id-token: write`, `attestations: write`      | `attest`                                                            | no (`attest-build-provenance` only)                                                                                                                          |
| `wrapper-assets`  | after `attest`                                                               | `contents: write`                                               | none                                                                | no (`gh release upload`)                                                                                                                                     |
| `production`      | after `wrapper-assets` (`.github/workflows/pages-prod.yml`)                  | at most `contents: read`, `attestations: read`, `actions: read` | its jobs'                                                           | see [Deploy to Cloudflare Pages](#deploy-to-cloudflare-pages)                                                                                                |

`changesets-mode` decides, read-only. A changeset is pending when `.changeset/`
holds a `*.md` file other than its `README.md`: then `version` runs. With none
pending, the pushed commit is **the bump merge** when a pull request associated
with it (`GET /repos/{owner}/{repo}/commits/{sha}/pulls`) has head
`changeset-release/main` in this repository (a fork's branch of the same name
never matches), base `main`, was merged, and was merged as this very commit (the
repository squash-merges). For the bump merge, it reads `name` and `version` of
the six libraries and the Wrapper and looks up each `<name>@<version>` tag with
`git ls-remote --tags` on the public URL (no registry, no token; a version
`0.0.0` never counts). The run is a **release candidate** when at least one of
those versions has no tag. Otherwise the run ends there with a "nothing to
release" notice; a release candidate while `RELEASE_PUBLISH_ENABLED` is not
`true` ends with a "publishing was off" notice. Any API or git error fails the
job instead.

The jobs that run repository tooling use the setup action with `cache: "false"`:
no pnpm store cache, and no wireit task cache, so nothing is restored from a
cache into a release build. Lifecycle scripts stay off throughout
(`allowBuilds`, `--ignore-scripts`, and the tarball check refuses any lifecycle
script in a published manifest).

**Rule** (decided by the human, 2026-10-28): **do not merge a bump pull request
while publishing is off, and re-run a failed release run within 30 days**
(GitHub's re-run limit). Later pushes are never the bump merge, so they never
publish it; the recovery is always a manual re-run of the bump merge's run (a
re-run keeps its commit but reads the variables as they are then). After 30
days, a library version already on npm stays published but never gets its tag or
GitHub release, and a version not yet published is skipped; the next bump moves
past both.

1. A pull request that changes a published package or the Wrapper includes a
   changeset (`pnpm changeset`) naming the packages and the bump (major for a
   break, minor for an addition, patch for a fix) and a note for the release. A
   change to a contract's version (a new Play prefix, a new Snapshot schema) is
   a **major**. Before 1.0, a breaking change is a **minor** bump (decided by
   the human, 2026-10-28). Its CI runs `release-dry-run` (below), so a changeset
   that would break a tarball fails before merge.
2. **The bump pull request.** On every push to `main` with changesets pending,
   `version` runs the action in version mode: its version script
   (`tools/release-version.sh`) runs `changeset version` (versions and
   changelogs, from `@changesets/changelog-github`, which calls the GitHub API
   with the job token the action passes it) and then the **version-file guard**
   (`tools/release-version-guard.sh`), which refuses anything but a modified
   `package.json`, an added or modified `CHANGELOG.md` (neither inside
   `.changeset/` nor under `.github/`), or a changeset deleted directly under
   `.changeset/` (never its `README.md`), all regular files: a rename counts as
   a deletion and an addition, and a type or mode change or a path with a
   character outside `A-Z a-z 0-9 . _ / @ -` is refused. The action then commits
   the result to `changeset-release/main` (through the API, signed by GitHub)
   and opens or updates the pull request **"chore: bump versions"**. It runs in
   the same job as the tooling, so the guard is a sanity check, not an isolation
   boundary. The job has no environment and no OIDC token, so the code it runs
   can never publish or attest.

   The bump pull request gets **no CI** (made with the job token, it starts no
   workflow run; accepted by the human): CI runs on `main` after the merge, and
   `publish` runs `pnpm check` again before it publishes. Review it: the
   versions, the changelogs, and that the lock file's contract entries match
   what the notes say. Never commit to the branch by hand (the next push to
   `main` regenerates it); fix a note in its changeset on `main`.

3. **Publish.** Merge the bump pull request (squash). Its push is the bump
   merge; when a version is untagged, the run is a release candidate. First,
   **`prod-check`** checks production's settings
   (`.github/workflows/pages-prod-check.yml`;
   [Deploy to Cloudflare Pages](#deploy-to-cloudflare-pages), Production;
   ADR-009, amendment note of 2026-11-17), in two jobs:
   - `config-check`, in `pages-prod-config` (no deploy credential) at the merge
     commit, builds and validates the two production configuration documents
     from that environment's seven secrets in production mode, with the
     production deploy's own `config-prod` steps, then builds the Wrapper and
     runs the deploy's own headers step on the documents;
   - `deploy-check`, in `pages-prod`, with no checkout and no repository code,
     runs the deploy's own "Require the Pages settings" step: the token, the
     account id, both project names, and the configuration key set, the names
     Pages project names, and different, and the key the one `config-check`
     encrypted with (compared by fingerprint, never printed).

   Its failure means a production value is missing or would be refused at deploy
   time (`environment` not `production`, an origin the headers step refuses, a
   `_headers` line over 2,000 characters, a missing or malformed deploy setting,
   or any of the validator's issues): **nothing was published**, `publish` did
   not start, and no approval was asked. Fix the value (the errors name the
   input or setting, the field or header, and a code, never a value) and use
   "Re-run failed jobs" on the run within 30 days. `pages-prod-config` has no
   required reviewer, so `config-check` asks for no approval; `pages-prod` has
   one (the gate of a redeploy by dispatch), which `deploy-check` waits for too.
   Only when it passes does `publish` wait for a required reviewer of `release`.
   On approval:
   - it checks again, with `git ls-remote --tags`, that a version is still
     untagged (the job may have waited); if every one is tagged by now, it ends
     with an "already released" notice and runs nothing else;
   - it runs `pnpm check`, requires npm 11.5.1 or later (the first npm with
     trusted publishing), and runs the release dry run (the Wrapper built twice
     with one digest);
   - it runs the action in publish mode with the publish command
     `tools/release-publish.ts --publish`, which builds from the lockfile
     without the task cache, packs the six libraries, runs the same tarball and
     consumer checks as the dry run, and refuses to go on
     (`tools/release-readiness.ts`) while a changeset is pending, a library is
     still `private` or at `0.0.0`, the Wrapper is at `0.0.0`, or the Wrapper
     build differs from the dry run's digest. A version the registry already has
     is skipped only when the registry's `dist.integrity` equals the local
     tarball's SHA-512; other bytes under the same version fail. It publishes
     **the checked tarballs** with the npm CLI of the pinned Node
     (`npm publish <tarball> --provenance --access public --ignore-scripts`, npm
     trusted publishing: no npm token anywhere), in dependency order, then runs
     `changeset git-tag`, which tags every package whose version has no tag yet:
     the published libraries, the Wrapper (private: never on npm, its tag is
     what marks it released), and a library a failed run published without its
     tag. The action pushes those tags on the merge commit; it creates no GitHub
     release (`create-github-releases: false`). Packages that are never released
     (`e2e`, `reference-game`, `verify`, `pages-proxy`) are in the changesets
     `ignore` list, so nothing tags them.
   - The job's last step, **"Create the GitHub releases"**, then requires every
     tag the action reported to exist on the merge commit (an annotated tag is
     peeled to its commit); a missing or misplaced tag fails the job before any
     release is made. Only then does it create **a GitHub release per tag** on
     that commit
     (`gh release create <tag> --verify-tag --target <commit> --title <tag>`, so
     it never creates a tag), with the package's `CHANGELOG.md` section for the
     version as notes, as the action would have written them, and a prerelease
     for a prerelease version. A release that exists is skipped, so "Re-run
     failed jobs" on the run finishes a partial release. The workflow does this
     itself because the action, when a tag push fails, only warns and then
     creates the release anyway, which makes GitHub create the tag at the
     default branch's head instead of the merge commit (decided by the human,
     2026-10-28).
   - When the Wrapper's release has no tar yet, **`wrapper-build`** builds its
     artifact twice at the same commit (one digest required, and its name must
     be the released version) and uploads the tar and its `.sha256` (kept 14
     days); **`attest`** attests that name and digest
     (`actions/attest-build-provenance`, in the `attest` environment; stored on
     the repository and in the public Sigstore transparency log); and
     **`wrapper-assets`** downloads both files, checks them against the attested
     digest, requires exactly one release for the tag with neither file attached
     yet (it lists every release with `gh api --paginate` and compares each
     `tag_name` exactly), attaches them (`gh release upload`), and then appends
     to the release's notes, after the version's CHANGELOG section that the
     releases step wrote, the artifact's name and digest and the
     `gh attestation verify` command of
     [Verify before and after](#verify-before-and-after) for the release's
     commit (`gh release edit --notes-file`; the release is read and edited by
     its exact tag). The release asset is the released Wrapper's durable home
     (ADR-005). These jobs run while the Wrapper's release has no tar attached,
     so "Re-run failed jobs" on a run that failed after the tags still attests
     and attaches the Wrapper, and a duplicate of a complete release does not.
   - **`production`** then deploys that release
     ([Deploy to Cloudflare Pages](#deploy-to-cloudflare-pages), Production).

   **Published but not tagged.** If the run fails after `npm publish` and before
   the tags, re-run the bump merge's run by hand within 30 days: it is still a
   release candidate, the reviewers approve again, the versions already on npm
   with the same bytes are skipped, and `changeset git-tag` tags them. **Tagged
   but without its releases.** If the run fails after every tag exists (in the
   releases step), use **"Re-run failed jobs"** on the bump merge's run, within
   GitHub's 30 days, never "Re-run all jobs": a full re-run runs
   `changesets-mode` again, which finds every publishable version tagged and
   ends with "nothing to release", so `publish` and its releases step never run,
   while "Re-run failed jobs" keeps `changesets-mode`'s earlier
   `release-candidate=true`. With every version tagged, `publish` then publishes
   nothing, and the releases step checks the tags again, creates the missing
   releases, and starts the Wrapper's jobs if its release has no tar yet. A tag
   the action failed to push leaves its version untagged, so either kind of
   re-run works there, as for "Published but not tagged": the re-run's
   `changeset git-tag` and the action push it on the merge commit.

4. Record in the release notes the contracts the release was built against: the
   Play API prefix, the Snapshot schema id, and the signing vector set (edit the
   GitHub release; its notes already give the Wrapper artifact's digest).
5. **Deploy.** Every push to `main` deploys `main` to the staging Pages
   projects; a release deploys production in the same run (step 3).

### Dry run

`pnpm release:dry-run` (locally), the `release-dry-run` CI job, and the release
workflow's `publish` and `wrapper-build` jobs run `tools/release-dry-run.ts`. It
needs no credential and no network, and publishes nothing:

1. It copies the working tree (the files git would commit, so uncommitted
   changes are included locally; in CI it is the commit) into two scratch
   directories, and installs each from the lockfile offline with lifecycle
   scripts off. Its commands get an environment without token-like variables,
   with pnpm's install-before-run off and an empty npm user configuration (no
   `~/.npmrc` is read). That keeps them from using a credential by accident; it
   is not a security boundary. Since ADR-009, the release workflow's `publish`
   job runs `pnpm check`, the dry run, and `tools/release-publish.ts` while it
   holds `id-token: write` (and `contents: write`): a residual risk ADR-009
   accepted, kept small by the `release` environment's reviewers, two jobs that
   never hold both the pull-request write and the OIDC token, lifecycle scripts
   off, and the lockfile pins (Release).
2. In each copy it runs `changeset version` (with the changelog generator off,
   since that one calls the GitHub API) and `pnpm build` without the task cache.
3. In the first copy it runs `check:build-output` and `check:package-files`,
   packs the six libraries (`pnpm pack`), and checks each tarball
   (`tools/package-tarball.ts`): only `package.json`, `README.md`, `LICENSE`,
   and the `dist/` files `files` selects; the right name and version; exact
   dependency versions (no `workspace:` left); no `devDependencies` (the pack
   strips them and restores the file); no lifecycle script; every `exports`
   target present except the `contracts` test-only entry, which must be absent
   along with any `testing` or `vectors` path; the build-output checks and the
   vector canary over every packed file. It then unpacks the tarballs into a
   consumer `node_modules`, imports every runtime `exports` entry of every
   package in Node, requires of each type-only entry (a `types` condition and
   nothing else, such as `@intraverse/se-client-shell/controller`) that its
   `.d.ts` target is in the tarball and that importing it fails with
   `ERR_PACKAGE_PATH_NOT_EXPORTED`, and requires
   `@intraverse/se-client-contracts/testing` not to resolve. Last, it runs
   `pnpm publish <tarball> --access public --ignore-scripts --no-git-checks --dry-run --registry http://127.0.0.1:9/`
   for each tarball, so pnpm's own publish checks run against an address nothing
   listens on, with no network. Provenance is exercised only in Actions, where
   the OIDC token exists: the dry run cannot show it.
4. It builds the Wrapper release artifact in each copy (the second with another
   time zone and locale): `se-client-wrapper-<version>.tar`, a deterministic tar
   of `apps/wrapper/dist/` (sorted, fixed metadata, uncompressed), whose SRI,
   policy, and manifest the Wrapper's build already enforced. The artifact is
   the same for every environment and holds no configuration document (the
   deploys write each site's), so the dry run reads no chain pins and has none
   to keep up to date. Production's pins are checked by the release's
   `prod-check` (Release, step 3). Its **digest** is the SHA-256 of that file
   (`sha256:<hex>`). The two digests must be equal, and the two copies' package
   tarballs byte-identical.
5. It holds the first copy's Wrapper output to its size budget
   (`tools/size-budget.ts`: every file uncompressed, and the page with its
   scripts and stylesheets gzip-compressed), and the verify page under `verify/`
   to its own, measured apart (specs/verify-page.md, V-16); a measurement over
   its limit is a problem, listed once. (`pnpm check:size-budget` applies the
   same check in `pnpm check` and the `build` CI job.)
6. It writes to `--out` the artifact and its `.sha256`, the six tarballs, and
   `release-dry-run.json` (source commit, versions, tarball hashes, digests, the
   size budget, problems), and prints the same summary (in CI, also to the job
   summary).

Run it locally. `--out` must be an empty directory outside the repository; by
default it is a new temporary directory. Give options to the CLI itself, not
through `pnpm release:dry-run -- ...`: wireit hands extra arguments to a
`shell: true` spawn unescaped (Node's DEP0190 warning).

```sh
pnpm release:dry-run                                        # output in a new temporary directory
pnpm exec tsx tools/release-dry-run.ts --out "$(mktemp -d)"   # output where you say
```

Add `--keep` (to the second form) to keep the scratch copies for inspection. The
offline installs read the store of the repository's own install
(`pnpm store path`, passed as `--store-dir`), so run
`pnpm install --frozen-lockfile` first.

### Verify before and after

Before publishing (in the version pull request's CI): all required jobs green,
`release-dry-run` included, which shows each published package contains its
`README.md` and `LICENSE` and no test-only entry and that the Wrapper digest is
reproducible; the contract hashes match the lock; the bundle is the unmodified
bundle (no test or per-environment build) and contains no vector; the Wrapper is
within its size budget (the dry run's summary shows each measurement, its limit,
and what is left; [the budget](../specs/client-kit/testing-and-ci.md)).

After publishing:

1. **npm provenance:** for each package, the version's page shows the provenance
   statement linking the commit and the workflow run; or run
   `npm audit signatures` against the installed package.
2. **Bundle:** download the Wrapper artifact, check its SHA-256 against the
   release's digest (`shasum -a 256 -c se-client-wrapper-<version>.tar.sha256`),
   unpack it, recompute the SHA-256 of every file and compare with
   `integrity-manifest.json`; verify the attestation with the GitHub CLI
   (ADR-005, decision 4; the Wrapper release's notes give the same command, and
   the production deploy's `prod-verify` runs it):

   ```sh
   gh attestation verify se-client-wrapper-<version>.tar \
     --repo IntraverseGame/se-client-kit \
     --signer-workflow IntraverseGame/se-client-kit/.github/workflows/release.yml \
     --source-ref refs/heads/main \
     --source-digest <the release's commit> \
     --deny-self-hosted-runners
   ```

3. **Reproduce:** check out the released commit and run
   `pnpm install --frozen-lockfile` and `pnpm release:dry-run`; the printed
   Wrapper digest must equal the release's. A difference is an incident (see
   Escalation).
4. **Compatibility:** the release notes' contract versions match what the
   backend serves in the target environment. Do not promote a Wrapper whose Play
   prefix or Snapshot schema the backend does not serve.
5. **Promotion** is a push from this repository: a merge to `main` deploys
   `main`'s Wrapper artifact to the staging Cloudflare Pages projects, and a
   release deploys its attested tar to production in the same run (see
   [Deploy to Cloudflare Pages](#deploy-to-cloudflare-pages)); each deploy job
   logs the digest it deployed. After it, play one round in that environment
   from a test launch (the launch page URL, then `#`, then the bare launch
   code), and check there is no console error, the address bar no longer shows
   the code once the page has loaded, and a reload shows "Your session has
   ended" (the code is single use).

### Deploy to Cloudflare Pages

The Pages workflow (`.github/workflows/pages.yml`,
[ADR-008](../decisions/ADR-008-pages-deploy-with-wrangler.md)) deploys `main` on
every push to it, to four staging Pages projects (Direct Upload, production
branch `main`), each on its own hostname. Staging only; production is to come.

The four projects' names are secrets of the `pages-stage` environment
(`PAGES_WRAPPER_PROJECT`, `PAGES_VERIFIER_PROJECT`, `PAGES_GAME_PROJECT`, and,
with a signing page, `PAGES_SIGNER_PROJECT`), as production's are of
`pages-prod`: a project's name is its Pages hostname label, so a name written in
a file of this public repository would give a site's origin away. This runbook,
the specs, and the workflow call the projects by their role.

- `<wrapper project>`: the Wrapper at `/`, with its copy of the verify page at
  `/verify/`;
- `<verifier project>`: the verify page (the artifact's `verify/` directory plus
  a root copy of its page). Its base is `<verifier origin>/verify` (the
  configuration's `verifyBaseUrl`), and a round's page is that base plus
  `/rounds/{roundId}`: `https://<verifier host>/verify/rounds/{roundId}`, the
  URL the Wrapper's verify link opens. A link from elsewhere to a round uses the
  same base and suffix;
- `<game project>`: the reference game, at the root of its own Pages origin,
  `<game origin>` (no custom domain; deployment configuration, a secret's value
  like the others, set in the environment and never written in this repository),
  where the Wrapper frames it (`<game origin>/?parentOrigin=...`). The backend's
  catalog names this origin for `coin-flip-v1`, `cash-or-crash-v1`, and
  `book-slot-v1`. Coin Flip and Cash or Crash are `steps` rounds; a
  `book-slot-v1` launch is a book round, which the Wrapper and the reference
  game play in the game's base mode (W-50 to W-56, issue #146): the shell checks
  it under W-52, which replaced W-26's `missing` refusal, and signs nothing for
  it;
- `<signer project>`: the wallet signing page
  ([specs/signing-page.md](../specs/signing-page.md)), at the root of its own
  Pages origin (no custom domain; its origin is deployment configuration, a
  secret's value, never written in this repository), laid out from the Wrapper
  artifact's `signer/` directory with a root copy of its page. The Wrapper opens
  it as a popup when a player links a wallet. It is deployed only when
  `PAGES_SIGNER_ORIGIN` is set, and it has no proxy and no API.

The Wrapper's and the verifier's sites carry the same-origin API proxy
(`apps/pages-proxy`) as their `_worker.js`, their own `environment-config.json`,
and a `_routes.json` that sends only their API paths to the proxy (`/play/v1/*`
and `/verify/v1/*` on the Wrapper's, `/verify/v1/*` on the verifier's)
([specs/client-kit.md](../specs/client-kit.md#the-pages-api-proxy)). The game's
site is static: the game's build and nothing else
([The game's site](../specs/client-kit.md#the-games-site)). Every site has its
`_headers`; the game's `frame-ancestors` is the Wrapper's origin and the
operator origins (every ancestor of the game), from the Wrapper's configuration
document. It cannot stop a listed operator from framing the game directly; the
game's own parent check and the Wrapper's bridge keep such a frame from playing.

Three jobs:

- `build`: the release dry run (the Wrapper artifact built twice, one digest
  required), the reference game's artifact, `se-client-reference-game.tar`, from
  the dry run's two kept builds (one digest required), and the proxy worker
  (`tsc`), with a read-only token and no secret.
- `config-stage`: the sites' configuration documents (the Wrapper's, the
  verifier's, and, with `PAGES_SIGNER_ORIGIN` set, the signing page's), built
  from the `pages-stage` configuration secrets with
  `apps/wrapper/pages-config-cli.ts`, the Wrapper's and the verifier's validated
  with the Wrapper's own validator, which also refuses an origin the headers
  step would (Production, below), and the signing page's with the page's own
  (`apps/signing-page/config-check-cli.ts`, run on the written file). Each
  document is encrypted with the environment's `PAGES_CONFIG_KEY` and uploaded
  with the digest of the encrypted file, the signing page's only when it was
  written (an Actions artifact of this public repository can be downloaded by
  anyone, so no document is ever uploaded in the clear; ADR-008, amendment note
  of 2026-11-30). It references only those secrets and the key, never the token,
  but it runs in the same environment: an accepted risk for staging only
  (ADR-008, Risks accepted).
- `deploy-stage`: checks every download against its digest, decrypts the
  configuration documents with the same key (the runner's `openssl`; no
  repository code), lays out the sites (the signing page's, only with its
  document, from the artifact's `signer/` with a root copy of its page and its
  own `environment-config.json`; `signer/` then leaves the Wrapper's site),
  writes the Wrapper's and the verifier's `_routes.json` and every site's
  `_headers` (the CSP lists and the Wrapper's origin read from the configuration
  documents; the signing page's from the `/signer/*` rule of `headers.json`; a
  `Cross-Origin-Opener-Policy` other than `same-origin-allow-popups` on `/*` and
  `same-origin` on `/verify/*`, so any on `/signer/*`, is refused), refuses,
  right before the upload, a Wrapper or verifier site that holds `signer/` and a
  signing page site with a `_worker.js`, `_routes.json`, or `_redirects`, and
  runs `wrangler pages deploy --no-bundle --branch main` (pinned by the
  lockfile) once per project, the signing page's first. It runs no repository
  script.

**Every push to `main` deploys staging.** There is no switch: no repository
variable gates a job (the human, 2026-10-27), and every job runs only from
`main`. The setup below must therefore be complete before a push reaches `main`;
a run that names an environment that does not exist creates it unprotected. To
stop deploying (to hold a rollback, or while something is fixed), disable the
workflow (below).

**Setup, once, by the Pages administrator** (names only here; the values never
enter this repository, an issue, or a log):

1. In Cloudflare: the four projects, the Wrapper's and the verifier's custom
   hostnames in the shared zone (the game's and the signing page's projects have
   none: each is served at its Pages origin), and an API token with Pages edit
   on that account and nothing else. The signing page's project needs no
   environment variable (it has no proxy); it must exist before the merge that
   first deploys it
   ([Turning on the wallet delegation](#turning-on-the-wallet-delegation)).
2. In the Wrapper's and the verifier's Pages projects, two plain production
   environment variables (the game's project needs none: it has no proxy), set
   by the Pages administrator in their code (below). They take effect only on a
   deployment made after they are set, so they were set before the first deploy,
   and a change needs a redeploy (below).
   - **`SE_API_UPSTREAM_ORIGIN`**: the API's origin only (`https://host`, no
     path, no trailing slash). Without it, every API call through the proxy
     answers a bare 502.
   - **`SE_API_PATH_PREFIXES`**: the site's API prefixes, whitespace-separated:
     `/play/v1/ /verify/v1/` on the Wrapper's project, `/verify/v1/` on the
     verifier's project. Without it, every API call answers a bare 502.
   - The project's **compatibility date** must be on or after 2024-11-11 (the
     proxy's `fetch` asks for `cache: "no-store"`, which older dates refuse;
     every API call would then answer a bare 502).
3. In GitHub, the environment **`pages-stage`**, deployment branches restricted
   to `main`. This is a **required setting**, not a courtesy: without the rule,
   a workflow file on another branch could name the environment and read its
   secrets. Confirm it (Settings, Environments, the environment, Deployment
   branches and tags: "Selected branches and tags", rule `main`), and the same
   for `pages-prod-config` and `release` (Production, below).
4. Its secrets (no variables; every value is read with `secrets.`):
   - **`CLOUDFLARE_API_TOKEN`**: the token.
   - **`CLOUDFLARE_ACCOUNT_ID`**: the account.
   - **`PAGES_WRAPPER_PROJECT`**, **`PAGES_VERIFIER_PROJECT`**,
     **`PAGES_GAME_PROJECT`**, and, with `PAGES_SIGNER_ORIGIN`,
     **`PAGES_SIGNER_PROJECT`**: the names of the four Pages projects (lowercase
     letters, digits, and inner dashes, at most 63 characters, all different).
     The deploy's "Require the Pages settings" step fails first, by name, when
     one is missing or is not a project name. **Set them before the pull request
     that moves the names out of the workflow is merged**: its merge is a push
     to `main`, and a staging deploy with a name missing fails before anything
     is uploaded. Set them with
     (`gh secret set PAGES_WRAPPER_PROJECT --env pages-stage`, and so on).
   - **`PAGES_CONFIG_KEY`**: exactly 64 lowercase hexadecimal characters,
     generated for this one purpose with `openssl rand -hex 32` (never another
     secret reused, never a phrase a person chose), with which `config-stage`
     encrypts the configuration documents it hands to `deploy-stage`, as an
     Actions artifact of this public repository can be downloaded by anyone. As
     secret as the token: never printed, never written in a file. Set it before
     the same merge, or `config-stage` fails first, by name. Production holds
     its own copy (Production, below).
   - **`PAGES_GAME_ORIGINS`**, **`PAGES_OPERATOR_ORIGINS`**:
     whitespace-separated lists of bare `https` origins (no path, no trailing
     slash), feeding both the configuration documents and the CSP's `frame-src`
     and `frame-ancestors`. `PAGES_GAME_ORIGINS` holds the staging game's
     origin, `<game origin>` (the game project's Pages origin);
     `PAGES_OPERATOR_ORIGINS` the staging operators' origins. Every entry must
     be `https` and lowercase: the deploy's headers step refuses any other
     entry, so even `http://localhost`, which the Wrapper's validator accepts,
     fails the deploy; the validator refuses an uppercase letter too. The
     configuration's disjoint-origins rule (W-49) refuses an operator list that
     holds the Wrapper's or the verifier's origin or a game origin (each site's
     document is checked against its own origin), or a repeated entry; the
     deploy adds the Wrapper's origin to the game's `frame-ancestors` itself.
     `PAGES_OPERATOR_ORIGINS` (here and in `pages-prod-config`) lists only
     origins whose every page the operator fully controls: on a listed origin,
     any page that can hold an `<iframe>` opens the Wrapper with no script of
     its own (ADR-011), so an origin that serves user content or could take
     injected HTML is never listed. `gh secret set` replaces the whole value,
     and nobody can read a secret back. The current list is `operatorOrigins` in
     the Wrapper site's served `<site>/environment-config.json` (public by
     design); the live game page's `frame-ancestors` shows it too, sorted, after
     the Wrapper's origin. Both show the list of the deployment now live, which
     during a rollback is older than the last successful run, and not
     necessarily the secret. To see a rollback, open the Wrapper and game
     projects' Deployments, or ask the Pages administrator: each live production
     deployment should be the newest successful one. If either is rolled back,
     do not build the value from it: it can lack newer origins or hold one
     removed on purpose. Agree the value with whoever set the secret, and
     redeploy `main` first only when it is safe to end the rollback. Until a
     value is agreed, leave the secret as it is. If neither is rolled back,
     compare the secret's update time in `gh secret list --env pages-stage` with
     the start time of the `config-stage` job in the last successful Pages run.
     If the secret was updated at or after that time, or the timing is unclear,
     the two may differ, so redeploy `main` first to serve the secret's value,
     or ask whoever set it. Nobody else should change the secret between this
     check and setting the new value. To add an operator, first confirm with the
     operator that the new origin serves no user content and is fully under its
     control (above), then set the secret to the current list plus the new
     origin (`gh secret set PAGES_OPERATOR_ORIGINS --env pages-stage`), then
     redeploy `main` (**Redeploy**, below): the configuration documents and the
     Wrapper's and the game's `frame-ancestors` carry it only from that
     deployment.
   - **`PAGES_WRAPPER_ORIGIN`**, **`PAGES_VERIFIER_ORIGIN`**: the two sites'
     origins (`https://host`).
   - **`PAGES_SIGNER_ORIGIN`** (optional): the signing page's origin, the Pages
     origin of the signing project (`https://host`, lowercase, no path, no
     trailing slash). It becomes the Wrapper's `signingPageOrigin` and the
     signing page's own origin; without it the environment offers no wallet
     delegation and no signing page is deployed. Set it only once the
     environment's backend accepts `keyDelegation` on a start (ask the backend
     team).
   - **`PAGES_ACCEPT_PENDING_NOTICES`** (optional): `true`, or unset. With
     `true`, the Wrapper and the signing page may offer and sign a `pending`
     notice while none is `approved` (staging, so the delegation can be tried
     before the legal review approves a text). It takes effect only with
     `PAGES_SIGNER_ORIGIN`, but any other value (`false`, `TRUE`, a space) fails
     the configuration job either way. Set it to `true` only where the
     environment's backend accepts pending notices (ask the backend team);
     otherwise every delegated start is refused `KEY_DELEGATION_NOTICE_UNKNOWN`.
     Never in production: the configuration job refuses it there.
   - **`PAGES_GAME_SDK`** (optional): a JSON object, the game SDK version gate's
     policy by SDK name (`minimum`, `blocked`, `deprecated` for each), written
     as the `gameSdk` field of both documents
     ([wrapper.md](../specs/wrapper.md#configuration), W-110). Unset, the
     Wrapper applies only its compiled floor: nothing blocked or deprecated. Its
     content is a public policy; it is stored as a secret only because the
     workflows take no `vars.`
     (`gh secret set PAGES_GAME_SDK --env pages-stage`, and so on).
   - **`PAGES_GAME_SDK_DENY_ORIGINS`** (optional): the HUD grant's emergency
     switch (S1), whitespace-separated game origins (as in `PAGES_GAME_ORIGINS`,
     e.g. `https://game.example`) that are never granted the HUD, written as the
     `gameSdkDenyOrigins` field of both documents
     ([wrapper.md](../specs/wrapper.md#configuration)); unset or empty writes
     none. Such a game plays under the Wrapper's bar, with no cover. Add the
     origin to revoke a grant ahead of the backend's revocation. The switch
     changes only with a configuration redeploy (**Redeploy**, below): setting
     the secret alone changes nothing a player loads. A malformed list (plain
     `http`, a path, an origin twice) fails the configuration job
     (`invalid-game-sdk-deny-origins`)
     (`gh secret set PAGES_GAME_SDK_DENY_ORIGINS --env pages-stage`, and so on).
   - **`PAGES_STEPS_AUTOPLAY`** (optional): `true`, `false`, or unset (unset
     means `false`), written as the `stepsAutoplay` field of both documents
     ([wrapper.md](../specs/wrapper.md#configuration)); any other value fails
     the configuration job. While it is not `true`, a steps game's session
     offers no autoplay, in the bar or in a game's own HUD, whatever its
     Snapshot's policy says, as before steps autoplay. Set it to `true` only
     once the environment's operators know that their autoplay policy
     (`context.autoplay`) now covers steps games too
     (`gh secret set PAGES_STEPS_AUTOPLAY --env pages-stage`, and so on).
   - **`PAGES_PLAYGROUND_PROJECT`**: the name of the hosted game SDK
     playground's own Pages project (a fifth project, created like the others),
     where `.github/workflows/pages-playground.yml` uploads
     `pnpm build:playground`'s output from `main`, served at `/playground/`. It
     has the contracts' test vectors and no Play API, key, or configuration
     document. The workflow's deploy job, in this environment, reads only the
     Pages credential and the project names; it refuses a name that is not a
     Pages project name or that names another site's project (the upload would
     replace that site). Its origin is published in the game SDK's docs
     (`docs/game-sdk/testing.md`, `docs/game-sdk/walkthrough.md`) once its first
     deploy has run
     (`gh secret set PAGES_PLAYGROUND_PROJECT --env pages-stage`).
   - **`PAGES_CHAIN_PINS`**: JSON with exactly `environment`, `runtimeSigner`,
     and `registryDomain` ([wrapper.md](../specs/wrapper.md#configuration)), and
     optionally `demoSigner` (**Setting `demoSigner`**, below),
     `drawRegistryDomain`, `earlierPins` (below), and `recordEndpoint`
     (`{ "url": "<https endpoint>", "chainId": <integer> }`, the contract
     record's endpoint, V-40; the verifier's document only, and its origin joins
     the verify page's CSP `connect-src`). Staging is `environment: "preview"`.
     `registryDomain` is the registry's chain; take the values from the backend
     for that environment's engine.

     `drawRegistryDomain` (optional; W-75, RFC-008) is the draw registry's
     EIP-712 domain, `{"chainId":<number>,"verifyingContract":"<address>"}`, the
     domain a book round's signed start is checked and signed under. Take both
     values from the backend for that environment's engine (its deployed draw
     registry); never copy them from `registryDomain`, which is another
     contract. The chain id is a whole number from 1 to 2^53 - 1 and the
     contract a non-zero address; anything else fails the config job
     (`invalid-domain at drawRegistryDomain`, for each site). Leave it out until
     the backend says signed starts are coming for the environment: without it
     the Wrapper signs no start, and a document without it stays valid. It goes
     into both sites' documents. The field goes into the secret only after the
     kit that supports it is on `main`; before that the config job refuses it
     (`field drawRegistryDomain is not a chain pin`).

     The verify page checks a round's signature under the configured
     `registryDomain` and `runtimeSigner`, or under a pair listed in
     `earlierPins` ([V-3b](../specs/verify-page.md#configuration-v-3)):
     `[{"registryDomain":{"chainId":<number>,"verifyingContract":"<address>"},"runtimeSigner":"<address>"}]`,
     with no end time; an entry may also carry the pair's
     `"drawRegistryDomain"`, in the same shape. With a draw domain set, the
     outgoing entry carries the outgoing draw domain, so it is not the current
     pair even when only the draw domain changed. So a change of domain or
     signer fails earlier rounds' check 3 ("The backend's signature"), and their
     links read as not matching their evidence, only when the outgoing pair is
     not listed. With no list, a round closed before the change fails only check
     3, and a round played after it passes all seven.
     - **Append the outgoing pair in the same edit** of the secret that changes
       the current one. The config job refuses an entry that is the current
       pair, so appending it without changing the current pins fails the job;
       going back to a listed pair means removing it from the list and appending
       the pair being left in the same edit, unless that pair's rounds should
       fail (a leaked or revoked key).
     - **The list may hold more than one pair.** Each change of domain or signer
       appends the pair it leaves and keeps the entries already there. Order
       does not affect matching: a round's domain and signer select the pair.
       `gh secret set` replaces the whole value and nobody can read a secret
       back, so build the new value from the verifier's served
       `environment-config.json`, the one document that holds the list (that of
       the deployment now live, which during a rollback is older than the last
       successful run). Take only the fields of `PAGES_CHAIN_PINS`
       (`environment`, `runtimeSigner`, `registryDomain`, `drawRegistryDomain`
       when present, `earlierPins`, `recordEndpoint` when present): the
       document's other fields fail the config job. No `earlierPins` field means
       an empty list. To see a rollback, open the verifier project's
       Deployments, or ask the Pages administrator: the live production
       deployment should be the newest successful one. If the verifier is rolled
       back, do not build the value from it: it can lack newer entries or hold a
       pair removed because its key leaked or was revoked. Agree the value with
       whoever set the secret, and redeploy `main` first only when it is safe to
       end the rollback. Until a value is agreed, leave the secret as it is. If
       the verifier is not rolled back, compare the secret's update time in
       `gh secret list --env pages-stage` with the start time of the
       `config-stage` job in the last successful Pages run. If the secret was
       updated at or after that time, or the timing is unclear, the two may
       differ, so redeploy `main` first to serve the secret's value, or ask
       whoever set it. Nobody else should change the secret between this check
       and setting the new value, because `gh secret set` replaces the whole
       value.
     - **Never list a leaked or revoked key's pair.** Its rounds then fail check
       3 on purpose; the page has no other handling for them. A pair already
       listed whose key leaks or is revoked comes off the list as soon as that
       is known, followed by a redeploy; until then the page still accepts what
       that key signs.
     - **The field goes into the secret only after the kit that supports it is
       on `main`.** Before that, the config job refuses it
       (`field earlierPins is not a chain pin`).
     - **In production, the config job runs at the deployed tag's commit**
       (`config-prod` in `pages-prod.yml`), so the document and the page always
       come from one release; the release's own `prod-check` check runs the same
       build at the same commit before it publishes. A release without support
       for the field fails that job with the same issue and deploys nothing, and
       the sites stay as they are. Set the field in `pages-prod-config` no
       earlier than when the release that first carries it is about to deploy.
       After that, a dispatch to an earlier tag fails the same way until the
       field is removed from the secret, and that release then fails earlier
       rounds' check 3 again. A rollback in Pages runs no config job and
       restores that deployment's own document.
     - Only the verifier's `environment-config.json` carries the list, and only
       when it has an entry; the Wrapper's never does, and the Wrapper still
       binds and checks only under the current pins. A verify page opened on the
       Wrapper's own site reads the Wrapper's document, so it does not accept an
       earlier pair; the Wrapper's verify link opens the verifier's site.
     - The list covers check 3 only.

**The Pages projects may be managed as code by the Pages administrator**: their
environment variables, bindings, and compatibility date. Ask the Pages
administrator for any change to a project setting; never make it in the
Cloudflare dashboard, because their next apply removes a setting added outside
their code. A setting reaches a site only with its next deployment, so after
such a change, when the Pages administrator asks, redeploy `main` (**Redeploy**,
below) or push to `main`.

No repository variable is needed. A run with the token or the account id missing
fails in its first deploy step, naming what is missing. A configuration value
that is missing or makes an invalid document fails the config job, naming the
input or the field and the issue, never a value.

**Removing the chain fields and secrets** (once, with the kit change that
deletes the kit's chain reads, rollout step 4 of
[Rolling out the player-seeded start](#rolling-out-the-player-seeded-start)).
For a human maintainer with the secrets of `pages-stage` and
`pages-prod-config`. The kit reads no chain, so four fields of
`PAGES_CHAIN_PINS` go (`entropyChainKind`, `entropyChainId`, `minRpcQuorum`,
`tipLagMargin`), and three secrets are no longer read (`PAGES_RPC_ENDPOINTS`,
`PAGES_RPC_ORIGINS`, `PAGES_REFUSE_OLD_RULE_STARTS`). The field list of the
configuration tool is closed, so the kit before the change refuses a
`PAGES_CHAIN_PINS` without the four fields, and the kit with it refuses one that
still has them (`field entropyChainKind is not a chain pin`); the pins and the
code change in one step. The secrets that are no longer read are deleted last,
because every older build still names them. Secrets are deleted only after the
rollback window of the backend has passed.

1. Wait until the pull request is approved by every gate and ready to merge, and
   until the backend has stopped using chain-read entropy through its rollback
   window, with no open `block` round. Agree who sets the secrets and who
   merges, and hold every other merge to `main` (every push deploys staging)
   from step 2 until step 4 is done.
2. Build the new `PAGES_CHAIN_PINS` for each environment from the verifier's
   served `environment-config.json`, as for `earlierPins` (above, after checking
   for a rollback and for a newer secret): the same value without
   `entropyChainKind`, `entropyChainId`, `minRpcQuorum`, and `tipLagMargin`;
   `environment`, `runtimeSigner`, `registryDomain`, `drawRegistryDomain`,
   `earlierPins`, and `recordEndpoint` stay as they are. Never paste a value
   into an issue, a pull request, or a log.
3. **Staging.** Right before the merge, set `PAGES_CHAIN_PINS` in `pages-stage`
   to the new value (`gh secret set PAGES_CHAIN_PINS --env pages-stage`), and
   merge the pull request at once. Its push to `main` runs the Pages workflow:
   `config-stage` builds both documents with the new code and the new secret,
   and `deploy-stage` deploys them. Verify both sites'
   `<site>/environment-config.json` has none of the removed fields (nor
   `rpcEndpoints` nor `refuseOldRuleStarts`), every other value is what it was,
   the Wrapper's `Content-Security-Policy` `connect-src` is `'self'` and the
   Wrapper's own origin, and the verifier's lists the record endpoint's origin
   alone. Then open a new Wrapper session from a fresh launch and start a round.
4. **Production.** `config-prod` and the release's `prod-check` run at the
   release commit, so set `PAGES_CHAIN_PINS` in `pages-prod-config` to the new
   value no earlier than when the release that first carries the change is about
   to be cut, and cut it at once. A dispatch of "Pages production" to an earlier
   tag then fails in `config-prod` (`field entropyChainKind is not a chain pin`)
   until the secret is set back to its old value. After the deploy, verify both
   sites as in step 3.
5. **After the rollback window** of a Pages rollback (a rollback serves that
   deployment's own files and runs no configuration job, so it needs no secret):
   delete `PAGES_RPC_ENDPOINTS`, `PAGES_RPC_ORIGINS`, and
   `PAGES_REFUSE_OLD_RULE_STARTS` from `pages-stage` and `pages-prod-config`
   (`gh secret delete <name> --env <environment>`). No workflow reads them any
   more.

If the change will not merge after all, set `PAGES_CHAIN_PINS` back to its
previous value, with the four fields, before any other merge to `main`.

**A failed configuration job in this window** means the secret and the code
disagree: one has landed without the other. A run of the old code with the new
pins fails `config-stage` in the Wrapper's validator, naming the missing chain
fields; a run of the new code with the old pins fails it with
`PAGES_CHAIN_PINS: field entropyChainKind is not a chain pin`. Either way the
job stops the deploy before anything is uploaded: the deployed sites stay as
they were, and sessions keep the configuration they booted with. Complete the
step that is missing (set the secret, or merge the pull request), then redeploy
`main` (**Redeploy**, below) once both have landed: a new run, never "Re-run
failed jobs" on the failed one, which keeps its old commit.

**Production** (`.github/workflows/pages-prod.yml`;
[ADR-009](../decisions/ADR-009-production-pages-deploy-trigger-and-source.md),
decision 3). A release deploys production in the same run: the release
workflow's `production` job calls `pages-prod.yml` with the Wrapper's new tag
after `wrapper-assets` (a tag or a release made with the job token starts no
other workflow). Production serves the Wrapper's and the verifier's sites, each
with the proxy worker and its configuration document, as on staging; it serves
no reference game, and frames the real game origins. Its jobs:

| Job             | Permissions                            | Environment         | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| --------------- | -------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `release-check` | `actions: read`, `contents: read`      | none                | checks the tag's shape, refuses a dispatch while a release run is not completed, refuses a dispatched tag that is a prerelease, is not among the published releases, or is older than the latest published release (`gh release list`; an API error fails the job), and resolves the tag's commit (`git ls-remote`; when the release calls it, the release's own commit)                                                                                                                                  |
| `prod-verify`   | `contents: read`, `attestations: read` | none                | downloads the tar and its `.sha256` from the Wrapper's release by tag, checks that the `.sha256` names the tar and matches it, and runs `gh attestation verify` ([Verify before and after](#verify-before-and-after)) with `--source-digest` the tag's commit                                                                                                                                                                                                                                             |
| `prod-worker`   | `contents: read`                       | none                | after `prod-verify` (the attestation proves the commit before its code runs), builds the proxy worker with `tsc` at the tag's commit, with staging's own script (not attested)                                                                                                                                                                                                                                                                                                                            |
| `config-prod`   | `contents: read`                       | `pages-prod-config` | after `prod-verify`, builds and validates the configuration documents (two, or three with `PAGES_SIGNER_ORIGIN`) from that environment's secrets (the same names as staging's) at the tag's commit, in production mode (`--production`, which refuses `PAGES_ACCEPT_PENDING_NOTICES`), and uploads them encrypted with that environment's `PAGES_CONFIG_KEY` (an Actions artifact of this public repository can be downloaded by anyone), never in the clear; that environment holds no deploy credential |
| `deploy-prod`   | `contents: read`                       | `pages-prod`        | runs no repository code: downloads the tar again by tag, refuses any download whose SHA-256 is not its producing job's digest, decrypts the configuration documents with its own copy of `PAGES_CONFIG_KEY`, refuses a tar whose version (its file name, and the Wrapper's `package.json` at the tag's commit) is not the tag's, lays out the sites (the signing page's only with its document), writes their `_headers` with staging's own script, and runs `wrangler pages deploy`                      |

**The configuration tool's own rules** (specs/client-kit.md, The Pages sites'
configuration), on staging and production alike: every origin the deploy's
headers step reads (each game and operator origin, the Wrapper's origin, the
verifier's record endpoint's origin) must be `https` with a lowercase host of
letters, digits, `-`, and `.` and an optional port, exactly what that step
accepts: no uppercase letter, no `_`, no IPv6 literal, no `http`. **Production
mode** (`--production`) also requires `PAGES_CHAIN_PINS`' `environment` to be
`production`; staging's `config-stage` runs as `preview`, without it.

**The same checks run before the release publishes**: the release workflow's
`prod-check` job (`.github/workflows/pages-prod-check.yml`; Release, step 3)
runs `config-prod`'s steps in `pages-prod-config` at the release commit, then
the deploy's own headers step on the documents (so a `_headers` line over the
Pages limit of 2,000 characters, which grows with the number of origins, fails
here, naming the site and the header), and `deploy-prod`'s own "Require the
Pages settings" step in `pages-prod`, with no checkout and no repository code,
after the configuration check, whose output says whether production names a
signing page; `publish` needs it. So a missing or refused value in either
environment stops the release before npm publishes; `config-prod` and
`deploy-prod` check the values again at deploy time. The token is only required
to be set, not verified with Cloudflare (ADR-009, amendment note), so an expired
token still fails `deploy-prod`: rotate it (Rotate the Pages token, below), then
dispatch "Pages production" from `main` with the release's tag. After changing a
production secret, the next release checks it before it publishes; a redeploy by
tag checks it in `config-prod` and `deploy-prod` before it deploys. A project
name must be a Pages project name (lowercase letters, digits, and inner dashes,
at most 63 characters), and the names must differ. `PAGES_SIGNER_PROJECT` is
required only when production's configuration names a signing page
(`PAGES_SIGNER_ORIGIN` set in `pages-prod-config`); when it is set, it is held
to the same two rules. Both environments must hold the same `PAGES_CONFIG_KEY`
(below): `config-check` outputs a fingerprint of its copy, which `deploy-check`
compares with its own, so a mismatch stops the release before npm publishes;
neither value is printed.

Only `deploy-prod` is in the concurrency group `pages-prod`
(`cancel-in-progress: false`), so production deploys never overlap and a staging
run never touches them. The `release` approval of `publish` is the release's
human gate, and the deploy refuses any tar whose attestation does not verify. A
**required reviewer on `pages-prod`** (Settings, Environments, `pages-prod`,
Required reviewers; the people are the maintainers' to name, never written in
this repository) is a **required setting**: a redeploy by dispatch (below) has
no other human gate, and the guards `release-check` adds to a dispatch are code
only. A release's own deploy, and `deploy-check` before `publish`, run in the
same environment, so they wait for the same approval; a dispatch-only
environment would avoid that, at the price of a workflow change and a second
copy of the deploy secrets, and is not built (ADR-009, amendment note of
2026-11-30). `pages-prod` holds the secrets `CLOUDFLARE_API_TOKEN`,
`CLOUDFLARE_ACCOUNT_ID`, `PAGES_WRAPPER_PROJECT`, and `PAGES_VERIFIER_PROJECT`
(the production project names), and `PAGES_SIGNER_PROJECT` (the signing page's
production project name; required only once `PAGES_SIGNER_ORIGIN` is set), and
`PAGES_CONFIG_KEY`; `pages-prod-config` holds `PAGES_WRAPPER_ORIGIN`,
`PAGES_VERIFIER_ORIGIN`, `PAGES_CHAIN_PINS`, `PAGES_GAME_ORIGINS`, and
`PAGES_OPERATOR_ORIGINS`, and, once production turns the wallet delegation on,
`PAGES_SIGNER_ORIGIN` (never `PAGES_ACCEPT_PENDING_NOTICES`), and
`PAGES_CONFIG_KEY` with the same value as `pages-prod`'s: 64 lowercase
hexadecimal characters from `openssl rand -hex 32`, generated for this one
purpose (never another secret reused), as secret as the token, with which
`config-prod` encrypts the documents it hands to `deploy-prod`. Set it in both
before publishing is turned on (a missing or different copy stops the release in
`prod-check`, by name). Both environments, and `release`, are created, protected
and **restricted to `main`** (deployment branches and tags: selected branches,
rule `main`; a required setting, as for `pages-stage` above, since a workflow
file on another branch could otherwise name the environment and read its
secrets), before publishing is turned on (Bootstrap step 8). Nothing reaches
production until the publish path is on (#154).

**Redeploy or roll forward by tag; never roll back.** Run the "Pages production"
workflow by hand from `main` with the tag
`@intraverse/se-client-wrapper@<version>` of a published, stable Wrapper
release: it goes through the same checks. Choose `main` in "Use workflow from"
(`gh workflow run pages-prod.yml --ref main -f tag=<tag>`): from any other
branch `release-check` is skipped, every job after it skips, and the run ends
green with nothing deployed. A dispatch has code-side guards besides the
required reviewer (above), all in `release-check` and failing closed: it refuses
a prerelease tag (`-rc.1` and the like); a tag that is not among the published
releases (`gh release list`, drafts and prereleases left out; an API error fails
the job, it is never read as "no newer release"); and a tag whose version is
lower than the latest published stable release of the Wrapper (compared part by
part as numbers, so 1.10.0 is above 1.9.0). To go back to an earlier release,
use a Pages rollback. `deploy-prod` then refuses, once it has unpacked the tar,
one whose version is not the tag's: the tar's own files record no version, so it
holds the tar's file name and the Wrapper's `package.json` at the tag's commit
to the tag. **The release always wins**: the dispatch refuses while a run of the
release workflow is requested, queued, pending, waiting for its reviewers, or in
progress (even a short "nothing to release" run), so it never replaces a
release's pending deploy; run it again once that run has finished. A window
remains (the check and the deploy are not atomic): if a release run that started
after the check has its pending `deploy-prod` replaced by the dispatch's,
redeploy that release's tag the same way. A **Pages rollback** of each
production project ([Roll back or deprecate](#roll-back-or-deprecate)) is never
blocked by a release run.

**A failed production deploy is redeployed by tag, never by re-running the
release run.** "Re-run failed jobs" re-runs only the failed jobs and those after
them, and GitHub keeps the outputs of the jobs it does not re-run, so when
`deploy-prod` failed it downloads `_worker.js` and the two configuration
documents from the earlier attempt, which `prod-worker` and `config-prod` keep
one day: after a day it fails at the download. "Re-run all jobs" runs
`changesets-mode` again, which finds every version tagged and ends with "nothing
to release", so `publish` and every job after it (`production` included) are
skipped and the run ends green with nothing deployed. Fix the cause (a missing
`pages-prod` secret, a configuration value, the Pages project), then dispatch
"Pages production" from `main` with the release's tag, as above.
<!-- TODO(hosting, #133): deferred to #133 (owner: the Pages administrator). The production projects and hostnames, the secrets of the `pages-prod` and configuration environments, the operator and game origins; shared out of band, never written in this repository. -->

**Before the first deploy: each production project's default hostname.** A Pages
project is reachable at its default `<project>.pages.dev` hostname as well as at
any custom domain, and the origin is not confidential (ADR-008, amendment note
of 2026-12-01): the controls are the CSP lists, the origin allowlists, W-37, the
signing page's origin check, and the backend's checks. For each production Pages
project, the Pages administrator records, before the first deploy, whether that
default hostname is acceptable (ADR-009, amendment note of 2026-12-01):

1. With the Cloudflare API,
   `GET /accounts/<account id>/pages/projects/<project>` and read `subdomain`
   and `domains`.
2. `curl -I https://<subdomain>/`: does the default hostname serve the site?
3. If only a custom domain should serve, disable the default hostname where the
   account allows it, or put Cloudflare Access in front of it.

No real value is written in the repository, an issue, or a pull request. The
signing page and the reference game are expected to be served from
`pages.dev`-style origins on another registrable domain, so for them the default
hostname is the intended origin.

**After the first deploy** (the real test: zone-wide settings can still answer
with a 403 or a challenge page), checks 1 to 4 on the Wrapper's and the
verifier's sites and check 5 on the game's site (the signing page's site has its
own checks, step 5 of
[Turning on the wallet delegation](#turning-on-the-wallet-delegation)):

1. A `/play/v1` call through the proxy on the Wrapper's site, and a `/verify/v1`
   call on each of those two sites, return the API's JSON (an API error in JSON
   is fine), with `Content-Type: application/json`, not an HTML challenge page,
   a 403 from the edge, or the proxy's bare 502 (a missing project variable, an
   old compatibility date, or an unreachable API). For example
   `curl -s -i -X POST <the Wrapper's site>/play/v1/sessions:redeem -H 'Content-Type: application/json' --data '{}'`.
   The answer carries the proxy's `Content-Security-Policy` and
   `X-Content-Type-Options: nosniff`.
2. On the verifier's site, a `/play/v1` path is not forwarded (the site's static
   page or a 405, never the API's JSON).
3. On the Wrapper's and the verifier's sites, `<site>/environment-config.json`
   is that site's document (the game's site has none).
4. The response headers of `/` and `/verify/` on the Wrapper's site, and of `/`
   and `/verify/rounds/<a round id>` on the verifier's: each has exactly one
   `Content-Security-Policy` (the Wrapper's on `/`, the verify page's on
   `/verify/` and everywhere on the verifier's site), plus `Referrer-Policy`,
   `X-Content-Type-Options: nosniff`, `Permissions-Policy`,
   `Strict-Transport-Security: max-age=31536000`, and one
   `Cross-Origin-Opener-Policy` (`same-origin-allow-popups` on the Wrapper's
   `/`, `same-origin` on `/verify/` and everywhere on the verifier's site). Two
   policies mean Pages merged the rules: stop deploying
   (`gh workflow disable pages.yml`) and fix the headers step.
5. On the game's site, `/` answers the game page with one
   `Content-Security-Policy` whose `frame-ancestors` is the Wrapper's origin
   followed by the operator origins (the Wrapper's alone when there are none),
   plus the Wrapper's `Permissions-Policy`, `Referrer-Policy`, and
   `X-Content-Type-Options`. A launch of `coin-flip-v1` through the Wrapper
   loads `<game origin>/?parentOrigin=...` in its frame with a 200 and no
   `frame-ancestors` or `frame-src` violation in the browser console (the frame
   shows from its mount, inert until a round is ready, W-57, W-58). On staging,
   a started round plays: the game takes input.

Check them again after any change to `headers.json`, the proxy, the
configuration, the reference game, or the projects' settings.

**Redeploy** `main` without a commit: run the Pages workflow by hand on `main`
(Actions, Pages, Run workflow). Needed after a change to a Pages project setting
or to a `pages-stage` secret.

**Rollback:** in the Cloudflare dashboard, the project's Deployments, choose the
last good production deployment and Rollback; or the Pages API's rollback of a
deployment, with an API token of the Pages administrator's (not the CI token's
value, which is never copied out of the environment). Roll back each project
that needs it; a rollback serves that deployment's own files, worker, and
configuration at once. The next merge to `main` deploys again, so fix forward
before merging, or hold the rollback by disabling the workflow
(`gh workflow disable pages.yml`, or Actions, Pages, Disable workflow) and
re-enable it (`gh workflow enable pages.yml`) once the fix is merged; a push
while it is disabled deploys nothing, so redeploy `main` by hand after
re-enabling it. Disabling the workflow does not cancel a run that has not
finished (queued, pending in the `pages` concurrency group, waiting, or
running), which would deploy over the rollback: before rolling back, list every
unfinished Pages run
(`gh run list --workflow pages.yml --all --json databaseId,status --jq '.[] | select(.status != "completed") | .databaseId'`;
`--all` because `gh run list` leaves out a disabled workflow's runs without it)
and cancel each (`gh run cancel <id>`). Each deployment records the commit
(`--commit-hash`) it came from, and its run logs every digest.

**Rotate the Pages token:** the Pages administrator creates a replacement with
the same scope, writes it into the `pages-stage` environment's
`CLOUDFLARE_API_TOKEN`, runs the workflow by hand on `main` to prove it, and
revokes the old token. Record the date (the secret name and date only).

**Rotate the configuration key:** generate a new key (`openssl rand -hex 32`)
and set it, with one value, in `pages-stage`, `pages-prod-config`, and
`pages-prod` (`gh secret set PAGES_CONFIG_KEY --env <environment>`), then run
the staging workflow by hand on `main`. Production needs no run of its own: the
next release's `prod-check` compares the two production copies' fingerprints and
stops before publishing when they differ. Do not rotate while a release, a
redeploy, or a staging run is in progress: a job that encrypts with the old key
and a job that decrypts with the new one fail the run, by name. Record the date
(the secret name and date only); never paste a value into an issue, a pull
request, or a log.

#### Turning on the wallet delegation

The wallet delegation (se-client-kit#220;
[specs/wrapper/the-wallet-delegation.md](../specs/wrapper/the-wallet-delegation.md),
[specs/signing-page.md](../specs/signing-page.md)) is offered in an environment
only when its Wrapper's configuration names the signing page
(`signingPageOrigin`, from `PAGES_SIGNER_ORIGIN`) **and** the release holds a
notice the environment accepts. Production accepts only `approved` notices, and
the backend's list holds only `en-draft-1`, `pending` until its legal review: so
production plays exactly as before until a release vendors an `approved` notice,
whatever its secrets say.

**Staging, with the pull request that builds it (#220).** For a human maintainer
with the `pages-stage` secrets, or the Pages administrator. Staging needs only
three secrets, all in `pages-stage`: `PAGES_SIGNER_ORIGIN`,
`PAGES_ACCEPT_PENDING_NOTICES`, and `PAGES_SIGNER_PROJECT` (the signing page's
Pages project name; `pages.yml` reads it from a secret, as it reads the names of
staging's other projects. The secrets are set **before the merge**: the Pages
workflow before #220 does not pass them to any job, so setting them early
changes nothing, and the push that merges #220 deploys the signing page at once.

1. Ask the backend team to confirm that staging's backend accepts
   `keyDelegation` on a start and accepts pending notices (its own setting); if
   it accepts no pending notice, leave `PAGES_ACCEPT_PENDING_NOTICES` unset:
   staging then offers nothing until an `approved` notice is vendored.
2. The Pages administrator creates the signing page's Pages project (Direct
   Upload, production branch `main`, no custom domain, no environment variable)
   in the same account, and notes its Pages origin.
3. When the pull request is approved by every gate and ready to merge, set
   `PAGES_SIGNER_ORIGIN` (that origin), `PAGES_ACCEPT_PENDING_NOTICES` (`true`),
   and `PAGES_SIGNER_PROJECT` (the project's name) in `pages-stage`
   (`gh secret set PAGES_SIGNER_ORIGIN --env pages-stage`, and the same for the
   others). Never paste a value into an issue, a pull request, or a log.
4. Merge. Its push to `main` runs the Pages workflow: `config-stage` builds the
   three documents from one input, and `deploy-stage` deploys the four sites.
5. Verify: the Wrapper's `<site>/environment-config.json` has
   `signingPageOrigin` (the signing page's origin) and `acceptPendingNotices`
   `true`; the verifier's has neither; the signing page's
   `<signer origin>/environment-config.json` is `environment` `preview`,
   `wrapperOrigins` the Wrapper's origin alone, and `acceptPendingNotices`
   `true`; `<signer origin>/` answers the signing page with SP-13's headers (its
   Content Security Policy with `connect-src 'self'` and
   `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`,
   `Strict-Transport-Security: max-age=31536000`, and no
   `Cross-Origin-Opener-Policy`); and `<Wrapper origin>/signer/` does **not**
   answer the signing page (the Wrapper's site never serves it). Then, on a
   desktop browser with a test wallet, open a fresh launch, choose "Link a
   wallet" in the menu, sign in the window, and start a round: it starts, and
   its verify page shows check 9, the wallet link, matching.

**A failed configuration job in that window** (a merge or a redeploy between
steps 3 and 4 does not fail: the old workflow ignores the two secrets) means a
value is refused: the job names the input and a code, never the value
(`PAGES_SIGNER_ORIGIN: not-https-origin` or `overlapping-origins`, the same as
the Wrapper's or the verifier's origin;
`PAGES_ACCEPT_PENDING_NOTICES: neither unset nor true`), or the document and
field the Wrapper's validator refuses
(`wrapper document: signing-page-same-site at signingPageOrigin`, a signing page
on the Wrapper's registrable domain; `overlapping-origins`, a game's or an
operator's origin), or the one the signing page's own validator refuses
(`signer document: <code> at <field>`, from
`apps/signing-page/config-check-cli.ts`). Fix the secret and redeploy `main`. To
turn the delegation off again, remove `PAGES_SIGNER_ORIGIN` and redeploy `main`:
the Wrapper's document loses `signingPageOrigin`, so no new session offers it (a
session already open keeps the document it booted with), and the deploy uploads
no signing page; its last deployment stays live but is reached by no Wrapper.

**Production.** Two preconditions, both required, before anyone sets a
production signer secret:

1. **The texts are reviewed.** The consent dialog's, the player messages', and
   the signing page's English texts are staging drafts (W-65, W-69, W-71, SP-10,
   and the header's of SP-17); they are reviewed (and changed in a kit release
   if the review asks) before production's `PAGES_SIGNER_ORIGIN` is set, and
   before this release is deployed to a production that already has it set. The
   notice itself is the backend's and goes through its own legal review.
2. **The backend is ready.** The backend team confirms that production's first
   backend release is live and accepts `keyDelegation` on a start.

After both, the Pages administrator creates the production project as in step 2,
then sets production's two secrets: `PAGES_SIGNER_PROJECT` (its name) in
`pages-prod` and `PAGES_SIGNER_ORIGIN` (its Pages origin) in
`pages-prod-config`. Production reads its project name from a secret, as it does
its other two. Never set `PAGES_ACCEPT_PENDING_NOTICES` there: the configuration
job refuses `true` in production mode, even without `PAGES_SIGNER_ORIGIN`, and
so do the validators. Set both secrets before the next release: with
`PAGES_SIGNER_ORIGIN` set and no `PAGES_SIGNER_PROJECT`, `deploy-check` stops
the release before it publishes. The next release's `prod-check` checks the
values before it publishes, and its deploy (or a redeploy by tag) lays out the
signing page with the Wrapper. Until a release vendors an `approved` notice,
production offers no delegation even with these set; the first such release
turns it on at its deploy. Verify as in step 5, with `environment` `production`
and no `acceptPendingNotices: true` anywhere.

**Rolling back.** Roll the Wrapper's and the signing page's projects back
together, to deployments of the same release, never one alone: the Wrapper's
`signingPageOrigin` must name a signing page of its own release. Do not roll the
Wrapper or the verifier back below the release that accepts the backend's
key-delegation additions (the `KEY_DELEGATION_*` codes,
`RoundVerification.keyDelegation`, and the `key_delegation` check) while the
backend emits them in that environment (RFC-006's kit-first rule): ask the
backend team first.

### Rolling out the player-seeded start

The kit's side of the backend's four steps
([RFC-009](../rfcs/active/RFC-009-one-player-seeded-start-in-the-kit.md),
Migration;
[ADR-015](../decisions/ADR-015-the-player-seeded-start-in-the-kit.md)). Old
rounds stay verifiable from their stored `block` value for good; nothing here
changes how one is verified. The kit reads no chain and the engine starts every
round under the one rule, so there is no switch left in the kit.

**Setting `recordEndpoint`** (V-40): the verify page reads a contract record
through one public endpoint, a field of `PAGES_CHAIN_PINS` written into the
verifier's document only (`{ "url": "<https endpoint>", "chainId": <integer> }`;
optional). The deploy's headers step adds its origin to the verify page's
`connect-src`, and to nothing else.

1. Set `PAGES_CHAIN_PINS` in the environment's secrets (`pages-stage`, and
   `pages-prod-config` when production wants it) to its current value plus
   `recordEndpoint`, and nothing else changed (built as for `earlierPins`,
   above). Then redeploy (**Redeploy**, below).
2. Verify the verifier's `<site>/environment-config.json` has `recordEndpoint`
   and the Wrapper's has no such field, every other value is what it was, and
   the verify page's `Content-Security-Policy` header lists the record
   endpoint's origin in `connect-src`.

The release's `config-check` reads the same secrets in production mode, so a
malformed value stops the release before npm publishes
(`PAGES_CHAIN_PINS: recordEndpoint is not a { url, chainId }`, or
`not-https-origin at recordEndpoint.url`).

**Setting `demoSigner`** (ADR-021): demo rounds (Fun Mode) are signed by a demo
key, and the Wrapper and the verify page accept one only when the document pins
its address, a field of `PAGES_CHAIN_PINS` written into both documents right
after `runtimeSigner` (optional; a non-zero address). The backend's demo key
yields the address; never put the key itself anywhere in the kit. The demo
domain is derived from the address (chain id `0x44454D4F`, the address as the
contract), so there is nothing else to set. Until it is set, a demo round fails
closed in the Wrapper (the round-failed state) and on the verify page (check
12).

1. Get the address of each environment's demo key from the backend team.
2. Set `PAGES_CHAIN_PINS` in the environment's secrets (`pages-stage`, and
   `pages-prod-config` when production wants it) to its current value plus
   `demoSigner`, and nothing else changed (built as for `earlierPins`, above).
   Then redeploy (**Redeploy**, below).
3. Verify both sites' `<site>/environment-config.json` have `demoSigner` and
   every other value is what it was. Never add it to an `earlierPins` entry: the
   job refuses one that carries it.

The release's `config-check` reads the same secrets in production mode, so a
malformed value stops the release before npm publishes
(`wrapper document: invalid-signer at demoSigner`). A leaked demo key is
replaced the same way, by pinning the new address.

**The chain fields and secrets** are removed with the kit change that deletes
the chain reads, in the order of **Removing the chain fields and secrets**
(under **Deploy to Cloudflare Pages**).

### Roll back or deprecate

- **A bad Wrapper deploy:** roll the Pages projects back to the previous
  deployment ([Deploy to Cloudflare Pages](#deploy-to-cloudflare-pages),
  Rollback), which serves each project's last good deployment (a dispatch of the
  "Pages production" workflow only redeploys a published release or moves
  forward to a newer one: it refuses a prerelease, a tag that is not a published
  release, and one older than the latest published release; a Pages rollback is
  never blocked). Check that a dispatch's `deploy-prod` ran: a dispatch from
  another branch ends green with nothing deployed. Then fix forward here: a
  changeset, a patch release, and a new digest. Nothing in this repository is
  rolled back; a released artifact is never rebuilt in place.
- **A bad npm version:** do not unpublish a version others may depend on. An org
  owner, signed in to npm with two-factor (never from CI, never with a token in
  a file), runs
  `npm deprecate @intraverse/se-client-<name>@<version> "<what is wrong>; use <fixed version>"`,
  then the fix ships as a patch through the normal release, and both are
  recorded in the changelog. If the bad version is `latest`, the patch moves
  `latest` on publish; to move it sooner, the same org owner runs
  `npm dist-tag add @intraverse/se-client-<name>@<previous good version> latest`.
  Unpublish only a version that contains a secret or malicious code, and only an
  org owner, within npm's rules, as part of the incident below.
- **A contract mismatch** (the backend moved): sync the contract, release a
  patch or minor, promote; until then keep the previous Wrapper digest in place.

<!-- TODO(release, #208): deferred to #208 (owner: TPO, with an org owner for npm; reason: it needs the first published version, and nothing is published yet). Rehearse once: the npm deprecation and dist-tag steps on the first published version, and a Pages rollback. The npm steps cannot be exercised before the first publish; the dry run covers everything up to the publish. -->

### Rotate the npm credential

The release uses npm trusted publishing (Bootstrap step 6), so there is no
stored npm token to rotate: each publish exchanges the job's short-lived OIDC
token. These steps apply only if a later, recorded decision moves to a stored
token:

1. An org owner creates the replacement credential in npm with the narrowest
   scope (publish for the kit's packages only), and writes it into the `release`
   environment secret. It is never pasted in a chat, an issue, or a log.
2. Run a release of a trivial change to prove the new credential works.
3. Revoke the old credential in npm.
4. Record the date (the secret **name** and date only) with the org owners'
   access notes.

## Verification

- The settings in Bootstrap read back correctly: use the read-only `gh api`
  calls for rulesets, environments, collaborators, and CODEOWNERS errors against
  this repository.
- A test pull request cannot be merged without a code owner's approval and every
  review thread resolved (except by an organization admin's bypass). `ci-ok` is
  not enforced by the ruleset; check it is green before merging.
- `pnpm release:dry-run` prints no problem and two equal Wrapper digests.
- A release's packages show provenance, and the bundle matches its manifest.

## Troubleshooting

- **A check passes locally or in CI but should fail (or the reverse).** wireit
  may have restored a cached result. Run `pnpm clean:cache && pnpm check`; then
  fix the script's `files` so every input is declared. In CI, a changed lockfile
  or any declared input already changes the cache key.
- **`pnpm install --frozen-lockfile` fails on a fresh worktree.** `node_modules`
  and `.wireit` are per worktree; the lockfile is out of date only if
  `package.json` changed without `pnpm install`.
- **A new dependency version cannot be resolved.** It is younger than seven days
  (`minimumReleaseAge`); wait, or pick the previous version. Do not lower the
  age.

- **A pull request cannot merge: code-owner review missing.** There is one code
  owner; they review. An author cannot approve their own change, so a pull
  request the code owner authors merges through the repository-admin bypass. An
  unresolved review thread blocks the merge too.
- **`contracts` job fails on a hash.** A file differs from the lock: re-run the
  sync, or the file was edited by hand; restore it from its source.
- **`contracts` job fails on a generated file.** A vendored document and the
  committed generated files differ: run
  `pnpm exec tsx tools/generate-contracts.ts --write` and commit the result.
- **The sync refuses with "append-only".** A vector that is already locked
  changed or disappeared at its source. Ask the source's owners why; a released
  vector is never edited.
- **Provenance is missing on a version.** The package was published outside the
  release workflow. Deprecate it and republish from the workflow.
- **The publish job waits.** It needs an approval from a required reviewer of
  the `release` environment.
- **The `prod-check` job failed.** A production value is missing, or production
  would refuse it. Nothing was published, and `publish` never asked for its
  approval. Which job failed says where:
  - `config-check`: a value in `pages-prod-config`. The errors name the input
    and the field with the validator's code or the tool's (`not-production` at
    `environment`: the pins are not production's; `not-https-origin`: an origin
    the deploy's headers step refuses, such as a host with an uppercase letter
    or an `_`), or the headers step's error ("The wrapper site's _headers line
    for Content-Security-Policy is over the Pages limit": too many or too long
    origins for one policy; shorten the lists).
  - `deploy-check`: a setting of `pages-prod` is missing, a project name is not
    a Pages project name, or both name the same project; the error names the
    setting, never its value.

  Fix the secret (`gh secret set <name> --env <environment>`; the value never
  goes into an issue or a log), then "Re-run failed jobs" on the bump merge's
  run within 30 days. A run that names a missing environment creates it,
  unprotected and empty, and fails the same way: protect it and restrict it to
  `main` (Bootstrap step 8) before setting its secrets.

- **The publish path is skipped.** `publish` and the jobs after it run only on a
  release candidate (the bump merge, no changeset pending, a version above 0.0.0
  without its tag) and with the variable `RELEASE_PUBLISH_ENABLED` set to `true`
  (Bootstrap step 8), and only once `prod-check` has passed. `changesets-mode`'s
  notice says which: "nothing to release" or "publishing was off". For the
  latter, re-run the bump merge's run by hand once the variable is `true`,
  within 30 days (Release).
- **The `publish` job says "Already released".** Every publishable version was
  tagged by the time the job ran (a re-run after a release, or a duplicate):
  nothing ran, nothing to do.
- **The `publish` job's releases step says "The tag ... does not exist" or "is
  on ..., not on this run's commit".** No GitHub release was created. A missing
  tag means the action's tag push failed (it only warns): re-run the bump
  merge's run within 30 days, and `changeset git-tag` and the action push it on
  the merge commit. A tag on another commit was made by something else (the tag
  ruleset lets only the org owners move or delete one): treat it as an incident
  (Escalation) before an org owner deletes it and the run is re-run.
- **The `publish` job says "Not ready to publish".** A changeset is pending, a
  library is still `private` or at `0.0.0` (Bootstrap step 8), the Wrapper is at
  `0.0.0`, or the Wrapper build differs from the dry run's. Nothing was
  published. Fix the cause on `main`, then re-run the bump merge's run within 30
  days (a fix on `main` changes nothing for that run's commit: a cause in the
  commit itself needs a new changeset and a new bump).
- **The `publish` job says npm "cannot publish with trusted publishing".** The
  Node in `.node-version` brings an npm older than 11.5.1. Nothing was
  published. Move `.node-version` to a Node whose npm is 11.5.1 or later in a
  reviewed pull request, then release a new version with a changeset.
- **The `publish` job failed after some packages were published, or before the
  tags.** Re-run the bump merge's run by hand within 30 days. It is still a
  release candidate (a version is untagged), the reviewers approve again, the
  publish command skips every version the registry holds with the same bytes,
  publishes the rest, and `changeset git-tag` tags them all. After 30 days, a
  library version already on npm stays published but never gets its tag or
  GitHub release; the next bump moves past it.
- **The `publish` job says "The registry disagrees".** A version being released
  is already on npm with other bytes. Never overwrite it: bump the version with
  a changeset and release again; if the published bytes are not ours, treat it
  as a security incident (Escalation). The pack leaves `devDependencies` out of
  the packed manifest, so a bump of `contracts` alone no longer changes
  `signing`'s bytes.
- **The `attest` or `wrapper-assets` job failed.** The packages are on npm and
  tagged, and the Wrapper's release has no files, so production is unchanged (a
  deploy refuses a release without an attested tar). Re-run the failed jobs of
  the same run; never attest from elsewhere. Once they cannot be re-run any more
  (14 days for the artifact, 30 for the run), an org owner builds and attaches
  nothing by hand: release a new version with a changeset.
- **The wrapper-assets job failed** with "Expected one release" or "already has
  the Wrapper's files". It lists every release of the repository, drafts
  included (`gh api --paginate`), and requires exactly one with the tag and
  neither file attached; an API error fails the step instead. A missing release
  cannot follow a successful `publish` job (its releases step creates every
  release after checking the tags); if one is missing anyway, use "Re-run failed
  jobs" on the bump merge's run within 30 days (its releases step creates it). A
  full re-run ("Re-run all jobs") runs `changesets-mode` again, which finds
  every version tagged and ends with "nothing to release", so `publish` never
  runs; "Re-run failed jobs" keeps its earlier `release-candidate=true`. An org
  owner deletes a partial upload from the release (`gh release delete-asset`);
  then re-run the failed jobs. If only the last step ("Add the verify command to
  the release notes") failed, the files are attached, so a re-run stops at
  "already has the Wrapper's files": an org owner appends the command of
  [Verify before and after](#verify-before-and-after), with the release's
  commit, to the notes by hand (`gh release edit <tag> --notes-file <file>`,
  keeping the changelog text).
- **The production deploy failed after the release** (a `production` job of the
  release run failed). The packages, tags, and the Wrapper's release with its
  tar are done; nothing was deployed, or the deploy failed part-way. Do not
  re-run the release run: when `deploy-prod` failed, "Re-run failed jobs" fails
  at the download once the one-day artifacts of `prod-worker` and `config-prod`
  are gone, and "Re-run all jobs" finds every version tagged ("nothing to
  release"), skips `publish` and every job after it, and ends green with nothing
  deployed. Fix the cause, then dispatch "Pages production" from `main` with the
  release's tag ([Deploy to Cloudflare Pages](#deploy-to-cloudflare-pages),
  Production). A `config-prod` or "Require the Pages settings" failure after
  `prod-check` passed means a value changed in between: fix it as for
  `prod-check`, then dispatch the same way. A `prod-verify` failure (the
  `.sha256` or the attestation) is an incident (Escalation): never deploy around
  it.
- **A dispatch or re-run ended green but nothing deployed.** Open the run: if
  `deploy-prod` (or, on a release run, `publish` and `production`) shows as
  skipped, nothing reached Pages. A "Pages production" dispatch from a branch
  other than `main` skips `release-check` and every job after it: dispatch again
  from `main`. A full re-run of a release run runs `changesets-mode` again,
  which finds every version tagged and ends with "nothing to release", so
  `publish` and every job after it (`production` included) are skipped: dispatch
  "Pages production" from `main` with that release's tag instead.
- **A redeploy by tag says "A release run is ...".** The release always wins:
  wait for that run to finish, then dispatch again. To restore production at
  once, use a Pages rollback, which is never blocked.
- **A dispatch of "Pages production" says "A dispatch deploys a stable release
  only", "is not a published release", or "is older than the latest published
  release".** The guards of `release-check` (Deploy to Cloudflare Pages,
  Production): deploy a stable, published tag at or above the latest published
  release; to go back to an earlier release, use a Pages rollback. A GitHub API
  error in that step fails it too: dispatch again.
- **"The release's version is not the tag's".** `deploy-prod` unpacked a tar
  whose file name, or whose Wrapper `package.json` at the tag's commit, names
  another version than the tag: do not deploy around it (Escalation).
- **"The configuration environment has no PAGES_CONFIG_KEY", "...is not 64
  lowercase hexadecimal characters", "PAGES_CONFIG_KEY is not the
  pages-prod-config environment's", or "does not decrypt with
  PAGES_CONFIG_KEY".** The key is missing, is not the output of
  `openssl rand -hex 32`, or not the same value in the two environments (or, on
  staging, changed between two jobs of a run): set it again in each (Deploy to
  Cloudflare Pages, Rotate the configuration key), never pasting a value
  anywhere.
- **"the Wrapper output has no index.html, so it is not a release build"** (or
  `verify/index.html`; `check:size-budget`, the dry run, or the `build` job).
  `apps/wrapper/dist/` exists but is empty or lacks a page (the Wrapper's, or
  the verify page the Wrapper's build copies from `apps/verify/dist/`): a build
  failed halfway or something else wrote there. Run `pnpm build` again (after
  `pnpm clean:cache` if wireit restored a stale output) and check the Wrapper's
  build output; never release such an output.
- **"over its size budget"** (`check:size-budget`, the dry run, or the `build`
  job). The Wrapper's release output, or the verify page under `verify/`, grew
  past a limit. Find what grew (compare `apps/wrapper/dist/` with `main`'s
  build); shrink it, or raise the limit in a reviewed change to
  `tools/size-budget.ts` and the budget list in
  [the testing spec](../specs/client-kit/testing-and-ci.md) together (a test
  keeps them equal), saying why in the pull request. Never raise it to make a
  release pass unexamined.
- **The `version` job says "changed more than it should".** `changeset version`
  changed something other than a modified `package.json`, an added or modified
  `CHANGELOG.md`, or a deleted changeset; each `Unexpected change:` line names
  the status and the path. Nothing was pushed. Find out what wrote it before the
  next push to `main`.
- **The `version` job cannot open the pull request.** The setting "Allow GitHub
  Actions to create and approve pull requests" is off (Bootstrap step 4).
- **The bump pull request has no checks.** Expected: it is made with the job
  token, which starts no workflow (ADR-009). CI runs on `main` after the merge,
  and `publish` runs `pnpm check` before it publishes.
- **The dry run reports "not reproducible".** Two builds of the same files gave
  different bytes. Keep the scratch copies (`--keep`), compare the two
  `apps/wrapper/dist/` trees (or the two tarballs) with `diff -r`, and find what
  the build read from its environment (a path, the time, the time zone, the
  locale). Do not release until it is fixed.
- **The dry run fails to install offline** (`ERR_PNPM_NO_OFFLINE_TARBALL`). The
  store its installs read (`pnpm store path` in the repository, passed as
  `--store-dir`) lacks a package the lockfile names: run
  `pnpm install --frozen-lockfile` in the repository first, which fills that
  store. If `pnpm store path` differs between the repository's install and the
  dry run's, something in the environment moved the store (`PNPM_HOME`, a
  `store-dir` setting); the dry run keeps `PNPM_HOME` and names the store
  explicitly for that reason.
- **The drift check reports a difference.** Read the run's summary; the findings
  are in
  [The contracts drift job](../specs/client-kit/the-contracts-drift-job.md#what-it-compares).
  When the summary says its list is incomplete, the run log lists every finding.
  The job cannot tell an additive change from a breaking one by a hash; the
  finding says what it can.
  - `drift-document` (a warning): a document changed within its version. Run the
    contract sync, unless the kit synced first and the environment has not
    deployed that change yet (the lock's `sourceCommit` is newer than what the
    environment runs; ask the backend). Read the diff of the synced document: it
    should be additive.
  - `not-vendored` (a warning): a new vector or kernel set, or a contract the
    kit does not use (the PlayerStart vectors, for now). Sync what the kit
    needs.
  - `drift-vector` (the run fails): a vector is append-only, so ask the backend
    maintainers which side is wrong before syncing; after the first release the
    kit never edits a vector it released.
  - `missing` (the run fails): the kit synced a file the environment has not
    deployed yet (it clears on the deployment), or the backend removed a file or
    retired its version, which needs a word with the backend maintainers before
    any sync.
  - `new-version` (the run fails): a breaking change at a new location. Moving
    to it is a decision of its own, taken first
    ([the spec](../specs/client-kit/the-contracts-drift-job.md#errors-and-edge-cases));
    then sync only the documents the kit needs. The old version keeps serving
    through its deprecation window.
- **The drift job could not check an environment.** The summary names the
  environment and the status code or kind of error, never the origin. A timeout,
  a 5xx, or a network error that persists across runs: tell the backend
  maintainers. A 404 or a manifest it cannot read: the location or the
  manifest's format changed, or the edge does not forward `/swagger` for that
  environment yet (check the backend's handover, and update the job's reader for
  a new `manifestVersion`). An origin it refuses: fix the repository secret.

## Escalation

A compromised publishing credential, a published version that contains a secret
or malicious code, a bundle that does not match its manifest, or a leaked file
in this public repository is a **security incident**: tell the two org owners
and the Pages administrator at once; deprecate the affected versions; revoke and
rotate the credential (for the Pages token: revoke it in Cloudflare and replace
the `pages-stage` environment secret); roll the Pages projects back to a
known-good deployment; and consider anything that was committed as published (it
cannot be taken back once cloned). An outside finding is reported through
`SECURITY.md`.

## References

- [specs/client-kit.md](../specs/client-kit.md),
  [specs/wrapper.md](../specs/wrapper.md),
  [ADR-001](../decisions/ADR-001-toolchain-and-signing.md),
  [ADR-008](../decisions/ADR-008-pages-deploy-with-wrangler.md),
  [ADR-015](../decisions/ADR-015-the-player-seeded-start-in-the-kit.md) (the
  player-seeded start; the kit reads no chain).
