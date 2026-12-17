# ADR-014 — Controller capabilities and `layout`, within `se.controller/1`

- Status: accepted (decisions 1 and 3 extended by
  [ADR-017](./ADR-017-the-turbo-capability-and-settings-message.md), accepted:
  the closed list gains `"turbo"`, and the fallback covers any expected message;
  by [ADR-018](./ADR-018-the-overlap-capability-and-rounds-message.md),
  accepted: the closed list gains `"overlap"`, acknowledged by `rounds`; by
  [ADR-019](./ADR-019-the-reveal-capability-and-revealed-message.md), accepted:
  the closed list gains `"reveal"`, which has no acknowledgement, so a game that
  declares it declares `inset`, `turbo`, or `overlap` too for decision 3's
  fallback; and by
  [ADR-020](./ADR-020-the-sound-capability-and-sound-message.md), proposed: the
  closed list gains `"sound"`, acknowledged by `sound`)
- Date: 2026-11-30 (decided as RFC-005 Q6 by the human on 2026-11-30)
- Relates to: [RFC-005](../rfcs/archived/RFC-005-control-bar-v2.md) (the control
  bar, version 2, section 1 and Q6),
  [W-37 and W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md),
  [W-57](../specs/wrapper/the-single-screen.md)

## Context

The control bar, version 2 floats over the bottom of the stage. The Wrapper
cannot paint for a cross-origin game, so a game that wants its scene to continue
under the bar must be told how tall the bar is. That needs one optional field in
the game's `hello` and one message from the Wrapper. W-38's schema is closed and
versioned, so a game's `hello` with an unknown field is ignored by an older
Wrapper. Games and Wrappers deploy independently, so the choice of how to carry
it is hard to reverse once games ship it.

## Decision

1. The addition stays on **`se.controller/1`**: `hello` gains an optional
   `capabilities`, a non-empty array of distinct strings from a closed list
   (today `"inset"`), and the Wrapper gains one message,
   `{ schema: "se.controller/1", type: "layout", insetBottom }`, sent only to a
   game whose accepted `hello` declared `inset`.
2. An **unknown capability string is refused** (the `hello` fails as any extra
   field does); the list grows only with the spec.
3. **Compatibility runs one way.** An old game on a new Wrapper works. A new
   game on an older Wrapper has its `hello` ignored, so Wrapper releases that
   accept the field ship before any game sends it, and a game falls back to a
   plain `hello` only when no `layout` arrives within its own timeout.
4. A game without the capability gets a **neutral dark apron**, not a colour the
   game declares.
5. `insetBottom` is derived by the Wrapper from its own layout, an integer of
   CSS pixels, never a game's value.

## Alternatives considered

- `se.controller/2`: a game could offer both versions, but it costs a second
  schema and a negotiation for one optional field. Rejected for now.
- Its own RFC and ADR, apart from the bar: delays a feature the bar needs.
- Ignoring unknown capabilities: a typo would silently drop a capability.
- A game-declared apron colour: another value from an untrusted game.

## Consequences / tradeoffs

- W-38's "nothing else of the session goes to the game" gains one derived value,
  the inset, which reveals the bar's height (a minor fingerprinting signal, like
  the frame's own size).
- A game that claims `inset` and draws its interface under the bar is that
  game's bug; the Wrapper cannot detect it.
- A new game on an older Wrapper waits for a `layout` that never comes, then
  falls back: a delay, not a failure.
- A later capability needs a spec change; a breaking change needs
  `se.controller/2` and a superseding ADR.

## References

- [RFC-005](../rfcs/archived/RFC-005-control-bar-v2.md), section 1 and Q6
- [W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
- [the reference game](../specs/client-kit/the-reference-game.md)
