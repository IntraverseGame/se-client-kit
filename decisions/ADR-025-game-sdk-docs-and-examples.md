# ADR-025 — The game SDK's docs and examples, and an example-only dependency

- Status: accepted (by the human, 2026-12-17, with
  [RFC-013](../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md);
  decisions 28 to 31 and 36 the human's, and decisions 46, 47, 68, 70, 72, and
  75 confirmed by the human on 2026-12-17; amended by decisions 106 (the
  onboarding measure), 110 (vanilla and PixiJS only), and 111 (the playground's
  use of `contracts`' test-only entry); it amends ADR-001's dependency
  allow-list with an example-only scope, decision 3)
- Date: 2026-12-17
- Relates to: [ADR-001](./ADR-001-toolchain-and-signing.md) (the dependency
  allow-list, which this ADR amends with an example-only scope);
  [ADR-024](./ADR-024-the-game-sdk-package.md);
  [ADR-026](./ADR-026-the-game-sdk-version-gate.md) (the SDK version gate)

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
   `vanilla-ts` and `pixi` in v1 (RFC-013 decision 110), and `steps-ts`, a steps
   game in plain TypeScript (picks and cash-out; the human, 2026-12-18, D14).
3. The allow-list gains `pixi.js` as an **example-only development dependency**:
   allowed in `examples/*` only, never in a package or a shipped app. It gets an
   exact pinned version in ADR-001's version table when added, and its lifecycle
   scripts are denied through `allowBuilds` in `pnpm-workspace.yaml`, as ADR-001
   does today (RFC-013 decision 70). Pinned at 8.23.0, it brings ten packages
   new to the lockfile, all transitive, example-only, and with no build script:
   `@types/earcut`, `@webgpu/types`, `@xmldom/xmldom`, `earcut`,
   `eventemitter3`, `gifuct-js` (and its `js-binary-schema-parser`),
   `ismobilejs`, `parse-svg-path`, and `tiny-lru`; its eleventh, `colord`, was
   already there through `stylelint` (ADR-001's amendment note of 2026-12-17).
4. CI builds each example and runs one e2e smoke per example (grant, stake, bet)
   in the SDK playground: a serve-only entry inside `apps/wrapper`, like
   `apps/wrapper/dev/` (`pnpm dev:playground`, a Vite config that refuses a
   build), never shipped and adding no app-to-app edge. It runs the real Wrapper
   UI, the real shell bridge, and the HUD wiring over a scripted stand-in play
   session whose rounds are `contracts`' vectors; only the Play API and signing
   are faked, with no in-browser `fetch` stub behind the real `openPlaySession`
   (RFC-013 decision 46, as amended 2026-12-17: a real round would need the
   action key scripted to the vector's test key and byte-matched signing
   vectors, a port of the e2e fake into the browser). It frames a studio's
   `localhost` URL from its own dev-only frame and CSP allow-list; the
   production Wrapper's is unchanged (decision 75). It shows a banner when the
   `controls` answer's `sdk.status` is `deprecated` or `blocked`, and only then
   (decision 83, ADR-026). Its rounds need the vectors of `contracts`' test-only
   entry, and it may reach that entry, the same exception the human made for
   `apps/wrapper/dev/` (decision 111). Amended 2026-12-18: it is also hosted on
   its own Pages origin, its one build the only output allowed to hold the
   vectors ([ADR-028](./ADR-028-the-hosted-sdk-playground.md)).
5. A written walkthrough, from install to a bet with the studio's own button, is
   run by CI as an e2e test: a Playwright project packs the SDK, scaffolds the
   game from the walkthrough's code blocks as a temporary workspace member,
   installs the tarball, and places a bet in the playground, failing past 5
   minutes; its own CI job, not part of `pnpm check` (decision 47). It installs
   with the repository's pnpm under its policy: lifecycle scripts denied through
   `allowBuilds`, the minimum release age, the walkthrough's dependencies
   pinned; offline from the workspace store where it can, and any package it
   fetches named with its network use stated, as `contracts:drift`'s job does;
   never `npm i`: where the walkthrough's text says `npm i`, CI substitutes the
   repository's pnpm, and the walkthrough uses only packages ADR-001 allows
   everywhere, not the example-only one (decision 72). The 30-minute target for
   a person is checked by a person following the walkthrough before each SDK
   minor release (decisions 68, 106). _(Amended 2026-12-18, RFC-013 decision
   131, D: its job runs nightly, `walkthrough` in `e2e-measure.yml`, not on pull
   requests; the install's supply-chain check reads registry metadata that CI's
   frozen install does not keep, so it cannot run offline.)_
6. The docs' compatibility table publishes each SDK major's supported period and
   the deprecation policy: when an update may be forced, the `deprecated` step
   with its `requiredFrom` date, and the block (RFC-013 decisions 82 to 85,
   ADR-026).

## Alternatives considered

- Examples in separate repositories: they would drift from the SDK.
- A docs site: more tooling than v1 needs.
- No engine examples: most studios use an engine.
- Four examples (`vanilla-ts`, `pixi`, `phaser`, `react`), the human's first
  choice: four dependency trees to audit and four smokes. Narrowed by the human
  to vanilla and PixiJS (decision 110); another engine needs its own amendment.

## Consequences / tradeoffs

- One more dependency to keep current and audit, though it never ships.
- CI time for two example builds and smokes, and the walkthrough's job.

## References

- [RFC-013](../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md),
  section H, decisions 106, 110, and 111
