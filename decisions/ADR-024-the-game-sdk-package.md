# ADR-024 — The `@intraverse/se-game-sdk-ts` package

- Status: proposed (decisions 24 to 27, 32, and 34 of
  [RFC-013](../rfcs/active/RFC-013-game-owned-hud-and-the-game-sdk.md), taken by
  the human on 2026-12-17 (decision 25, the name, is listed under RFC-013's
  "Challenged in review"), and decisions 48, 49, 54, 66, and 67, chosen under
  the human's delegation on 2026-12-17, to be confirmed in review; decision 34's
  update notice and the floor of decision 48 replaced by decisions 79 to 87,
  taken by the human on 2026-12-17 and recorded in
  [ADR-026](./ADR-026-the-game-sdk-version-gate.md); not yet accepted)
- Date: 2026-12-17
- Relates to: [the packages](../specs/client-kit/packages.md);
  [the reference game](../specs/client-kit/the-reference-game.md) ("Split
  later"); [ADR-001](./ADR-001-toolchain-and-signing.md) (the dependency
  allow-list and direction; its package naming rule, which this ADR amends);
  [ADR-005](./ADR-005-release-attestation-and-artifact-upload.md) (provenance);
  [ADR-026](./ADR-026-the-game-sdk-version-gate.md) (proposed, the SDK version
  gate)

## Context

The controller protocol's types live in `shell`'s type-only `./controller`
subpath. The reference game's spec says they move to a package of their own when
a second consumer, such as a game SDK, appears. RFC-013 adds one: studios
outside this repository build HUDs against `se.controller/1`. A package's name
and its place in the dependency order are hard to change once published.

## Decision

1. A new public package, `@intraverse/se-game-sdk-ts`, under `packages/`: a leaf
   with no kit dependency and no runtime dependency at all. Its name (RFC-013
   decision 25, the human's) departs from ADR-001's rule that package names are
   `@intraverse/se-client-<name>` and from the packages spec's README install
   line (`pnpm add @intraverse/se-client-<name>`): this ADR amends that rule for
   this one package (the `-ts` suffix names the implementation of
   `se.controller/1`, so SDKs in other languages can follow). The implementation
   teaches the exception to the places that build the prefix in:
   `tools/package-tarball.ts` (`PUBLISHED_PACKAGES`, `packageNameOf`, used by
   the release dry run, `tools/release-consumer.ts`, and
   `tools/changeset-config.test.ts`) and the type-only build-output check
   (`tools/build-output-type-only.ts`, which looks only for
   `@intraverse/se-client-`, so an SDK import would slip past it). The rule's
   alternative, `@intraverse/se-client-game-sdk`, is listed under RFC-013's
   "Challenged in review" for the human's confirmation.
2. The protocol's types move into it from `shell`'s `./controller` subpath,
   which is removed in a clean cutover: every importer moves to the SDK's types,
   no re-export shim, and `shell` takes a major changeset (RFC-013 decision 54).
   `shell` imports them as types only. The Wrapper's parser of game messages
   stays in `shell`, as the security gate.
3. It holds the game-side client (`connect`) and a `/testing` subpath with a
   fake parent Wrapper, kept out of production bundles by a build-output check.
4. It ships tree-shakeable ESM and `.d.ts` on npm with provenance (ADR-005); no
   CDN or UMD build; it never contacts any origin.
5. The client takes the parent origin from the frame URL's `parentOrigin`
   parameter (W-37), requires it to equal `location.ancestorOrigins[0]` where
   that exists (else it talks to nobody), accepts a message only from
   `window.parent` at that origin, and posts only to it (RFC-013 decision 49).
   Its `hello` names it as `controls.sdk = { name, version }` (decision 48),
   which the Wrapper's SDK version gate checks (ADR-026); the game declares
   this, so the gate is a compatibility and hygiene control, not security
   (decision 67). On a `controls` answer whose `sdk.status` is `deprecated`, it
   prints one console warning per page, production included, naming the
   `requiredFrom` date; on `blocked`, one console error, and it does not fall
   back; it never says that a later SDK version exists (decision 83). On a
   Wrapper that does not answer `controls`, it falls back to the same `hello`
   minus `controls` (decision 66).
6. The `-ts` suffix leaves room for SDKs in other languages or engines; the
   protocol document (W-38) is the shared contract, this package one
   implementation.
7. Semver with changesets; a compatibility table and a migration guide per
   major. Each major is supported for at least 12 months after the next major
   ships, unless a security case forces it out sooner (decision 85, ADR-026).
8. AGENTS.md's architecture rules, the packages' spec, and the lint import rules
   gain it: `shell` may import its types only; the reference game and the
   examples depend on no other kit package (the examples also use their engine).

## Alternatives considered

- Keep the types in `shell`: a studio would install the Wrapper's core.
- A `controller` package with types only, the client elsewhere: two packages to
  version for one protocol.
- A name without `-ts`: blocks a sibling SDK in another language under the same
  family.

## Consequences / tradeoffs

- A new published surface to keep compatible.
- `shell` gains a type-only dependency on a leaf, which keeps the order acyclic.
- Removing `./controller` is a breaking change to `shell`'s public surface.

## References

- [RFC-013](../rfcs/active/RFC-013-game-owned-hud-and-the-game-sdk.md), sections
  F, I, and J
- [add-a-package](../.ai/skills/add-a-package/SKILL.md)
