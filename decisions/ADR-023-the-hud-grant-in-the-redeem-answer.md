# ADR-023 — The HUD grant comes from the redeem answer

- Status: accepted (by the human, 2026-12-17, with
  [RFC-013](../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md);
  decision 3 the human's, decision 39 confirmed by the human on 2026-12-17;
  amended by decisions 97 and 118, 2026-12-17: the backend's proposed field, and
  no grant on an engine without a per-click signal)
- Date: 2026-12-17
- Relates to:
  [W-37 and W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
  (`gameOrigin` from the same answer);
  [W-104](../specs/wrapper/the-game-owned-hud.md), which holds it;
  [ADR-022](./ADR-022-amounts-to-a-granted-game.md);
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
   grant (RFC-013 decision 39). The backend's proposal (decision 118) is an
   optional `controls` object; today it has no members. This ADR names the
   contract only; its final shape is the backend's.
2. The operator cannot set or override it; nothing of `se.operator/1` or the
   launch carries it.
3. A game's `hello` that declares `controls` is a request; without the grant it
   is answered `controls { granted: false }` and the game plays with the bar.
4. The grant is a necessary condition, not a sufficient one: the Wrapper also
   refuses it on an engine with no per-click activation signal, and withdraws it
   when its check-then-consume self-check fails (RFC-013 decision 97, W-106),
   and the SDK version gate comes first (ADR-026).
5. Until the vendored Play API document carries the field, the kit builds and
   tests against the in-repo fake Play API, from a hand-written type of the
   member (the `previousRound` precedent, W-40a), with a TODO to replace it with
   the generated type (decision 118). A real backend that does not send the
   member grants nothing, since absent means not granted.

## Alternatives considered

- The game declares it alone: a hostile game would grant itself.
- The operator's launch: the operator does not approve games, and a launch
  parameter is easy to forge.
- A list in the Wrapper's build: every new studio would need a Wrapper release.

## Consequences / tradeoffs

- A Play API contract change, owned by the backend; until it lands in the
  vendored document, no real session is granted.
- The grant follows the session, so a change applies at the next redeem.

## References

- [RFC-013](../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md),
  decisions 3, 39, 97, and 118
