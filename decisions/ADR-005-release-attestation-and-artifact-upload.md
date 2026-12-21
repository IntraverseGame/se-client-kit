# ADR-005 — Two GitHub Actions for the release: the Wrapper's build-provenance attestation and the release artifact

- Status: accepted
- Date: 2026-10-28

## Context

The Wrapper bundle is released with an integrity manifest and a build-provenance
attestation, and the release is verified with `gh attestation verify` (the
[supply-chain spec](../specs/client-kit/supply-chain.md), the
[release runbook](../runbook/client-kit-release.md#verify-before-and-after)).
ADR-001 asks for SHA pinning but keeps no list of allowed Actions; its
allow-list covers npm packages only. An Action runs in a release job that holds
the job's OIDC token, so adding one is a supply-chain decision.

The release builds the Wrapper twice into one deterministic tar,
`se-client-wrapper-<version>.tar`, identified by its SHA-256 (`sha256:<hex>`),
written next to it as a `.sha256` file.

Relates to: [ADR-001](./ADR-001-toolchain-and-signing.md) (decision 3, GitHub
Actions for the release; decision 7, Actions pinned by full commit SHA; decision
9, the Wrapper bundle released with an attestation);
[ADR-009](./ADR-009-production-pages-deploy-trigger-and-source.md) (the job
structure of the release workflow)

## Decision

### 1. The two Actions, pinned by full commit SHA

- `actions/attest-build-provenance`: a composite Action whose one step calls
  `actions/attest`, also pinned by full SHA inside it, so pinning the outer SHA
  fixes both. With no predicate input it generates the SLSA v1 build provenance.
  `push-to-registry` stays `false`; the kit pushes to no registry.
- `actions/upload-artifact`: a `node24` Action with a bundled `dist/`.

Both are written as `uses: <action>@<full SHA> # <version>`; the SHA is the pin,
the comment is for people and Dependabot. The versions and SHAs are in the
Actions allow-list of the supply-chain spec, which a `tools/` check
(`tools/actions-allow-list.test.ts`, run by `pnpm check` and CI) enforces: every
external `uses:` in `.github/**/*.yml` is on the list and pinned by a
40-character SHA. Local Actions (`./.github/actions/...`) and the repository's
own reusable workflows are exempt. A new version is taken only when it is at
least seven days old (Dependabot's `github-actions` cooldown), and the reviewer
reads the inner `actions/attest` pin of an `attest-build-provenance` bump too.

### 2. Where each one runs, and its permissions

The workflow keeps `permissions: {}` at the top; each job asks for its own.

- **`wrapper-build`: `actions/upload-artifact`.** `contents: read` only; the
  upload uses the runner's own Actions-runtime token. No `id-token`, no
  `attestations`.
- **`attest`: `actions/attest-build-provenance`.** `contents: read`,
  `id-token: write`, and `attestations: write`, and nothing else; **its own
  environment, `attest`**, which holds no secret and accepts deployments from
  `main` only. The job does not check out the repository; it attests the digest
  the run already proved (decision 3). `artifact-metadata: write` is not granted
  (it is needed only for `push-to-registry`). It runs only for a published
  Wrapper (the `publish` job's `wrapper-tag` output); a dry run never attests,
  because an attestation of this public repository goes to the public Sigstore
  transparency log permanently. The npm publish job never holds
  `attestations: write`.

An OIDC token's subject names the job's environment
(`repo:IntraverseGame/se-client-kit:environment:attest`), so it can never match
a binding that requires `release`.

**Precondition: every OIDC consumer of this repository requires
`environment: release`.** The `attest` job's token comes from the same
repository and workflow file as the publish job's, and npm trusted publishing
checks the environment only when it is configured. So every npm trusted
publisher of the kit's packages is configured with the environment `release`,
and any other consumer that trusts this repository's OIDC tokens also requires
`environment: release` in the token's subject, or a stricter claim.
`RELEASE_PUBLISH_ENABLED` is set to `true` only after an org owner has confirmed
both, and the check is repeated whenever a consumer is added.

### 3. What the attestation binds

`subject-name` is the Wrapper tar's file name and `subject-digest` its
`sha256:<hex>`, both outputs of `wrapper-build` (the `attest` job has no
checkout and cannot derive them). The digest is attested only after the tar was
built twice with one digest and the packages were published. The result is an
in-toto statement with an SLSA v1 provenance predicate, signed by a Sigstore
certificate. It binds:

- **the artifact**: the tar's file name and SHA-256; the attestation holds for
  any copy of those bytes;
- **the workflow**: the certificate identity is the release workflow file at the
  ref it ran from (`.github/workflows/release.yml` on `refs/heads/main`), the
  trigger event, the run, and that the runner was GitHub-hosted;
- **the commit**: the source repository and the commit SHA the run built.

The integrity manifest and `headers.json` are inside the tar, so its digest
covers them. The workflow file keeps its name, `release.yml`; a rename changes
`--signer-workflow` and the trusted publishers.

### 4. How the consumer verifies it

The consumer downloads the tar, recomputes its SHA-256, checks it equals the
digest named for that release, and runs:

```sh
gh attestation verify se-client-wrapper-<version>.tar \
  --repo IntraverseGame/se-client-kit \
  --signer-workflow IntraverseGame/se-client-kit/.github/workflows/release.yml \
  --source-ref refs/heads/main \
  --deny-self-hosted-runners
```

plus `--source-digest <commit>` when the release's commit is known from its tag.
The default `--predicate-type` (`https://slsa.dev/provenance/v1`) and the
default OIDC issuer (GitHub Actions) are kept. Verification fails on a different
repository, workflow, or branch, a self-hosted runner, or bytes with no
attestation. For an offline check, download once, online, the attestation bundle
(`gh attestation download`) and the Sigstore trusted root
(`gh attestation trusted-root`, saved as `trusted_root.jsonl`), and pass them
with `--bundle` and `--custom-trusted-root`. After the attestation passes, the
integrity manifest is checked file by file
([specs/client-kit.md](../specs/client-kit.md#how-the-wrapper-reaches-the-superengine-origin)).
Verifying needs no credential the kit holds.

### 5. What the upload keeps

`wrapper-build` uploads two files, each with `archive: false` (the downloaded
file is the attested bytes, not a zip around them), `if-no-files-found: error`,
and the default `include-hidden-files: false`: the tar and
`<wrapper-file-name>.sha256`. Each upload names one file exactly, never a
directory or a glob, so nothing else from the scratch output is uploaded.
`retention-days: 14`. The workflow artifact is a convenience for review and for
passing the files between jobs, not the released artifact: the released tar and
its `.sha256` are assets of the Wrapper's GitHub release, attached by
`wrapper-assets`, and a deploy of a released version takes it by its digest and
the attestation. Workflow artifacts of a public repository can be downloaded by
any signed-in GitHub user; the tar holds only the public Wrapper bundle. The
attestation itself has no retention setting; it stays on the repository and in
the public transparency log.

## Supply-chain risk

- Both Actions belong to GitHub's first-party `actions` organization, the
  publisher of the `actions/checkout`, `actions/setup-node`, and
  `actions/dependency-review-action` the kit already runs. Neither installs
  anything when it runs: each ships a committed, bundled `dist/`, and the SHA
  pin fixes those bytes. Their own npm dependencies never reach a kit bundle or
  tarball and are outside the kit's allow-list and `pnpm audit`; what the kit
  relies on is the SHA pin, the publisher, and Dependabot's reviewed bumps.
- A compromised `upload-artifact` runs with `contents: read` and no OIDC token;
  at worst it uploads something other than the tar, which the digest check and
  the attestation reject.
- A compromised `attest-build-provenance` holds an OIDC token,
  `attestations: write`, and `contents: read`, with no stored credential and no
  checkout. It could attest a digest the run never built and mint OIDC tokens
  for any audience that carry this repository, the release workflow, and the
  `attest` environment. It cannot publish to npm or reach another consumer as
  long as the precondition of decision 2 holds. A forged attestation carries the
  release workflow's identity, so verifying by identity alone cannot catch it;
  what catches it is the consumer's check that the tar's digest is the one named
  for the release.
- The attestation is only as strong as the `main` ruleset (a pull request with a
  code owner's approval, no force push or deletion): a credential that can push
  to `main` can change the workflow and get a genuine attestation for any bytes.
  Organization and repository admins may bypass the ruleset.

## Consequences

- Two more Actions in the release path, both first-party and SHA-pinned, one of
  them holding an OIDC token in a job and environment of its own.
- Each published Wrapper is publicly and permanently attested; the attestation
  holds the repository, workflow, ref, commit, and run, all already public, and
  no secret or internal name.
- A failed attestation after a successful publish leaves the npm packages
  published and the Wrapper not deployable (the deploy refuses an unattested
  digest). It is fixed by re-running the `attest` job of the same run, never by
  attesting from elsewhere.
- A move to another mechanism (for example `actions/attest` directly) replaces
  this ADR.

## References

- [ADR-001](./ADR-001-toolchain-and-signing.md) (decisions 3, 7, and 9).
- [specs/client-kit/supply-chain.md](../specs/client-kit/supply-chain.md),
  [specs/client-kit.md](../specs/client-kit.md#how-the-wrapper-reaches-the-superengine-origin),
  [runbook/client-kit-release.md](../runbook/client-kit-release.md).
