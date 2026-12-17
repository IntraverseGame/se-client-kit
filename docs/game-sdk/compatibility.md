# Compatibility, the version gate, and the support promise

## Versions

The SDK follows semantic versioning, with a changelog for every release. It is
`0.x` today: until `1.0.0`, a minor release may change the API, and the support
promise below does not apply yet. Each major after `1.0.0` comes with a
migration guide.

The SDK and the Wrapper speak one protocol, `se.controller/1`, which changes
only in ways an older side ignores. An SDK game works on every Wrapper release:
on one older than the HUD, it falls back to playing under the Wrapper's bar
([fallback](./fallback.md)).

## The compatibility table

| Feature                                                | Wrapper releases up to 0.4.3     | Wrapper releases with the game-owned HUD (the first after 0.4.3) |
| ------------------------------------------------------ | -------------------------------- | ---------------------------------------------------------------- |
| Rounds, snapshots, picks; `inset`                      | yes                              | yes                                                              |
| `turbo`, `overlap`, `reveal`                           | from 0.2.0, 0.3.0, and 0.4.0     | yes                                                              |
| `sound`                                                | no (ignored; the SDK falls back) | yes                                                              |
| The HUD grant: `controls`, `money`, commands, `status` | no (the SDK falls back)          | yes                                                              |
| Autoplay asked by the game, `autoplayPolicy`           | no                               | yes                                                              |
| The version gate (`sdk` in the `controls` answer)      | no                               | yes                                                              |

| SDK major | Released | Supported until                              |
| --------- | -------- | -------------------------------------------- |
| `0.x`     | 2026-12  | no promise: pre-release, replaced by `1.0.0` |
| `1.x`     | not yet  | at least 12 months after `2.0.0` ships       |

## The version gate

Your game's `hello` names the SDK's package name and version. Before it grants
anything, the Wrapper checks that version against two floors, the stricter
winning: one compiled into each Wrapper release (the oldest version its code can
speak to), and one in its configuration, with lists of blocked and deprecated
versions. The `controls` answer carries the result, `sdk.grant.sdk`:

- `ok`: nothing to do.
- `deprecated`: your version will be blocked from `requiredFrom` (a UTC date,
  `YYYY-MM-DD`). The game plays as usual. The SDK prints one console warning per
  page, in production too, naming the date and the advisory; the playground
  shows a banner.
- `blocked`: your version is below a floor, on the blocked list, or past its
  `requiredFrom` date. The game is not launched: the Wrapper shows "This game
  needs an update", and the SDK prints one console error naming the advisory.

`advisory`, when present, is a GitHub security advisory id or a path of these
docs, never free text. Nothing in the SDK or the Wrapper ever tells you that a
later version exists: you learn it from the changelog and the advisories.

The gate is a compatibility and hygiene control, not security: a game declares
its own version, and every rule of [security](./security.md) holds whatever it
claims.

## The deprecation policy

- **When.** A floor rises, or a version is deprecated or blocked, only for a
  security fix in the SDK that protects the player or the protocol's integrity,
  or for a protocol change the Wrapper can no longer support. Never for
  features, performance, or cosmetics. A security fix shipped in a patch release
  may be forced; nothing else is.
- **How.** In two steps: the version is marked `deprecated` with a
  `requiredFrom` date, announced in the changelog and a GitHub security
  advisory; on that date it becomes `blocked`.
- **Notice.** At least **60 days** between `deprecated` and `blocked`, unless a
  flaw is actively exploited: then the version is blocked at once, and studios
  are told.

## The support promise

From `1.0.0`, each SDK major is supported for at least **12 months** after the
next major ships, unless a security case above forces it out sooner. This table
publishes each major's period.
