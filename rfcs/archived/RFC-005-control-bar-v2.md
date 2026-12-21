# RFC-005 — The control bar, version 2

- Status: archived (accepted). The outcome is in
  [the single screen](../../specs/wrapper/the-single-screen.md) (W-57, W-59 to
  W-61), W-31 in
  [rendering](../../specs/wrapper/rendering-from-the-snapshot.md), W-38 to W-40
  in
  [the controller boundary](../../specs/wrapper/the-game-iframe-and-the-controller-boundary.md),
  W-48 in [the Wrapper spec](../../specs/wrapper.md), the
  [configuration](../../specs/wrapper.md#configuration), and
  [ADR-014](../../decisions/ADR-014-controller-capabilities-and-layout.md). The
  specs are canonical.

## Problem

The bar read as a generic form: a plain panel, a row of bet chips, and a plain
start button. Players of embedded games expect a compact, dark bar under the
game with the balance, a bet stepper, and one clear primary action. The bar also
hid what makes this product different: every config round is checked in the
player's browser before it can be played (W-26), and the player's key never
leaves the tab, but the player saw none of that until a check failed.

## Proposal (as accepted)

A new look and five new parts for the control bar. It changes no signature and
no check of the shell; the bet selector is a stepper over the same served
options, and autoplay is a new way of sending W-22's starts, each under the same
rules as a start the player presses.

- **One dark theme, system fonts, a glass bar.** The bar never covers the game,
  and the game extends behind it: the game draws its scene under the bar and
  keeps its interface above it, told how tall the bar is by the `inset`
  capability (ADR-014). A game without it gets a neutral dark apron. The start
  control is 44 px tall like every other control, keeps one width in every
  state, and has no icon at rest.
- **The bet stepper** moves over the served options only, with no computed
  balance change; plus and MAX stop at the highest affordable option.
- **A receipt** shows the shell's checks as they happen (only verdicts the shell
  already reaches) and replaces the fairness chip and the round line (W-59).
- **A state edge** shows the round's state (W-60).
- **The start label** stays "Place bet" / "Play again" for every game.
- **Autoplay** (W-61): a switch per deployment, a hard stop when the page is
  hidden, `minIntervalMs` as the operator's floor, and the run lives in the
  shell.
- **The menu** holds the session's time and rounds, the lobby and the deposit
  (W-49e, W-49f).
- **Turbo** was left to games here; ADR-017 later added a Wrapper toggle.
- **The Wrapper's size budget** is raised for the bar.
