# ADR-024 — The default bar's pills: the gaps over the game

- Status: accepted
- Date: 2026-12-21

## Context

When the bar floats over a game that draws under it (`inset`), it sits on a
translucent surface over a dimmed and blurred backdrop: the blur is the
anti-spoofing bound, so a game drawing under the bar cannot make its own text
read as the bar's.

The default bar is drawn as separate pills: a ledger pill, a status pill drawn
only while it has a line, a bet pill, and an action pill. Floating, each pill
keeps the bar's glass, but the space between and around them is the game's,
neither dimmed nor blurred. At idle the status pill is not drawn, so the middle
of the row is open too.

A game is untrusted (W-37). In those gaps it can draw what looks like a pill: a
win line, a balance, or a check mark beside the ledger pill.

Relates to: [W-57](../specs/wrapper/the-single-screen.md) ("The pills");
[W-104](../specs/wrapper/the-single-screen.md) (the split controller, which
already leaves gaps); [ADR-022](./ADR-022-the-hello-controller-name.md)

## Decision

1. Floating, the default bar's pills each keep the bar's glass, dimming, and
   blur; the space between and around them is the game's, undimmed and
   unblurred, and is no hit target.
2. The anti-spoofing bound holds for each pill, not for the bar's band. What the
   Wrapper says, it says inside a pill; nothing it shows relies on the space
   between.
3. The Wrapper accepts that a game can draw pill-like pixels in the gaps, as it
   does for a game that names the split controller (W-104). This decision adds
   no mitigation.
4. The bound holds unchanged for every other surface the Wrapper draws.
5. A docked bar has the same pills; no game draws under it.

## Consequences

- A game that declares `inset` can draw an imitation of a status pill or a check
  chip in the bar's row. A player who reads it as the Wrapper's could be misled
  about a result or a check. The receipt shows its check state by its mark alone
  in the pills, so a shield with a check drawn in a gap beside the ledger pill
  has no words to tell it from the real one. The receipt's popover, the cover
  states, and the verify page are unchanged.
- If such imitation is seen, a glass band behind the whole row, the pills drawn
  on it, restores the bound without changing the pills' shapes.
