# ADR-020 — The `sound` capability and the `sound` message, within `se.controller/1`

- Status: proposed
- Date: 2026-12-15

## Context

A game in the Wrapper's frame cannot reliably sound: the frame has no `allow`
attribute and never gets a press of its own, so the browser blocks its audio.
Where a game does sound, the player has no control in the Wrapper to silence it.
W-38's schema is closed and versioned, and games and Wrappers deploy
independently, so how sound is carried is hard to reverse once games ship it.

Relates to: [ADR-014](./ADR-014-controller-capabilities-and-layout.md) (the
capability mechanism, message order, and fallback);
[W-37 and W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md);
[W-57 and W-58](../specs/wrapper/the-single-screen.md) (the menu, and when the
frame takes input); [operator embedding](../specs/wrapper/operator-embedding.md)
(the operator's iframe)

## Decision

1. The addition stays on **`se.controller/1`**. ADR-014's closed capability list
   includes `"sound"`.
2. One new message type, **`sound`**, with exactly the fields `schema`, `type`,
   and `on` (a boolean), in both directions, only between the Wrapper and a game
   whose accepted `hello` declared `sound`:
   - **Wrapper to game:** whether the game may sound now: the player's choice
     **and** the Wrapper's page being visible. Sent after the accepted `hello`
     (order: ADR-014 decision 3), and on every change, never twice in a row with
     the same value except as an answer.
   - **Game to Wrapper:** the player pressed the game's own sound button. The
     shell's bridge checks it against the schema and the declared capability and
     hands it to the Wrapper through a callback; the bridge knows no round
     (W-38). The Wrapper accepts it only while W-58 leaves the frame without
     `inert`; an accepted request sets the player's choice to the request's `on`
     value and is always answered, through a bridge method, with a `sound`
     message carrying the result. A refused request gets no answer, so a game
     changes its own button only on a `sound` it receives, never on the press.
3. The Wrapper's control is a **"Sound" switch in the bar's menu** (W-57), only
   for a game that declared `sound`. The choice starts **on** at every page load
   and lives in memory only (W-11, W-12).
4. The game frame gets **`allow="autoplay"`** at mount, for every game, so a
   press on the Wrapper's controls lets the game start its audio. An operator
   that embeds the Wrapper from another origin sets `allow="autoplay"` on its
   own iframe too, because `autoplay`'s default allowlist is `'self'` and the
   Wrapper can delegate only what it was given (operator embedding).
5. **Compatibility** is ADR-014 decision 3: no `sound` within the game's
   timeout, a plain `hello` once, and the game keeps its own sound control and
   default.
6. Sound is a request to a cooperating game: the Wrapper cannot enforce silence,
   and no shell check, signature, or Play API call depends on it.

`allow="autoplay"` is set for every game, not only one whose `hello` declared
`sound`: the browser reads a frame's `allow` when the frame navigates, and the
`hello` comes from the page that navigation loads, so the Wrapper cannot know
the capability in time; changing `allow` later takes effect only at the next
navigation. A game that has not opted in gains audio without a press of its own
and no Wrapper control to silence it, accepted above.

## Consequences

- Every game frame may start audio without a press of its own; the sandbox is
  unchanged and nothing else is granted.
- A game that ignores `on: false` is that game's bug; muting the tab stays the
  player's sure way.
- A book game's own button can never ask (its frame never takes input); the menu
  is its only control.
- A new game on an older Wrapper waits for a `sound` that never comes, then
  falls back and keeps its own control: a delay, not a failure.
- W-38's "nothing else of the session goes to the game" gains one more derived
  value, "audible now" (the player's switch and the page's visibility); it is
  not a secret, and the game could read the visibility itself.
- Sound in an operator's page needs the operator's iframe to delegate
  `autoplay`; an operator that does not gets a silent game, not a failure.

## References

- [ADR-014](./ADR-014-controller-capabilities-and-layout.md)
- [W-37, W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md),
  [W-57, W-58](../specs/wrapper/the-single-screen.md)
- [Operator embedding](../specs/wrapper/operator-embedding.md)
