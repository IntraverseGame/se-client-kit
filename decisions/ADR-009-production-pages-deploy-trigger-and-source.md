# ADR-009 — Releases through `changesets/action` in a version job and a publish job on every push to `main`, and production deploys the attested release tar

- Status: accepted
- Date: 2026-10-28

## Context

Staging deploys on every push to `main` (ADR-008). Production deploys **when the
changesets version pull request is merged**, after the versions are bumped and
the changelogs written, and deploys the released, attested Wrapper tar.

Two facts of GitHub Actions shape the design: an event caused by the job token
(`GITHUB_TOKEN`) starts no workflow run (except `workflow_dispatch` and
`repository_dispatch`), so a pull request, a tag, or a release made with it
triggers nothing; and a job's outputs are how a later job of the same run learns
what an earlier one did. So the whole release, from the bump merge to the
production deploy, is one run.

Publishing is gated by the repository variable `RELEASE_PUBLISH_ENABLED`.

Relates to: [ADR-005](./ADR-005-release-attestation-and-artifact-upload.md) (the
attestation and the artifact upload),
[ADR-008](./ADR-008-pages-deploy-with-wrangler.md) (the Pages push deploy and
its risks), [ADR-001](./ADR-001-toolchain-and-signing.md) (decision 7, the
supply-chain minimum)

## Decision

### 1. The release flow: the changesets "version pull request" flow with `changesets/action`

The release workflow (`.github/workflows/release.yml`) runs **on every push to
`main`**, with **no concurrency group** (GitHub keeps only one pending run per
group, so a group would let a later push cancel the bump merge's waiting run).
Each push's run is independent and checks out its own commit, so the release
always publishes exactly the bump merge commit (M below). It has three jobs that
decide and do the release, `changesets-mode` and two that each run
`changesets/action` in one mode.

- **`changesets-mode`** (`contents: read` and `pull-requests: read`, no
  environment, no secret, no repository tooling: the runner's shell, `git`,
  `gh`, and `jq` only): checks out the pushed commit and
  - lists the pending changesets (`.changeset/*.md` other than
    `.changeset/README.md`) and outputs `pending`;
  - checks, read-only, whether the pushed commit is **the merge of the bump pull
    request**: the pull request associated with the commit
    (`GET /repos/{owner}/{repo}/commits/{sha}/pulls`) has head ref
    `changeset-release/main`, a head repository equal to this repository (so a
    fork's branch of the same name cannot match), base `main`, a `merged_at`,
    and a `merge_commit_sha` equal to the pushed commit. A second parent cannot
    serve: the repository squash-merges;
  - when it is, and no changeset is pending, reads `name` and `version` from
    each publishable package's `package.json` (the five libraries and the
    Wrapper) and looks up each tag `<name>@<version>` with
    `git ls-remote --tags` on the repository's public URL (no registry, no
    token). A version `0.0.0` never counts. It outputs `release-candidate`:
    `true` only when the commit is the bump merge, no changeset is pending,
    **and** at least one of those versions has no tag yet. Any API or `git`
    error fails the job, so an error is never read as "nothing to release".

  When neither `pending` nor `release-candidate` is `true` (the usual push), the
  run ends with a "nothing to release" notice. A release candidate while
  `RELEASE_PUBLISH_ENABLED` is not `true` ends the run with a "publishing was
  off" notice; later pushes are not the bump merge, so the recovery is a
  **manual re-run of M's run** once publishing is enabled (a re-run keeps M's
  commit but reads the repository variables as they are at the re-run). GitHub
  re-runs a run only within 30 days, so the rule is: **do not merge a bump pull
  request while publishing is off, and re-run a failed release run within 30
  days.** After that, a library version already on npm stays published but never
  gets its tag or GitHub release, and a version not yet published is skipped;
  the next bump moves past both.

- **`version`** (only when `pending` is `true`; **no environment**;
  `contents: write` and `pull-requests: write`; **no `id-token`**): runs the
  action in version mode. Its `version-script`, `tools/release-version.sh`, runs
  `changeset version` and then the version-file guard
  (`tools/release-version-guard.sh`: only `package.json`, `CHANGELOG.md`, and
  consumed changesets may change; a sanity check, not an isolation boundary);
  the action commits the result on `changeset-release/main` and opens or updates
  the bump pull request, titled `chore: bump versions`.
- **`publish`** (only when `release-candidate` is `true` and
  `RELEASE_PUBLISH_ENABLED` is `true`; environment **`release`**, whose required
  reviewers approve it; `contents: write` and `id-token: write`, and **no
  `pull-requests`** permission): checks out the run's commit with its tags and
  first checks again, with `git ls-remote --tags`, that the candidate versions
  are still untagged (the job may have waited for the reviewers; a duplicate
  finds them tagged and ends with an "already released" notice, publishing
  nothing, though its releases step still runs). Otherwise it runs `pnpm check`
  and the release dry run, then the action in publish mode with
  `create-github-releases: false`, which publishes the packages with a version
  not yet on the registry and pushes **a git tag for each published package**
  (`@intraverse/<package>@<version>`; the Wrapper's is
  `@intraverse/se-client-wrapper@<version>`).

  The action's `publish-script` is `tools/release-publish.ts --publish`. After
  its readiness, registry, and tarball checks it publishes each checked tarball
  not yet on the registry with the **npm CLI of the pinned Node itself**
  (`npm publish --provenance --access public --ignore-scripts`; the job requires
  npm 11.5.1 or later), then runs `changeset git-tag`, which tags every package
  whose version has no tag yet and reports the tags to the action. It does not
  use `changeset publish`, which publishes with `pnpm publish` in a pnpm
  workspace and does not create a missing tag for a version it skips as already
  on npm; with `changeset git-tag`, a re-run finishes a release that published
  but did not tag. Its refusals: a pending changeset, a private or `0.0.0`
  library, a `0.0.0` Wrapper, a Wrapper build other than the dry run's, a size
  budget exceeded, a registry version with other bytes.

  **The workflow creates the GitHub releases itself, after checking the tags.**
  In `changesets/action` v2.1.2 a failed tag push only logs a warning, and the
  action then still calls `createRelease` with the tag name alone; for a tag
  that does not exist, GitHub creates it at the default branch's head, not at M.
  So the `publish` job's last step:
  - requires every tag the action reported (`published-packages`) to exist and
    point at the run's commit (peeled when annotated); a missing or misplaced
    tag fails the job before any release is created;
  - creates the release of each publishable version whose tag is on M and that
    has no release yet, with `gh release create <tag> --verify-tag --target <M>`
    (so `gh` can never create a tag), titled with the tag, its notes the
    package's `CHANGELOG.md` section for the version, a prerelease for a
    prerelease version;
  - skips the releases that exist, and also runs when the re-check found every
    version tagged, so **"re-run failed jobs"** on M's run within 30 days
    finishes a partial release. A full re-run runs `changesets-mode` again,
    which finds every version tagged and ends with "nothing to release"; "re-run
    failed jobs" keeps its earlier `release-candidate=true`;
  - outputs the Wrapper's tag while the Wrapper's release has no tar attached,
    which starts the Wrapper's jobs (decision 2).

  `publish` runs only on a release candidate, so **the `release` reviewers are
  asked only for a real release**.

A tag reliably marks "released" because of the tag ruleset on `@intraverse/*@*`:
release tags cannot be updated or deleted by anyone but the org owners, only
created.

**Published but not tagged.** If the publish command or the action fails after
`npm publish` and before the tags exist, the versions are on npm with no tag.
The recovery is a manual re-run of M's run within 30 days: `publish` asks the
reviewers again, the publish command skips the versions the registry already
holds with the same bytes, `changeset git-tag` tags them, and the releases step
creates their releases.

**The Wrapper is private** (`"private": true`, with `privatePackages.tag: true`
in the changesets configuration): it is never sent to npm, but
`changeset git-tag` tags it and the releases step creates its release. For the
Wrapper, released means tagged, so `publish` checks out with the tags fetched.

**Packages that are never released** are in the changesets `ignore` list: the
e2e suite, the reference game, the verify page, and the Pages proxy; otherwise
`changeset git-tag` would create a permanent `0.0.0` tag and release for them.

The order is: **bump pull request merged, release and tags, the Wrapper's
attestation and release assets, the production deploy**, in the same run.

The bump pull request gets **no CI** (it is created with the job token, so no
workflow runs on it); it carries only versions, changelogs, and consumed
changesets, CI runs on `main` after the merge, and the release run runs
`pnpm check` again before it publishes. There is no GitHub App and no personal
token.

The workflow keeps `permissions: {}` at the top and per-job permissions.
`version` writes the branch and the pull request and can mint no OIDC token;
`publish` writes tags and releases and mints the OIDC token for npm trusted
publishing and provenance, in the `release` environment, so trusted publishing
keeps requiring `environment: release` (ADR-005, decision 2). No job holds both
the pull-request write and the OIDC token.

`changesets/action` (v2.1.2, pinned by full SHA) is on the Actions allow-list of
the [supply-chain spec](../specs/client-kit/supply-chain.md). The production
deploy is a reusable workflow of this repository, so the allow-list's exemption
for local Actions covers the repository's own reusable workflows
(`./.github/workflows/<name>.yml`), called from `release.yml` only.

### 2. The Wrapper's attestation and release assets, in jobs of their own

Keyed on the `publish` job's `wrapper-tag` output:

- **`wrapper-build`** (`contents: read`, no environment, no secret): at the
  run's commit, the release dry run builds the Wrapper artifact twice and
  requires one digest; it uploads the tar and its `.sha256` (ADR-005,
  decision 5) and outputs the file name and the digest;
- **`attest`** (environment `attest`; `contents: read`, `id-token: write`,
  `attestations: write`; no checkout): attests that name and digest (ADR-005,
  decisions 2 and 3);
- **`wrapper-assets`** (`contents: write`, no repository code): downloads the
  tar and its `.sha256`, checks both against the attested digest, and attaches
  them to the Wrapper's GitHub release. It refuses unless exactly one release
  has the Wrapper's tag (drafts included), and refuses a release that already
  has those assets. After the upload it appends the `gh attestation verify`
  command to the release's notes.

The attestation is verified as ADR-005 decision 4 says; the certificate records
a `push` event. The workflow file keeps its name, `release.yml`.

### 3. The production deploy: the attested release tar

After `wrapper-assets`, in the same run, the `production` job calls the reusable
workflow `.github/workflows/pages-prod.yml` with the Wrapper's new tag; a person
can also dispatch it from `main` with a tag to redeploy (below). Only
`deploy-prod` is in the concurrency group `pages-prod`
(`cancel-in-progress: false`), so production deploys never overlap and a staging
push never touches them; the other jobs are in no group, since jobs of one run
in one group would cancel each other's pending jobs.

- **`release-check`** (`actions: read` and `contents: read`; no checkout, no
  secret): checks the tag's shape, refuses a dispatch while a release run is not
  completed, and resolves the tag's commit with `git ls-remote`; when the
  release calls it, the tag must be on the run's own commit. It also runs only
  from `main`: from another branch it and every job after it are skipped and the
  run ends green with nothing deployed.
- **`prod-verify`** (`contents: read` and `attestations: read`; no environment,
  no secret, no checkout, no repository code): downloads the tar and its
  `.sha256` from the Wrapper's GitHub release by tag (`gh release download`),
  checks that the `.sha256` names the tar and matches it, runs
  `gh attestation verify` with ADR-005's flags plus `--source-digest` the tag's
  commit, and outputs the digest.
- **`prod-worker`** (`contents: read`, no secret; after `prod-verify`, so the
  attestation proves the tag's commit before any of its code runs): builds the
  proxy worker with `tsc` at the tag's commit and outputs its digest, as staging
  does (ADR-008, decision 4); the worker is not attested.
- **`config-prod`** (`contents: read`; environment `pages-prod-config`, whose
  secrets hold the configuration values; after `prod-verify`): builds and
  validates the sites' configuration documents at the tag's commit in that
  environment, **which holds no deploy credential**, encrypts them, uploads only
  the encrypted files, and outputs their digests.
- **`deploy-prod`** (`contents: read`, for the lockfile; environment
  `pages-prod`, which holds the token, the account id, and the production Pages
  project names): runs no repository code, refuses any download whose SHA-256 is
  not the digest its producing job output (the Wrapper tar must be
  `prod-verify`'s), decrypts the documents, lays out the Wrapper's and the
  verifier's sites as on staging, and runs `wrangler pages deploy` per
  production project. Production serves no reference game; it frames the real
  game origins. A release's own deploy has **no required reviewer** (the
  `release` approval of `publish` is the human gate; the deploy refuses any tar
  whose attestation does not verify); a redeploy by dispatch has one (below).

**The configuration documents travel encrypted.** `config-prod` encrypts each
document with `PAGES_CONFIG_KEY`, a secret of **both** `pages-prod-config` and
`pages-prod` with one value (exactly 64 lowercase hexadecimal characters,
`openssl rand -hex 32`, generated for this purpose alone, which every job that
reads it enforces). It outputs `key-check`, the SHA-256 of a fixed label and the
key (a 256-bit random key, so the fingerprint in a public log gives nothing to
brute-force; it is not the key). `config-check` outputs the same fingerprint,
and `deploy-check` and `deploy-prod`'s settings step compare it with their own
environment's key, so a missing or different copy stops the release before
anything is published; neither value is printed. `deploy-prod` checks each
download against its digest and decrypts it with the runner's `openssl`.

**Production's settings are checked before anything is published.** The
configuration tool refuses what the deploy would refuse: in both modes every
origin the headers step reads from the Wrapper's document must match that step's
`origin` pattern, and production mode (`pages-config-cli.ts --production`)
requires `environment` to be `production`
([specs/client-kit.md](../specs/client-kit.md#the-pages-sites-configuration)).
`release.yml` has a job **`prod-check`**, on `publish`'s own condition (a
release candidate with `RELEASE_PUBLISH_ENABLED` `true`), with `contents: read`.
It calls the reusable workflow `.github/workflows/pages-prod-check.yml`, and
**`publish` needs `prod-check`**: a missing or refused value fails the run
before the `release` approval is asked and nothing is published. The recovery is
to fix the value and "Re-run failed jobs" on the bump merge's run within 30
days. The workflow has two jobs:

- `config-check` (environment `pages-prod-config`; `contents: read`; one output,
  the SHA-256 digest of the signing page's configuration document, empty when
  `PAGES_SIGNER_ORIGIN` is not set, plus the key fingerprint), at the run's own
  commit: `config-prod`'s shell build and validation steps in production mode
  from the same secrets, then the Wrapper's build at that commit for its
  `headers.json`, and the deploy's own headers step (the script `pages.yml` and
  `pages-prod.yml` share) on the sites, so it also refuses a `_headers` line
  over Cloudflare's 2,000 characters; the error names the site and the header,
  never a value.
- `deploy-check` (`needs: config-check`; environment `pages-prod`;
  `permissions: {}`; no checkout, no repository code, no network call):
  `deploy-prod`'s own "Require the Pages settings" step. It requires
  `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `PAGES_WRAPPER_PROJECT`, and
  `PAGES_VERIFIER_PROJECT` to be set, each project name to be a Pages label
  (lowercase letters, digits, and inner dashes, at most 63 characters), the
  names to differ, `PAGES_SIGNER_PROJECT` (also different) only when
  `config-check`'s digest says production has a signing page, and the key
  fingerprint to match; it prints no value. The token is only required to be
  set, never used or verified against Cloudflare: a token that fails at deploy
  time leaves the packages published and production unchanged, and is recovered
  by rotating the token and dispatching "Pages production" from `main` with the
  release's tag.

The check is a reusable workflow so that `release.yml` still reads no secret.
`config-check` runs at the release run's own commit before any attestation
exists, with the `pages-prod-config` secrets; that is acceptable because the
environment holds no deploy credential (ADR-008, Risks accepted) and its values
are public once deployed. `config-prod` still builds the deployed documents at
the tag's commit after `prod-verify`. Neither environment has a required
reviewer (a branch policy only), so the check asks for no approval before
`publish`'s. Both production environments must exist, protected, before
publishing is turned on.

**A redeploy by tag** is a `workflow_dispatch` of `pages-prod.yml` from `main`
with the input `tag` (the Wrapper's release tag), through the same verification;
it is also the recovery for any failed production deploy of a release run, the
window case included, never a re-run ("Re-run failed jobs" downloads artifacts
kept one day and fails once they are gone; "Re-run all jobs" ends with "nothing
to release"). **The release always wins**: `release-check` refuses while a
release run is requested, queued, pending, waiting, or in progress (an API error
fails the job), so a redeploy never replaces a release's pending deploy in
`pages-prod`; a release run that starts after the check could still have its
pending `deploy-prod` replaced (GitHub keeps one pending job per group), and is
then recovered by redeploying M's tag. Guards on a dispatch only:

- the tag is a stable `major.minor.patch` (no prerelease), is among the
  repository's published, non-draft, non-prerelease releases (an API error fails
  the job), and its version is not lower than the highest stable Wrapper version
  among them, compared part by part as numbers (equal is a redeploy, higher a
  roll forward). A roll back is a Pages rollback only;
- `deploy-prod` refuses a tar whose version is not the tag's: the version is
  taken from the tar's file name, which `prod-verify` derived from the tag, and
  from the Wrapper's `package.json` at the tag's commit (read with `jq`, so no
  repository code runs);
- the human gate of a dispatch is **a required reviewer on `pages-prod`**, a
  GitHub setting no workflow can set and a required setting in the runbook; a
  release's own deploy and `deploy-check` run in the same environment, so they
  wait for the same approval.

**Every environment the release and the Pages workflows name is restricted to
`main`**: `release`, `attest`, `pages-prod`, `pages-prod-config`, and
`pages-stage`. A workflow file on another branch could otherwise name an
environment and read its secrets. An org owner confirms it.

The caller's `production` job grants the most the called jobs may ask for
(`contents: read`, `attestations: read`, `actions: read`); each job of
`pages-prod.yml` asks for its own, smaller set.

**Production origins and project names are not confidential**; they are
deployment configuration set as environment secrets (ADR-008, decision 2).
**Before production's first deploy, for each production Pages project, record
whether its default `pages.dev` hostname is acceptable**, by the runbook's
checklist (read the project's `subdomain` and `domains` through the Cloudflare
API, request the default hostname, and, if only a custom domain should serve,
disable the default hostname or put Cloudflare Access in front). No real value
is written in the repository.

### 4. Tags and GitHub releases for every published package

Each published package gets a tag and a GitHub release. Only the Wrapper's
release carries assets (the tar and its `.sha256`). The tag ruleset covers
`@intraverse/*@*`: updating and deleting those tags is blocked for everyone but
the org owners, and creating them is allowed.

### 5. Settings the release depends on

An org owner sets and confirms: the repository setting "Allow GitHub Actions to
create and approve pull requests" on (until it is, `version` fails when it opens
the pull request; a `github-actions[bot]` approval is not a code owner's, so the
`main` ruleset still holds); the tag ruleset; the trusted publishers, which
trust the release workflow in `release`; the environments above; and the
`attest` environment's precondition (ADR-005, decision 2).

## Residual risks

- **Repository tooling with write and OIDC tokens.** A compromised development
  dependency, or a malicious change merged to `main`, running in `version` could
  push branches, open or edit pull requests, pre-create tags
  `@intraverse/<package>@<next version>` (a denial of that release: only the org
  owners can delete them), or create a fake Wrapper release with a tar of its
  own; running in `publish` it could create tags and releases and mint an OIDC
  token that names `release`, so it could publish to npm. Bounded by: two jobs
  (the code with the pull-request write never holds the OIDC token, and the code
  with the OIDC token cannot write pull requests); a fake release cannot pass
  verification (`prod-verify` and any pull deploy verify with
  `gh attestation verify`, and `version` has no `id-token`); the `release`
  environment on `publish` alone; least permissions per job; lifecycle scripts
  off (`pnpm install --frozen-lockfile --ignore-scripts`, publishing with
  `--ignore-scripts`, a tarball check that refuses a lifecycle script); separate
  jobs for the Wrapper build, attestation, assets, and deploy, so the deploy
  credential and the attestation token never share a job with the tooling of
  `version` or `publish`; and `pnpm check` and the dry run before publishing.
  The `main` ruleset (code-owner approval) is what keeps a malicious change off
  `main`; organization and repository admins may bypass it.
- **The bump pull request has no CI**; its content is limited by the
  version-file guard, and CI runs on `main` after the merge, before any publish.
- **A duplicate release run** cannot publish wrong bytes: only M is ever a
  release candidate, `publish` re-checks the tags, and a second publish would
  skip a version the registry already holds with the same bytes or fail on npm's
  "cannot publish over" refusal; its tag push would be a no-op, its duplicate
  release would fail in the API, and no second attest or deploy would run.
- **The 30-day re-run limit** (decision 1).
- **A failed `attest` or `wrapper-assets`** leaves the Wrapper's release without
  assets and production unchanged; re-run those jobs, never attest from
  elsewhere. A failed deploy is recovered by a redeploy by tag.
- **Rollback** is a Pages rollback of each production project; a pending release
  approval, or even a short "nothing to release" run, blocks redeploy by tag
  (its check refuses while a release run is not completed) but not the Pages
  rollback.
- **The proxy worker is not attested**; it is built from the tag's commit and
  digest-checked between jobs, as on staging.

## Consequences

- The person's actions are merging the bump pull request and approving the
  `release` environment for the release candidate that follows.
- `changesets/action` is a new Action on the allow-list; two of the three
  release jobs run repository tooling with write tokens, one of them with the
  OIDC token.
- A second production environment, `pages-prod-config`, holds the configuration
  values, beside `pages-prod` for the deploy credential and the project names.
- The workflows are covered by tests (`tools/release-mode.test.ts`,
  `tools/release-version-guard.test.ts`, `tools/release-assets-guard.test.ts`,
  `tools/pages-prod-workflow.test.ts`, `tools/actions-allow-list.test.ts`).

## References

- [ADR-001](./ADR-001-toolchain-and-signing.md),
  [ADR-005](./ADR-005-release-attestation-and-artifact-upload.md),
  [ADR-008](./ADR-008-pages-deploy-with-wrangler.md).
- [specs/client-kit.md](../specs/client-kit.md#how-the-wrapper-reaches-the-superengine-origin),
  [specs/client-kit/supply-chain.md](../specs/client-kit/supply-chain.md).
- [runbook/client-kit-release.md](../runbook/client-kit-release.md).
