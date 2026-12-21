# Decisions (ADRs)

The current decisions for choices that are hard to reverse: a new dependency,
the package structure, a protocol, supply-chain tooling, the agent workflow.

## Conventions

- File name `ADR-NNN-<slug>.md`, numbered in order, from
  [the ADR template](../.ai/templates/adr.md). Status is `proposed` until a
  maintainer accepts it, then `accepted`.
- An ADR states the current decision: context, decision, consequences. Change a
  decision in place; there are no amendment or errata logs, and no list of
  alternatives. A superseded ADR is deleted and references to it point at its
  successor; numbers are never reused or renumbered.
- A disagreement with an accepted ADR goes to an RFC, not a review exception.
- Public: no secrets, internal hostnames, or personal data.

## Index

| ADR                                                                | Status   | Decision                                                                                                                                                         |
| ------------------------------------------------------------------ | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [ADR-001](./ADR-001-toolchain-and-signing.md)                      | accepted | toolchain; hand-written EIP-712 over `@noble`; the dependency allow-list                                                                                         |
| [ADR-002](./ADR-002-spec-driven-development.md)                    | accepted | Spec-Driven Development; agent-agnostic knowledge layer                                                                                                          |
| [ADR-003](./ADR-003-agent-workflow-and-approvals.md)               | accepted | agent workflow, approvals, adapters, no attribution, and the pr-shepherd                                                                                         |
| [ADR-004](./ADR-004-openapi-typescript-6.md)                       | accepted | `openapi-typescript` 6.7.6, without a TypeScript compiler-API dependency                                                                                         |
| [ADR-005](./ADR-005-release-attestation-and-artifact-upload.md)    | accepted | `actions/attest-build-provenance` and `actions/upload-artifact` in the release                                                                                   |
| [ADR-006](./ADR-006-the-operator-protocol-se-operator-1.md)        | accepted | the operator protocol `se.operator/1`: operator first with record-then-check, lobby and deposit as navigations                                                   |
| [ADR-007](./ADR-007-no-public-suffix-list.md)                      | accepted | W-37's registrable-domain rule by the last two labels, without a public suffix list                                                                              |
| [ADR-008](./ADR-008-pages-deploy-with-wrangler.md)                 | accepted | kit CI deploys the Wrapper and the verifier to Cloudflare Pages from `main`, with a pinned `wrangler` and a same-origin API proxy                                |
| [ADR-009](./ADR-009-production-pages-deploy-trigger-and-source.md) | accepted | releases through `changesets/action` on every push to `main`; production deploys the attested release tar                                                        |
| [ADR-010](./ADR-010-resize-height-is-a-minimum.md)                 | accepted | `resize`'s `height` is the least height the Wrapper needs, used as a minimum                                                                                     |
| [ADR-011](./ADR-011-no-hello-where-the-parent-is-proven.md)        | accepted | no `hello` where `location.ancestorOrigins` proves a single listed parent; still required where the list is missing                                              |
| [ADR-012](./ADR-012-the-signing-page-on-its-own-origin.md)         | accepted | the wallet signing page: an app on another registrable domain, `connect-src 'self'`, no COOP, no API                                                             |
| [ADR-014](./ADR-014-controller-capabilities-and-layout.md)         | accepted | the optional `hello` `capabilities` (closed list) and the `layout` message, within `se.controller/1`                                                             |
| [ADR-015](./ADR-015-the-player-seeded-start-in-the-kit.md)         | proposed | the player-seeded start in the kit: a seed before the bet, the evidence store and its exception to "secrets in memory only", no round without a valid commitment |
| [ADR-016](./ADR-016-the-operator-protocol-se-operator-2.md)        | proposed | the operator protocol `se.operator/2`: operator first with record-then-check, lobby and deposit as navigations, and one message that a round failed its check    |
| [ADR-017](./ADR-017-the-turbo-capability-and-settings-message.md)  | proposed | the `turbo` capability and the `settings` message, one Turbo switch in the bar                                                                                   |
| [ADR-018](./ADR-018-the-overlap-capability-and-rounds-message.md)  | proposed | the `overlap` capability and the `rounds` message (`depth`): a game opts in to overlapping book rounds                                                           |
| [ADR-019](./ADR-019-the-reveal-capability-and-revealed-message.md) | accepted | the `reveal` capability and the `revealed` message: the bar holds each result until the game releases it, 10 s deadline per round                                |
| [ADR-020](./ADR-020-the-sound-capability-and-sound-message.md)     | proposed | the `sound` capability and the `sound` message, both ways: a "Sound" switch in the menu, on at every load, `allow="autoplay"` on the frame                       |
| [ADR-021](./ADR-021-demo-signer-pin.md)                            | proposed | `demoSigner`: a second pinned signer and the derived demo domain for demo rounds, chosen by the Snapshot's `context.mode`, checked not trusted                   |
