# ADR-023 — The HUD grant comes from the redeem answer

- Status: proposed (decision 3 of
  [RFC-013](../rfcs/active/RFC-013-game-owned-hud-and-the-game-sdk.md), taken by
  the human on 2026-12-17, and decision 39, chosen under the human's delegation
  on 2026-12-17, to be confirmed in review; not yet accepted; the kit's side is
  blocked until the vendored Play API document carries the field)
- Date: 2026-12-17
- Relates to:
  [W-37 and W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
  (`gameOrigin` from the same answer);
  [ADR-022](./ADR-022-amounts-to-a-granted-game.md) (proposed);
  [how the kit gets its contracts](../specs/client-kit/how-the-kit-gets-its-contracts.md)

## Context

A game-owned HUD hides the Wrapper's bar and gives the game amounts and the bet
button's intent (RFC-013). Someone must decide which games get it. The game
itself cannot: it is untrusted. The operator's page is not the party that
approves games. The backend already approves each game, and the
`sessions:redeem` answer already carries the game's origin (`gameOrigin`), which
the Wrapper trusts for W-37.

## Decision

1. The grant is an optional object beside `gameOrigin` in the `sessions:redeem`
   answer, set by the backend from its approval of each game; absent means no
   grant (RFC-013 decision 39). Its exact name and shape, and whether it names
   the allowed toast modes or an SDK floor, are the backend's (still open in
   RFC-013). This ADR names the contract only.
2. The operator cannot set or override it; nothing of `se.operator/1` or the
   launch carries it.
3. A game's `hello` that declares `controls` is a request; without the grant it
   is answered `controls { granted: false }` and the game plays with the bar.
4. Until the vendored Play API document carries the field, the Wrapper grants no
   game (the playground's fake Play API may, for development only).

## Alternatives considered

- The game declares it alone: a hostile game would grant itself.
- The operator's launch: the operator does not approve games, and a launch
  parameter is easy to forge.
- A list in the Wrapper's build: every new studio would need a Wrapper release.

## Consequences / tradeoffs

- A Play API contract change, owned by the backend; the kit waits on it.
- The grant follows the session, so a change applies at the next redeem.

## References

- [RFC-013](../rfcs/active/RFC-013-game-owned-hud-and-the-game-sdk.md),
  decisions 3 and 39
