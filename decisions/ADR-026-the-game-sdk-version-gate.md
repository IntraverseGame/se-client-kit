# ADR-026 — The game SDK version gate

- Status: accepted (by the human, 2026-12-17, with
  [RFC-013](../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md);
  decisions 79 to 87 the human's, replacing decision 34's update notice and the
  floor of decision 48; decisions 90, 94, and 95 confirmed by the human
  (decision 113); the configuration's shape, the clock, the reading of "never
  forced", the registry, and the cover's words decided by the human, decision
  112; held by [W-110](../specs/wrapper/the-game-owned-hud.md))
- Date: 2026-12-17
- Relates to: [ADR-024](./ADR-024-the-game-sdk-package.md) (the SDK and its
  `controls.sdk`); [ADR-025](./ADR-025-game-sdk-docs-and-examples.md) (the
  playground); [ADR-014](./ADR-014-controller-capabilities-and-layout.md)
  (compatibility one way);
  [the Wrapper's configuration](../specs/wrapper.md#configuration) (beside
  `gameOrigins`);
  [W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)

## Context

The Wrapper and the kit's apps ship continuously, and operators run the latest
release almost at once. Games ship slowly: updating a game's SDK means
rebuilding and republishing the game, and in regulated markets possibly
certifying it again, which is expensive for a studio. So the kit needs a real
gate that refuses an SDK version it must not run (one with a security flaw, or
one the Wrapper's code can no longer speak to), but it must not nag studios:
only a necessary update is announced, and only a necessary update is forced.
Once games ship against the gate's answer, its shape and its rules are hard to
change.

The SDK's name and version reach the Wrapper only as `controls.sdk` in the
game's `hello` (RFC-013 decision 48), which the game declares itself (decision
67).

## Decision

1. **Two floors, the stricter wins** (RFC-013 decision 79). A **protocol
   floor**, compiled into each Wrapper release: the oldest SDK version this
   Wrapper's code can still speak to. A **policy floor and a list of known-bad
   SDK versions**, in the Wrapper's environment configuration beside
   `gameOrigins`, raised by a configuration deploy with no release, per
   environment. The effective floor is the higher of the two. Both floors and
   the blocked and deprecated lists are keyed by `controls.sdk.name` (decision
   90, D): an SDK name the Wrapper has no entry for, compiled or configured,
   gets `ok`. The status-code gating of RFC-013 decision 51 is keyed by name
   from the Wrapper's compiled table alone: a game whose name and version that
   table does not list as knowing a code gets only the first release's codes.
2. **Below the floor or on a blocked version, the game does not launch**
   (decision 80). The Wrapper checks the gate when it accepts the `hello`,
   before the grant. It answers `controls` with `sdk.status: "blocked"`, so the
   studio sees why in its console; it sends nothing else and accepts nothing
   else from the frame; and it shows its own cover, "This game needs an update."
   and "Its provider has to update it before it can be played here.", one alert,
   with no detail (decision 112). Derived (D), not the human's words, from
   "nothing else accepted": the answer says `granted: false`, and the SDK does
   not fall back to the `hello` without `controls` on `blocked`. A round left
   open (from an earlier load) stays cash-out-able from the Wrapper's menu, as
   RFC-013 decision 62 rules for a closed bridge, and the cover says so
   (decision 94, D). **Amended 2026-12-18 (RFC-013 decision 128, the human's
   D7):** only a block by the configuration (`gameSdk`'s `minimum`, a `blocked`
   range, or a `deprecated` range whose date was reached) keeps the game from
   launching behind the cover. A block by the compiled protocol floor
   (`PROTOCOL_FLOORS`) answers the same `controls`, and the game plays ungranted
   under the bar, with no cover.
3. **Scope** (decision 81). The gate applies only to a game that sends
   `controls.sdk`, an SDK or HUD game. A game that speaks the plain protocol
   without the SDK (the reference game today) is governed by the protocol's
   rules alone. A `controls.sdk.version` that is not semver fails the `hello`'s
   schema, so the SDK lands on its fallback, never on the gate (decision 95, D):
   a careless game can skip the gate this way, acceptable for a hygiene control
   (9 below).
4. **When a floor may rise or a version be blocked** (decision 82). Only for (a)
   a **security fix** in the SDK that protects the player or the protocol's
   integrity, or (b) a **protocol change** the Wrapper can no longer support.
   Never for features, performance, or cosmetics. A release is never forced for
   anything but (a) or (b): a security fix shipped in a patch may be forced, and
   a patch or minor release is never forced otherwise (decision 112).
5. **The announcement** (decision 83). Two steps: the version is first marked
   `deprecated` with a `requiredFrom` date (the SDK prints one console warning
   per page, production included, saying it must be updated by that date; the
   playground shows a banner; studios are told out of band through the changelog
   and a security advisory); on that date it becomes `blocked`. In an
   **emergency** (a flaw actively exploited), the version is blocked at once and
   studios are notified. Neither the Wrapper nor the SDK ever says that a later
   SDK version exists: an update that is not forced is never announced.
6. **The notice period** (decision 84) for a forced update that is not an
   emergency is **60 days** by default.
7. **The support promise** (decision 85). Each SDK major is supported for at
   least **12 months** after the next major ships, unless a security case under
   4(a) forces it out sooner. The promise is published in the compatibility
   table.
8. **The `controls` answer** (decision 86) carries
   `sdk: { status: "ok" | "deprecated" | "blocked", requiredFrom?, advisory? }`.
   `requiredFrom` is a date in UTC, with `deprecated`; `advisory` is a public
   advisory id or a path on the kit's docs, never free text from the
   configuration: a closed, bounded shape, enforced by the configuration
   validator and by the SDK's parser: a GitHub advisory id,
   `^GHSA(-[23456789cfghjmpqrvwx]{4}){3}$`, or a docs path,
   `^/docs/game-sdk/[a-z0-9/-]{1,120}$`. A blocked entry may carry an advisory
   too, so an emergency block can name its own. This replaces the draft's pair
   of version bounds in the answer, and decision 34's update notice.
9. **The gate is not a security boundary.** `controls.sdk` is self-declared by
   the game (decision 67): a hostile game can claim any version, or omit the SDK
   and speak the plain protocol. The gate is a compatibility and hygiene
   control. Every security rule stays in the shell's gate and the Wrapper's
   checks (W-38, RFC-013 sections A and B), whatever the game claims.

## Alternatives considered

- **The floor compiled into the Wrapper only.** Blocking a known-bad version
  would need a Wrapper release, the same for every environment.
- **The floor in the configuration only.** A configuration could admit a version
  the Wrapper's code no longer speaks to.
- **Refuse only the grant, and let the game fall back to the bar** (decision
  34's first form). A flawed SDK would still run, beside the player's money,
  under the bar.
- **An update notice whenever a later SDK version exists** (decision 34's first
  form). It nags studios, and players' consoles, for updates nobody needs;
  rejected by the human.
- **The SDK fetching the floor itself.** The SDK never contacts any origin
  (ADR-024); the Wrapper already holds the answer.
- **The floor in the backend's registry, per approved game.** Later, as defense
  in depth (decision 112); not needed for v1.

## Consequences / tradeoffs

- A blocked game is unplayable until its studio ships an update. That cost is
  bounded by decision 4's two reasons, the 60-day notice, the 12-month support
  promise, and an immediate block only for an actively exploited flaw.
- A Wrapper release that raises the compiled floor is itself a forced update
  under 4(a) or 4(b), so it follows the same announcement: the version is
  `deprecated` through the configuration for the notice period first, unless an
  emergency blocks it at once.
- The gate stops honest studios, and careless ones, from running a known-bad
  SDK; it cannot stop a hostile one, which is why it is not relied on for
  security.
- The configuration document grows an optional field, `gameSdk`, validated with
  the rest at boot with issue codes that name the field, never the value
  (`invalid-game-sdk`). Its shape (decision 112):
  `gameSdk: { [sdkName]: { minimum?, blocked?: { range, advisory? }[], deprecated?: { range, requiredFrom, advisory? }[] } }`,
  keyed by SDK name (decision 90), with no range-string grammar: `range` is a
  list of bounds `{ from?: string, below: string }` (semver versions, `from`
  inclusive, `below` exclusive), and `minimum` one version or a floor per major
  `{ [major]: version }` (a major with no entry has no floor beyond the compiled
  one; a list of bounds is a union); versions compared by plain semver
  precedence, pre-releases included (so `1.4.2-rc.1` is below `1.4.3`, and
  `{ below: "2.0.0" }` also covers `2.0.0-rc.*`), build metadata ignored, by a
  hand-written comparator of a few dozen lines in the configuration loader and
  the verify page's validator, with no new dependency; with a floor per major,
  decision 1's "the higher of the two" becomes: a version must satisfy both the
  compiled floor and the configured `minimum`. Absent, it means the compiled
  floor only, nothing blocked or deprecated, so documents written before it stay
  valid. The verify page reads the same document, so it validates the field by
  the same rule and does not use it (V-3); `tools/config-parity.test.ts` and the
  Pages configuration job change with it.
- `requiredFrom` is compared on the Wrapper's injected clock corrected by W-6's
  server offset, as a UTC date (decision 112). On the raw device clock, a clock
  set back would delay the switch from `deprecated` to `blocked`, and a clock
  set ahead would block a compliant game before its date; listing the version as
  blocked in the configuration on that date makes the block firm.
- The support promise of 7 starts at the SDK's `1.0.0`; `0.x` versions carry
  none (decision 116), but the deprecation policy, with its 60 days' notice,
  applies on `0.x` already (decision 130, 2026-12-18).

## References

- [RFC-013](../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md),
  decisions 79 to 87, 90, 94, and 95, sections A to D, I, and J
- [ADR-024](./ADR-024-the-game-sdk-package.md)
