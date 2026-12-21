# ADR-024 — The default bar's pills: the gaps over the game

- Status: proposed
- Date: 2026-12-21 (decided by the human on 2026-12-21: the floating default bar
  keeps its pills apart, with the game showing between them, rather than a glass
  band behind the whole row; accepted when a maintainer accepts this ADR)
- Relates to: RFC-005 section 9 (the floating bar's glass as the anti-spoofing
  bound); [W-57](../specs/wrapper/the-single-screen.md) ("The pills");
  [W-104](../specs/wrapper/the-single-screen.md) (the split controller, which
  already leaves gaps); [ADR-022](./ADR-022-the-hello-controller-name.md)

## Context

When the bar floats over a game that draws under it (`inset`), RFC-005 section 9
puts it on one translucent surface over a backdrop dimmed and blurred: the blur
is the anti-spoofing bound, so a game drawing under the bar cannot make its own
text read as the bar's.

The human reshaped the default bar as separate pills (2026-12-18): a ledger
pill, a status pill drawn only while it has a line, a bet pill, and an action
pill. Floating, each pill keeps the bar's glass, but the space between and
around them is the game's, neither dimmed nor blurred. At idle the status pill
is not drawn, so the middle of the row is open too.

A game is untrusted (W-37). In those gaps it can draw what looks like a pill: a
win line, a balance, or a check mark beside the ledger pill.

## Decision

1. Floating, the default bar's pills each keep the bar's glass, dimming, and
   blur; the space between and around them is the game's, undimmed and
   unblurred, and is no hit target.
2. RFC-005 section 9's bound holds for each pill, not for the bar's band. What
   the Wrapper says, it says inside a pill; nothing it shows relies on the space
   between.
3. The Wrapper accepts that a game can draw pill-like pixels in the gaps, as it
   already does for a game that names the split controller (W-104). This
   decision adds no mitigation.
4. A docked bar is unchanged: no game draws under it.

## Consequences

- A game that declares `inset` can draw an imitation of a status pill or a check
  chip in the bar's row. A player who reads it as the Wrapper's could be misled
  about a result or a check. The receipt's popover, the cover states, and the
  verify page are unchanged.
- The bar reads as the human's three-pill design over any game.
- If such imitation is seen, the alternative below restores the bound without
  changing the pills' shapes.

## Alternatives

- **A glass band behind the whole row, the pills drawn on it.** Keeps the bound
  for the bar's whole band. Not chosen: the human preferred the pills standing
  free over the game.
