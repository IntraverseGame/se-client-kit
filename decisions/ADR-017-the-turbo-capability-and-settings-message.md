# ADR-017 — The `turbo` capability and the `settings` message, within `se.controller/1`

- Status: proposed
- Date: 2026-12-08

## Context

The Wrapper offers a turbo toggle, in its control bar, to games that can honour
it, so a game does not have to draw its own and the control is in the same place
in every game. A game must say it can honour it, and the Wrapper must tell the
game the current value. W-38's schema is closed and versioned, and games and
Wrappers deploy independently, so how to carry it is hard to reverse once games
ship it. ADR-014 created the mechanism: an optional `capabilities` array in
`hello`, from a closed list.

Relates to: [ADR-014](./ADR-014-controller-capabilities-and-layout.md) (the
capability mechanism and the fallback);
[W-37 and W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)

## Decision

1. The addition stays on **`se.controller/1`**. ADR-014's closed capability list
   includes `"turbo"`.
2. A game whose accepted `hello` declares `turbo` receives a Wrapper message:
   `{ schema: "se.controller/1", type: "settings", turbo: boolean }` (exactly
   these fields). It is sent after the `hello` is accepted and again only on a
   change (never twice with the same value), and never to a game that did not
   declare `turbo`.
3. The Wrapper shows one **Turbo** switch in its control bar (`role="switch"`,
   `aria-checked`, named "Turbo"), only when the game declared `turbo`, and
   hides it once the game is found incompatible. The default is off. The value
   lives in memory only (W-11, W-12); nothing is stored. Its look follows the
   free-bet switch's track and thumb: off, the track is ringed in the muted
   colour; on, the thumb moves to the end of a track filled in the muted colour,
   the border turns muted, and the bolt is filled (a setting, not a proof, so
   never mint, and never the start control's paper fill). Where the row is tight
   (under 50rem, and from 62rem to 70rem) it is a 2.75rem square, the bolt over
   the track; from 50rem to 62rem and from 70rem, 7.75rem wide with the bolt,
   the label "Turbo", and the track (T-70).
4. **Turbo is a rendering hint.** It never shortens autoplay's `minIntervalMs`
   (the operator's floor stands) and never changes any shell check, signature,
   or Play API call. The Wrapper cannot enforce that a game honours it.
5. Compatibility, message order, and the fallback are ADR-014 decision 3.
6. An unknown capability string is still refused (ADR-014 decision 2), and the
   `settings` message is checked against the closed schema by the Wrapper before
   sending; the value comes from the Wrapper's own toggle, never from a game.
7. The reference game declares `turbo` and honours it as the example: turbo on,
   its transitions last 0 ms; off, 150 ms.

## Consequences

- A Wrapper page hosts one game and keeps the value in memory, so the toggle is
  off at first on every page and the player sets it again after a reload or in
  another game. The gain is one control in a consistent place, not a remembered
  setting.
- W-38's "nothing else of the session goes to the game" gains one more derived
  value the player chose, `turbo`; it is not a secret.
- A game that declares `turbo` and ignores it is that game's bug; the Wrapper
  cannot detect it, and the operator's floor on autoplay is unaffected.
- Persisting the toggle would conflict with W-11 and W-12 and needs its own
  spec.

## References

- [ADR-014](./ADR-014-controller-capabilities-and-layout.md)
- [W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
- [the reference game](../specs/client-kit/the-reference-game.md)
