# RFC-004 — A single-screen Wrapper

- Status: archived (accepted). The outcome is in
  [the single screen](../../specs/wrapper/the-single-screen.md) (W-57, W-58),
  W-46 in [the Wrapper spec](../../specs/wrapper.md#accessibility), W-31 and
  W-33 in [rendering](../../specs/wrapper/rendering-from-the-snapshot.md), W-37
  and W-38's hold in
  [the controller boundary](../../specs/wrapper/the-game-iframe-and-the-controller-boundary.md),
  W-55 in [book playback](../../specs/wrapper/book-playback.md), W-49d in
  [operator embedding](../../specs/wrapper/operator-embedding.md), and
  [ADR-010](../../decisions/ADR-010-resize-height-is-a-minimum.md). The specs
  are canonical.

## Problem

The Wrapper read as three pages. At `idle` it showed the bet selector and the
start button with the game frame hidden (W-37). From `active` to `resolving` it
showed a status panel above the frame. At `won`, `lost`, and `canceled` the
frame was hidden again and the result took its place. Each change of status
replaced most of the page, and the height the Wrapper reports to the operator
page (W-49d) changed with it. Players and operators expect one stable screen:
the game visible for the whole session in a fixed box, and one control bar that
changes in place (the bet and "start" when idle, "cash out" while the round
runs, the result and "play again" after it).

The trust model does not need the frame hidden: the frame is sandboxed on its
own origin (W-37), its messages are origin- and schema-checked (W-38), and the
shell refuses every pick until W-26 passes. What hiding did, and what the new
layout must keep by other means, is that **a round never reads as ready before
the shell's checks pass**.

## Proposal (as accepted)

No money control or signature moves out of the shell.

- **The frame stays shown.** The bridge holds back a config round's `active`
  Snapshot until the shell's verdict is `ready`, and the frame is inert under a
  see-through checking scrim. No protocol change.
- **The frame takes input only at `active` with the verdict `ready`**; it is
  inert at `idle`, on results, while checking, and in every blocked state.
  During a playable round, a typed error, the generic error, or a connection
  problem does not make the frame inert; only the blocking states and W-58's
  other conditions do. A game's own controls and narration outside a playable
  round are lost: a game MUST play its reveal and playback with no input.
- **"Game not compatible"** shows the cover and no start control.
- **The Wrapper fills its iframe's viewport**; the stage takes the height the
  bar leaves. The minimum is 320 CSS pixels wide with a 270-pixel stage (both
  provisional); below the minimum height the Wrapper's document scrolls under a
  sticky bar.
- **`resize`** sends the least height the Wrapper needs (the bar's reserved
  height plus the stage's minimum), used by the operator page as a minimum
  (ADR-010).
- **Focus.** When the round the player started becomes ready, the iframe element
  takes the focus once, for that round, if the focus is on the bar's status
  heading or the body. An error that answers the player's own pick in a playable
  round keeps the focus in the frame, announced through the alert (W-46).
- **Labels.** "Cash out" shows the multiplier as a display value; "Place bet" at
  `idle`, "Play again" on a result, the bet selector preset to `defaultBet`.
