# ADR-014 — Controller capabilities and `layout`, within `se.controller/1`

- Status: accepted
- Date: 2026-11-30

## Context

The control bar floats over the bottom of the stage. The Wrapper cannot paint
for a cross-origin game, so a game that wants its scene to continue under the
bar must be told how tall the bar is. That needs one optional field in the
game's `hello` and one message from the Wrapper. W-38's schema is closed and
versioned, so a game's `hello` with an unknown field is ignored by an older
Wrapper. Games and Wrappers deploy independently, so how to carry it is hard to
reverse once games ship it.

Relates to: [ADR-017](./ADR-017-the-turbo-capability-and-settings-message.md),
[ADR-018](./ADR-018-the-overlap-capability-and-rounds-message.md),
[ADR-019](./ADR-019-the-reveal-capability-and-revealed-message.md), and
[ADR-020](./ADR-020-the-sound-capability-and-sound-message.md) (the other
capabilities);
[W-37 and W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md),
[W-57](../specs/wrapper/the-single-screen.md)

## Decision

1. The addition stays on **`se.controller/1`**: `hello` gains an optional
   `capabilities`, a non-empty array of distinct strings from a closed list:
   `"inset"` (this ADR), `"turbo"` (ADR-017), `"overlap"` (ADR-018), `"reveal"`
   (ADR-019), and `"sound"` (ADR-020). The Wrapper gains one message for
   `inset`, `{ schema: "se.controller/1", type: "layout", insetBottom }`, sent
   only to a game whose accepted `hello` declared `inset`.
2. An **unknown capability string is refused** (the `hello` fails as any extra
   field does); the list grows only with the spec.
3. **Compatibility runs one way.** An old game on a new Wrapper works. A new
   game on an older Wrapper has its `hello` ignored, so Wrapper releases that
   accept a field ship before any game sends it. A game that declared
   capabilities falls back to a plain `hello`, once, when an expected message
   does not arrive within its own timeout (2 s in the reference game): `layout`
   for `inset`, `settings` for `turbo`, `rounds` for `overlap`, `sound` for
   `sound`. `reveal` has no acknowledgement, so a game that declares it declares
   one of the others too. After the fallback the game defaults only what did not
   arrive: a received `layout` is kept (the bar is still there), a missing one
   is 0, missing settings mean turbo off; it still accepts late messages.
   **Message order** after an accepted `hello`: the snapshot, then `layout` (if
   `inset`), `settings` (if `turbo`), `sound` (if `sound`), then `rounds` (if
   `overlap`, once the shell has its first validated Snapshot).
4. A game without the capability gets a **neutral dark apron**, not a colour the
   game declares.
5. `insetBottom` is derived by the Wrapper from its own layout, an integer of
   CSS pixels, never a game's value.

## Consequences

- W-38's "nothing else of the session goes to the game" gains one derived value,
  the inset, which reveals the bar's height (a minor fingerprinting signal, like
  the frame's own size).
- A game that claims `inset` and draws its interface under the bar is that
  game's bug; the Wrapper cannot detect it.
- A new game on an older Wrapper waits for a `layout` that never comes, then
  falls back: a delay, not a failure.
- A later capability needs a spec change; a breaking change needs
  `se.controller/2` and an ADR that replaces this one.

## References

- [W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
- [the reference game](../specs/client-kit/the-reference-game.md)
