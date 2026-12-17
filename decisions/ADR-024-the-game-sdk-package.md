# ADR-024 — The `@intraverse/se-game-sdk-ts` package

- Status: proposed (decisions 24 to 27, 32, and 34 of
  [RFC-013](../rfcs/active/RFC-013-game-owned-hud-and-the-game-sdk.md), taken by
  the human on 2026-12-17 (decision 25, the name, is listed under RFC-013's
  "Challenged in review"), and decisions 48, 49, 54, 66, and 67, as amended by
  decisions 88, 89, 93, and 96, chosen under the human's delegation on
  2026-12-17, to be confirmed in review; decision 34's update notice and the
  floor of decision 48 replaced by decisions 79 to 87, taken by the human on
  2026-12-17 and recorded in [ADR-026](./ADR-026-the-game-sdk-version-gate.md);
  not yet accepted)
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
   `shell` imports them as types only. If slice 2 of RFC-013 section J proves it
   (decision 93; unproven until then), `shell` takes the SDK as a
   **development** dependency only: its declaration build inlines the protocol's
   types through tsdown's `deps.dts.alwaysBundle`, which needs an exception, for
   `shell`'s declarations alone, to `tsdown.base.ts`'s
   `deps: { neverBundle: [/^@intraverse\//u], onlyBundle: [] }` (a kit package
   is never bundled; a devDependency that would be inlined fails the build), so
   `shell`'s published `.d.ts` imports nothing from the SDK and `shell` gains no
   published dependency; the type-only build-output check asserts it. If the
   inlining cannot be done, the alternative, the SDK in `shell`'s `dependencies`
   and named in ADR-001's list, goes to the human. The Wrapper's parser of game
   messages stays in `shell`, as the security gate.
3. It holds the game-side client (`connect`) and a `/testing` subpath with a
   fake parent Wrapper, kept out of production bundles by a build-output check.
4. It ships tree-shakeable ESM and `.d.ts` on npm with provenance (ADR-005); no
   CDN or UMD build; it never contacts any origin.
5. The client requires the frame URL's `parentOrigin` parameter (W-37), once and
   as a serialized origin (`https://host[:port]`, or `http:` on a loopback host;
   lowercase, no path; never `*` or `null`), and takes the parent origin from
   it; where the browser has `location.ancestorOrigins`, its first entry must
   equal it, except that exactly `"null"` (a masked report, for example under
   the Wrapper's `no-referrer` policy) counts as no report. A parameter that is
   missing, repeated, or not a serialized origin, or a report that is any other
   value and not a serialized origin or that differs, leaves it talking to
   nobody. It accepts a message only from `window.parent` at that origin, and
   posts only to it (RFC-013 decisions 49 and 88). This matches the reference
   game's accepted rule, except that requiring the parameter is a D choice,
   stricter than the reference game, which uses the report when the parameter is
   absent (W-37's mount always appends it). Its `hello` names it as
   `controls.sdk = { name, version }` (decision 48), which the Wrapper's SDK
   version gate checks (ADR-026); the game declares this, so the gate is a
   compatibility and hygiene control, not security (decision 67). On a
   `controls` answer whose `sdk.status` is `deprecated`, it prints one console
   warning per page, production included, naming the `requiredFrom` date; on
   `blocked`, one console error, and it does not fall back; it never says that a
   later SDK version exists (decision 83). On a Wrapper that does not answer
   `controls`, it falls back in tiers, each after its own timeout: (1) the full
   `hello`; (2) the same minus `controls` and minus every capability not in the
   closed list of a released Wrapper the SDK knows (today `inset`, `turbo`,
   `overlap`, and `reveal`; `sound` is not built, RFC-012); (3) a plain `hello`.
   Any message from the Wrapper after a `hello`, a `snapshot` included, stops
   the chain, as does a `blocked` answer. A later tier never undoes an earlier
   `hello` the Wrapper may have accepted (W-38: it counts only the first valid
   `hello`, and an ignored `hello` is not the first one): the SDK keeps
   honouring the capabilities of every fallback `hello` it sent, so it keeps
   posting `revealed` and still takes a late `layout`, `settings`, or `rounds`
   (decisions 66 and 89, ADR-026). A timeout only sends the next tier's `hello`:
   `connect` settles on the Wrapper's first message after any `hello`, a
   `controls` as it says and any other message as not granted; with nothing by
   the last tier's timeout it resolves with `granted: false`, and the client
   keeps taking W-38's messages and honouring every fallback `hello`, but never
   sends `controlsAck` once settled. On a `controls` with `granted: true`, it
   posts `controlsAck` (`{ schema, type: "controlsAck" }`) before `connect`
   resolves granted; the Wrapper hides its bar only when it accepts that
   acknowledgement, and without one in its deadline keeps the bar and treats the
   game as not granted, so a late or lost `controls` never leaves the player
   with neither HUD (decision 96). An acknowledgement that arrives after that
   deadline passed with none accepted is answered, once, with `controls`
   carrying `granted: false` (any acknowledgement after an accepted one is
   ignored, as is a second `controls` that is not a withdrawal); the client then
   emits `sdk.on("grantWithdrawn")` and rejects every pending HUD command with
   `not_granted`, and the game plays as an ungranted game (decision 35).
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
- `shell` gains a dependency on a leaf, which keeps the order acyclic: a
  development-only one that adds nothing to its published dependencies if slice
  2 proves decision 93's inlining, else a published one, which the human
  decides.
- Removing `./controller` is a breaking change to `shell`'s public surface.

## References

- [RFC-013](../rfcs/active/RFC-013-game-owned-hud-and-the-game-sdk.md), sections
  F, I, and J
- [add-a-package](../.ai/skills/add-a-package/SKILL.md)
