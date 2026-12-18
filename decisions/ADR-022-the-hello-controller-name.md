# ADR-022 — The `controller` name in the game's `hello`, within `se.controller/1`

- Status: proposed
- Date: 2026-12-17 (decided by the human on 2026-12-17: the game's `hello`
  carries it, the field is optional, its value is an open string, and the bar is
  hidden until the `hello`; accepted when a maintainer accepts this ADR)
- Relates to: [ADR-014](./ADR-014-controller-capabilities-and-layout.md) (the
  optional `capabilities` of the `hello`, whose decision 1 this extends);
  [W-37 and W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md);
  [W-57 and W-104](../specs/wrapper/the-single-screen.md) (the bar, and the
  vertical controller)

## Context

The Wrapper has one controller: the bar under the game, or floating over its
bottom (W-57). Some games are drawn for a tall view and want the controls at the
side instead, so the game keeps the stage's whole height. More controllers may
follow.

Which controller suits a game is the game's to say, and the one message a game
sends about itself is its `hello`. That schema is closed and versioned, and
games and Wrappers deploy independently, so how the choice is carried is hard to
reverse once games send it.

The bar is drawn before the game's frame has loaded. A choice that arrives with
the `hello` would move a bar the player is already looking at.

## Decision

1. The addition stays on **`se.controller/1`**. The `hello` gains one optional
   field, **`controller`**: a name, a string of 1 to 32 characters from
   `[a-z0-9-]`. A `hello` without it is unchanged.
2. The name is **open, not a closed list** (unlike `capabilities`). A
   well-formed name a Wrapper does not know is **accepted**, and means that
   Wrapper's default controller, the bar of W-57. So a new controller is a new
   name: a game that sends it still plays on a Wrapper released before that
   name. A value that is not a well-formed name fails the whole `hello`, as any
   malformed field does.
3. This Wrapper knows two names (W-104): **`vertical`**, the bar in a side
   column, and **`split`**, two groups at opposite ends of the bottom band.
4. The Wrapper sends the game **no new message** for it. The name chooses a
   controller of the Wrapper's: its layout, and the controls that layout has of
   its own (W-104 names them). No round rule, signature, check, or other message
   differs. A game that declared `inset` is told its band as before (0 beside
   the column; the usual bottom band for split).
5. **The bar is hidden until the `hello` is answered**, for every game: from the
   moment the frame is pointed at the game until the first valid `hello` is
   accepted or found incompatible, and for 5 s at most (provisional, the
   Wrapper's configuration). It is hidden in its box, so no height changes. A
   late `hello` is still taken and moves the bar if it names a known controller.
6. **Compatibility runs one way**, as for a capability (ADR-014): a Wrapper
   older than this field ignores a `hello` that carries it. A game that names a
   controller falls back as it does for a capability, to a plain `hello` without
   the field, when a message it expects has not come in its own time. A game
   that names a controller and declares no capability has no such message to
   wait for, so it SHOULD declare `inset` with it.

## Alternatives considered

- **A capability in the closed list** (`"vertical"` in `capabilities`). An
  unknown capability fails the `hello`, so each new controller would break games
  on every Wrapper released before it. The human asked for a string that can be
  extended.
- **The operator's choice in the Wrapper's URL** (a query parameter). Known
  before the first paint, with no wait; built first, then dropped by the human
  for the `hello`. It also made the Wrapper read its query string, which W-1
  keeps unread.
- **The operator's `hello`** (`se.operator/1`). That protocol is frozen and its
  rule is that nothing the operator sends changes what the Wrapper shows; the
  handshake is optional where the browser proves the parent (ADR-011).
- **Show the bar at once and move it on the `hello`.** No wait, but the bar
  jumps from under the game to its side while the player looks at it.

## Consequences / tradeoffs

- Every game's bar shows a little later: when its `hello` is answered. A game
  that never says `hello` has no bar for 5 s. The status is still announced, and
  the alert line still shows, while the bar is hidden.
- A slow game, whose `hello` comes after the 5 s and names `vertical`, moves a
  bar that is already shown, once.
- An open name means a typo in a game (`verticle`) is not refused: the game
  plays with the default bar. The reference for a game's author is the list of
  names in W-104.
- A game can now choose where the Wrapper's money controls stand, between the
  layouts the Wrapper has. Each is the Wrapper's own, outside the frame; the
  game still draws none of them and gets no new input.
- The shell's `HelloMessage` has an optional `controller`, and its
  `onCapabilities` callback a second argument: an addition to a published
  package's API.

## References

- [The vertical controller](../specs/wrapper/the-single-screen.md#the-vertical-controller)
  (W-104)
- [The game iframe and the controller boundary](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
  (W-38, the `hello`)
