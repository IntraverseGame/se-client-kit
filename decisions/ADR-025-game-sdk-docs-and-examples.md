# ADR-025 — The game SDK's docs and examples, and example-only dependencies

- Status: proposed (decisions 28 to 31 and 36 of
  [RFC-013](../rfcs/active/RFC-013-game-owned-hud-and-the-game-sdk.md), taken by
  the human on 2026-12-17, and decisions 46, 47, 68, and 70, chosen under the
  human's delegation on 2026-12-17, to be confirmed in review; decisions 46 and
  47 as amended in review, with decisions 72 and 75; decision 68 needs the
  human's confirmation, as it moves how decision 36 is measured; it amends
  ADR-001's dependency allow-list with an example-only scope (decision 3); not
  yet accepted; the playground's use of `contracts`' test-only entry waits on
  the human)
- Date: 2026-12-17
- Relates to: [ADR-001](./ADR-001-toolchain-and-signing.md) (the dependency
  allow-list, which this ADR amends with an example-only scope);
  [ADR-024](./ADR-024-the-game-sdk-package.md) (proposed);
  [ADR-026](./ADR-026-the-game-sdk-version-gate.md) (proposed, the SDK version
  gate)

## Context

Studios need public docs, a local loop, and examples in the engines they use.
The examples bring third-party libraries into the repository, whose dependency
allow-list (ADR-001) admits nothing without an ADR.

## Decision

1. Docs live in this repository: the SDK's README is a five-minute quick start;
   `docs/game-sdk/` holds the guides in plain Markdown, and a hand-written
   reference page that CI checks against the package's exports. No docs-site
   tooling and no TypeDoc in v1.
2. Examples live under `examples/` as private workspace apps, never published:
   `vanilla-ts`, `pixi`, `phaser`, and `react`.
3. The allow-list gains `pixi.js`, `phaser`, `react`, and `react-dom` as
   **example-only development dependencies**: allowed in `examples/*` only,
   never in a package or a shipped app. Each gets an exact pinned version in
   ADR-001's version table when added, and its lifecycle scripts are denied
   through `allowBuilds` in `pnpm-workspace.yaml`, as ADR-001 does today
   (RFC-013 decision 70).
4. CI builds each example and runs one e2e smoke per example (grant, stake, bet)
   in the SDK playground: a serve-only entry inside `apps/wrapper`, like
   `apps/wrapper/dev/` (`pnpm dev:playground`, a Vite config that refuses a
   build), never shipped and adding no app-to-app edge, with a fake Play API
   that runs in the browser as a `fetch` stub (RFC-013 decision 46). It frames a
   studio's `localhost` URL from its own dev-only frame and CSP allow-list; the
   production Wrapper's is unchanged (decision 75). It shows a banner when the
   `controls` answer's `sdk.status` is `deprecated` or `blocked`, and only then
   (RFC-013 decision 83, ADR-026). Its rounds need the vectors of `contracts`'
   test-only entry, as the design page does; whether it may reach that entry is
   the human's decision, still open.
5. A written walkthrough, from install to a bet with the studio's own button, is
   run by CI as an e2e test, with a 30-minute target for a person: a Playwright
   project packs the SDK, scaffolds the game from the walkthrough's code blocks
   as a temporary workspace member, installs the tarball, and places a bet in
   the playground, failing past 5 minutes; its own CI job, not part of
   `pnpm check` (decision 47). It installs with the repository's pnpm under its
   policy: lifecycle scripts denied through `allowBuilds`, the minimum release
   age, the walkthrough's dependencies pinned; offline from the workspace store
   where it can, and any package it fetches named with its network use stated,
   as `contracts:drift`'s job does; never `npm i`: where the walkthrough's text
   says `npm i`, CI substitutes the repository's pnpm, and the walkthrough uses
   only packages ADR-001 allows everywhere, not the example-only ones (decision
   72). The 30-minute target is checked by a person following the walkthrough
   before each SDK minor release (decision 68, which needs the human's
   confirmation).
6. The docs' compatibility table publishes each SDK major's supported period and
   the deprecation policy: when an update may be forced, the `deprecated` step
   with its `requiredFrom` date, and the block (RFC-013 decisions 82 to 85,
   ADR-026).

## Alternatives considered

- Examples in separate repositories: they would drift from the SDK.
- A docs site: more tooling than v1 needs.
- No engine examples: most studios use one of these engines.

## Consequences / tradeoffs

- Four more dependencies to keep current and audit, though none ships. Vanilla
  plus one engine (PixiJS) in v1 is proposed under RFC-013's "Challenged in
  review (2026-12-17)"; decision 30 stands until the human confirms.
- CI time for four example builds and smokes.

## References

- [RFC-013](../rfcs/active/RFC-013-game-owned-hud-and-the-game-sdk.md), section
  H
