# Decisions (ADRs)

Decisions and their rationale (each ADR's status shows whether it is accepted or
proposed), for choices that are hard to reverse: a new dependency, the package
structure, a protocol, supply-chain tooling, the agent workflow.

## Conventions

- File name `ADR-NNN-<slug>.md`, numbered in order, from
  [the ADR template](../.ai/templates/adr.md). Status is `proposed` until a
  maintainer accepts it, then `accepted`.
- An ADR is never rewritten. A later decision supersedes it with a new ADR and
  both link each other.
- A disagreement with an accepted ADR goes to an RFC, not a review exception.
- Public: no secrets, internal hostnames, or personal data.

## Index

| ADR                                                                | Status                                     | Decision                                                                                                                                                                                                          |
| ------------------------------------------------------------------ | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [ADR-001](./ADR-001-toolchain-and-signing.md)                      | accepted                                   | toolchain; hand-written EIP-712 over `@noble` (decision 9 superseded by ADR-008)                                                                                                                                  |
| [ADR-002](./ADR-002-spec-driven-development.md)                    | accepted                                   | Spec-Driven Development; agent-agnostic knowledge layer                                                                                                                                                           |
| [ADR-003](./ADR-003-agent-workflow-and-approvals.md)               | accepted                                   | agent workflow, approvals, adapters, and the pr-shepherd                                                                                                                                                          |
| [ADR-004](./ADR-004-openapi-typescript-6.md)                       | accepted                                   | `openapi-typescript` 6.7.6, without a TypeScript compiler-API dependency                                                                                                                                          |
| [ADR-005](./ADR-005-release-attestation-and-artifact-upload.md)    | accepted                                   | `actions/attest-build-provenance` and `actions/upload-artifact` in the release (job splits and manual dispatch superseded by ADR-009)                                                                             |
| [ADR-006](./ADR-006-the-operator-protocol-se-operator-1.md)        | to be superseded by ADR-016 (proposed)     | the operator protocol `se.operator/1`: separate, operator first, lobby and deposit as navigations (the handshake on every framed browser superseded in part by ADR-011)                                           |
| [ADR-007](./ADR-007-no-public-suffix-list.md)                      | accepted                                   | W-37's registrable-domain rule by the last two labels, without a public suffix list                                                                                                                               |
| [ADR-008](./ADR-008-pages-deploy-with-wrangler.md)                 | accepted                                   | kit CI deploys the Wrapper and the verifier to Cloudflare Pages from `main`, with a pinned `wrangler` and a same-origin API proxy                                                                                 |
| [ADR-009](./ADR-009-production-pages-deploy-trigger-and-source.md) | accepted                                   | releases through `changesets/action` on every push to `main`; production deploys the attested release tar (implemented, #133)                                                                                     |
| [ADR-010](./ADR-010-resize-height-is-a-minimum.md)                 | accepted                                   | `resize`'s `height` is the least height the Wrapper needs, used as a minimum, within `se.operator/1` (RFC-004 Q11)                                                                                                |
| [ADR-011](./ADR-011-no-hello-where-the-parent-is-proven.md)        | accepted                                   | no `hello` where `location.ancestorOrigins` proves a single listed parent; still required where the list is missing                                                                                               |
| [ADR-012](./ADR-012-the-signing-page-on-its-own-origin.md)         | accepted                                   | the wallet signing page (RFC-006): an app on another registrable domain (Pages, Pages origins); `signing` and `contracts`' runtime entry, `connect-src 'self'`, no COOP, no API                                   |
| [ADR-013](./ADR-013-solana-entropy-sources.md)                     | superseded by ADR-015 (the clean-up, PR-5) | Solana entropy sources (RFC-007): an explicit `entropyChainKind`, genesis hashes in code, no Solana library                                                                                                       |
| [ADR-014](./ADR-014-controller-capabilities-and-layout.md)         | accepted                                   | the optional `hello` `capabilities` (`inset`) and the `layout` message, within `se.controller/1` (RFC-005 Q6); decisions 1 and 3 extended by ADR-017 and ADR-018 (both proposed)                                  |
| [ADR-015](./ADR-015-the-player-seeded-start-in-the-kit.md)         | proposed                                   | the player-seeded start in the kit (RFC-009): a seed before the bet, the evidence store and its exception to "secrets in memory only", no round without a valid commitment, the retirement rule for vendored sets |
| [ADR-016](./ADR-016-the-operator-protocol-se-operator-2.md)        | proposed                                   | the operator protocol `se.operator/2`: version 1 plus one message, that a round failed its check, naming no round; supersedes ADR-006                                                                             |
| [ADR-017](./ADR-017-the-turbo-capability-and-settings-message.md)  | proposed                                   | the `turbo` capability and the `settings` message (`turbo`), one Turbo toggle in the bar, within `se.controller/1`; extends ADR-014 (RFC-010 section C); decision 5 extended by ADR-018 (proposed)                |
| [ADR-018](./ADR-018-the-overlap-capability-and-rounds-message.md)  | proposed                                   | the `overlap` capability and the `rounds` message (`depth`), within `se.controller/1`: a game opts in to overlapping book rounds; extends ADR-014 and ADR-017 (RFC-011)                                           |
