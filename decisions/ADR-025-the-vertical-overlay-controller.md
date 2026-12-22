# ADR-025 — The `vertical-overlay` controller: the column over the game

- Status: proposed
- Date: 2026-12-22

## Context

The `vertical` controller (ADR-022, W-104) stands the bar in a column beside the
game: the stage is what the column leaves of the page's width. Some games are
drawn for the page's whole width, with their playfield in the middle and scenery
at the sides, and still want the column's controls, its number of rounds
(ADR-023) among them. Beside the column such a game is drawn narrower than it
needs; under the default bar it loses the number of rounds.

The `layout` message (ADR-014, W-38) tells a game that draws under the bar one
value, `insetBottom`: the height of a band across the whole width of the frame's
bottom. It has no way to name a region at one side.

Relates to: [ADR-014](./ADR-014-controller-capabilities-and-layout.md) (the
`inset` capability and `layout`);
[ADR-022](./ADR-022-the-hello-controller-name.md) (the controller name);
[ADR-023](./ADR-023-the-hello-multi-bet.md) (the number of rounds);
[ADR-024](./ADR-024-the-pills-gaps-over-the-game.md) (the bound over the game);
[W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md);
[W-104](../specs/wrapper/the-single-screen.md#the-vertical-controller)

## Decision

1. The Wrapper knows a third controller name, **`vertical-overlay`**, on
   `se.controller/1`: no field, capability, or message is added.
2. It is **opt-in through `inset`**. A game that names it and declares `inset`
   gets the vertical controller's controls, the number of rounds among them,
   over a stage as wide as the page. A game that names it without `inset` gets
   `vertical`, as if it had named that.
3. From 68rem, at an aspect ratio of 4:3 or wider, the column **floats** on the
   floating bar's glass at the bottom left of the stage, set in by the bar's
   gap, when floating leaves at least the stage's minimum (and 200 CSS pixels)
   of the game above the column's height and both its gaps. Otherwise, from
   62rem, it **docks** under the stage, at the column's width. Under 62rem the
   name changes nothing, as for `vertical`.
4. **No lateral inset is reported.** `insetBottom` keeps its meaning, the
   full-width band at the frame's bottom; the column covers no such band, so the
   game is told `insetBottom: 0`, floating or docked.
5. **The game keeps its interactive content clear of the left column**: the
   region at the frame's inline start, the column's width (21.25rem) and its
   gap, up from the bottom by the column's height and its gap. It draws only
   scenery there, as under a floating bar.
6. The column is one surface of the Wrapper's, on glass: the bound over the game
   holds for it as for the floating bar (ADR-024).

## Consequences

- A game drawn for the page's width keeps the number of rounds and the column's
  controls without being drawn narrower.
- The Wrapper tells the game nothing about where the column is. A game that
  draws a control under it cannot learn so from a message; the rule in decision
  5 is the game's to keep, and its author checks it at the widths of decision 3.
- The column's height follows its controls (Auto adds the run's settings), so a
  game keeps clear of the column's tallest state, not its height at rest.
- A later need for a side region told to the game is a new `layout` field, a
  change to `se.controller/1` under ADR-014, not a change to this name.
