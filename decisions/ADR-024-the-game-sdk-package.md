# ADR-024 — The `@intraverse/se-client-game-sdk-ts` package

- Status: accepted (by the human, 2026-12-17, with
  [RFC-013](../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md);
  decisions 24 to 27, 32, and 34 the human's, and decisions 48, 49, 54, 66, and
  67, as amended by decisions 88, 89, 93, and 96, confirmed by the human on
  2026-12-17; the name set by decision 114, which follows ADR-001's naming rule;
  the version by decision 116; decision 34's update notice and the floor of
  decision 48 replaced by [ADR-026](./ADR-026-the-game-sdk-version-gate.md))
- Date: 2026-12-17
- Relates to: [the packages](../specs/client-kit/packages.md);
  [the reference game](../specs/client-kit/the-reference-game.md) ("Split
  later"); [ADR-001](./ADR-001-toolchain-and-signing.md) (the dependency
  allow-list, the direction, and the naming rule it follows);
  [ADR-005](./ADR-005-release-attestation-and-artifact-upload.md) (provenance);
  [ADR-026](./ADR-026-the-game-sdk-version-gate.md) (the SDK version gate)

## Context

The controller protocol's types live in `shell`'s type-only `./controller`
subpath. The reference game's spec says they move to a package of their own when
a second consumer, such as a game SDK, appears. RFC-013 adds one: studios
outside this repository build HUDs against `se.controller/1`. A package's name
and its place in the dependency order are hard to change once published.

## Decision

1. A new public package, `@intraverse/se-client-game-sdk-ts`, in
   `packages/game-sdk-ts`: a leaf with no kit dependency and no runtime
   dependency at all. Its name follows ADR-001's rule
   (`@intraverse/se-client-<name>`), so the release tooling and the README rules
   need no exception (RFC-013 decision 114). The `-ts` suffix names this
   implementation of `se.controller/1`, so SDKs in other languages or engines
   can follow; the protocol document (W-38) is the shared contract.
2. The protocol's types move into it from `shell`'s `./controller` subpath,
   which is removed in a clean cutover: every importer moves to the SDK's types,
   no re-export shim, and `shell` takes a minor changeset: before 1.0 a breaking
   change is a minor bump, and no package goes to 1.x in this pull request
   (RFC-013 decisions 54 and 134; the human, 2026-12-18). `shell` imports them
   as types only and takes the SDK as a **development** dependency: its
   declaration build inlines the protocol's types through tsdown's
   `deps.dts.alwaysBundle`, which needs an exception, for `shell`'s declarations
   alone, to `tsdown.base.ts`'s
   `deps: { neverBundle: [/^@intraverse\//u], onlyBundle: [] }`, so `shell`'s
   published `.d.ts` imports nothing from the SDK and `shell` gains no published
   dependency. Proven in RFC-013's slice 2 (decision 93, 2026-12-17): `shell`'s
   `dist/index.d.ts` inlines the SDK's types and imports nothing from the SDK,
   and its `dist/index.js` mentions the SDK only as the `PROTOCOL_FLOORS` key,
   as data; the type-only build-output check (`tools/build-output-type-only.ts`)
   asserts both, with negative tests. The Wrapper's parser of game messages
   stays in `shell`, as the security gate.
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
   game's accepted rule, except that requiring the parameter is stricter than
   the reference game, which uses the report when the parameter is absent
   (W-37's mount always appends it). Its `hello` names it as
   `controls.sdk = { name, version }` (decision 48), which the Wrapper's SDK
   version gate checks (ADR-026); the game declares this, so the gate is a
   compatibility and hygiene control, not security (decision 67). On a
   `controls` answer whose `sdk.status` is `deprecated`, it prints one console
   warning per page, production included, naming the `requiredFrom` date; on
   `blocked`, one console error, and it does not fall back; it never says that a
   later SDK version exists (decision 83). On a Wrapper that does not answer
   `controls`, it falls back in tiers, each after its own timeout: (1) the full
   `hello`; (2) the same minus `controls` and minus every capability not in the
   closed list of a released Wrapper older than `controls` (`inset`, `turbo`,
   `overlap`, and `reveal`); (3) a plain `hello`. Any message from the Wrapper
   after a `hello`, a `snapshot` included, stops the chain, as does a `blocked`
   answer. A later tier never undoes an earlier `hello` the Wrapper may have
   accepted (W-38: it counts only the first valid `hello`): the SDK keeps
   honouring the capabilities of every fallback `hello` it sent (decisions 66
   and 89). A timeout only sends the next tier's `hello`: `connect` settles on
   the Wrapper's first message after any `hello`, a `controls` as it says and
   any other message as not granted; with nothing by the last tier's timeout it
   resolves with `granted: false`, and never sends `controlsAck` once settled.
   On a `controls` with `granted: true`, it posts `controlsAck`
   (`{ schema, type: "controlsAck" }`) before `connect` resolves granted; the
   Wrapper reduces its bar to a band only when it accepts that acknowledgement
   (decision 96). A withdrawal (a late acknowledgement, or the Wrapper's
   activation self-check failing, decision 97) sends the game nothing: the
   Wrapper reloads the game's frame ungranted, so the SDK has no withdrawal
   event and ignores a second `controls` (RFC-013 decision 125, amending 35).
6. Commands: `setStake`, `start`, `cashOut`, `pick`, `revealed`, and `autoplay`
   (no `navigate`, decision 109); typed subscriptions; a refusal rejects with a
   typed error whose reason is from a closed list, with a docs anchor (decisions
   27, 33, 91).
7. Semver with changesets; `0.x` until a pilot studio ships a game on it, then
   `1.0.0` (decision 116, as amended by decision 130, the human's D8,
   2026-12-18; the deprecation policy applies on `0.x`); a compatibility table
   and a migration guide per major. Each major from `1.0.0` on is supported for
   at least 12 months after the next major ships, unless a security case forces
   it out sooner (decision 85, ADR-026).
8. AGENTS.md's architecture rules, the packages' spec, and the lint import rules
   gain it: `shell` may import its types only, as a devDependency; the reference
   game depends on it alone at run time, and the examples on it and their
   engine.

## Alternatives considered

- Keep the types in `shell`: a studio would install the Wrapper's core.
- A `controller` package with types only, the client elsewhere: two packages to
  version for one protocol.
- A name outside ADR-001's rule (`@intraverse/se-game-sdk-ts`, the draft's):
  needs an amendment and exceptions in the release tooling and the type-only
  check. Replaced by the human (decision 114).
- A name without `-ts`: blocks a sibling SDK in another language under the same
  family.

## Consequences / tradeoffs

- A new published surface to keep compatible.
- `shell` gains a development dependency on a leaf, which keeps the order
  acyclic and adds nothing to its published dependencies (the inlining proven in
  slice 2).
- Removing `./controller` is a breaking change to `shell`'s public surface.

## References

- [RFC-013](../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md),
  sections F, I, and J, decisions 114 and 116
- [add-a-package](../.ai/skills/add-a-package/SKILL.md)
