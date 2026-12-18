# ADR-027 — Autoplay of config rounds

- Status: accepted (decisions 12 to 15 of
  [RFC-010](../rfcs/archived/RFC-010-play-controls-part-2.md), its Q3 to Q6,
  taken by the human on 2026-12-17)
- Date: 2026-12-17
- Relates to: [RFC-010](../rfcs/archived/RFC-010-play-controls-part-2.md)
  section D (and sections A and B);
  [RFC-013](../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md)
  (decisions 15, 64, and 119, the game's autoplay request);
  [ADR-022](./ADR-022-amounts-to-a-granted-game.md) (the session's autoplay
  counts to a granted game)

## Context

Autoplay today (W-61 of
[the single screen](../specs/wrapper/the-single-screen.md)) plays book rounds
only: each round is one signed start, and the shell signs it inside a run the
player began. A config (`steps`) round needs more: a move at each step and a
cash-out, which the player signs today. W-13 of
[the action key](../specs/wrapper/the-action-key-and-what-may-be-stored.md) lets
the shell sign only on a player action (a move or a cash-out) or the round's one
`PlayerSeedStart`, and never in response to a game message that is not a
validated action request; W-24 of
[signing](../specs/wrapper/signing-start-move-cash-out-and-cancel.md) says the
shell never signs a cash-out on its own. Autoplay of config rounds changes what
the shell signs without a press of the player, so its rules must be fixed before
code ships and games (through RFC-013's SDK) build against them.

## Decision

1. **The strategy set is closed and the Wrapper's.** Per step, the option is
   either one fixed option or an option drawn uniformly from the step's legal
   options with the `RandomSource` injected into the session (like W-83's
   `seedRandom`; `crypto.getRandomValues` by default, a seeded fake in tests;
   never `Math.random`, never the game). The cash-out is at a target step, an
   integer the shell compares with the Snapshot's step. There is no multiplier
   target. Nothing reads the game's state beyond the validated Snapshot, and a
   game supplies no strategy.
2. **The game cannot see or choose the strategy.** It is the player's, chosen in
   the Wrapper's own autoplay panel and held by the shell. The game sees the
   run's moves only as Snapshots, and its `action` messages are not taken while
   a run goes.
3. **A granted game's autoplay request** (RFC-013) opens the Wrapper's own
   autoplay dialog; the strategy (the fixed or random option, the cash-out step)
   is chosen there by the player, never named by the game, and the run starts
   only from that dialog. (The human decided Q5 as Wrapper-defined strategies
   confirmed in the Wrapper's dialog; this wording, that the request names no
   strategy, was chosen under the human's delegation the same day to agree with
   decision 2.)
4. **W-13 and W-24 are amended for the run only.** Inside a run the player
   started from the Wrapper's own control, the shell signs each move and the
   cash-out from the strategy, each checked like a press of the player: W-23's
   legality against the shell's own latest validated Snapshot, and W-15's
   refusal of a step already signed. A step at which the strategy's option is
   not legal stops the run, nothing is signed for it, and the round waits for
   the player. Outside a run nothing changes.
5. **W-61's book-only rule is lifted for config rounds, and every other rule of
   W-61 applies**: the policy from the Snapshot's `context.autoplay` (`counts`,
   `minIntervalMs`, `requireLossLimit`), the loss and win limits on the run's
   net (RFC-010 section B), and every stop rule.

## Alternatives considered

- **A cash-out at a target multiplier.** Rejected: the kit renders from the
  Snapshot and never derives money from a multiplier nor computes one (W-34).
  Comparing a served multiplier would need exact decimal rules (no JS `number`)
  and let the Wrapper act on a value it otherwise only shows.
- **Strategies a game supplies, or a game that drives the picks.** Rejected: the
  shell would sign unattended on the game's say, which W-13 exists to prevent.
- **A separate RFC for config autoplay** (RFC-010 Q1's recommendation).
  Overruled by the human; it is RFC-010 section D, with this ADR.

## Consequences / tradeoffs

- The shell signs moves and cash-outs with no press, but only from a strategy
  the player chose in the Wrapper; a game can neither pick nor read it.
- A player who wants a multiplier stop must translate it to a step; the Wrapper
  may show the Snapshot's values to help, never compute them.
- The random option depends on the injected source; tests stay deterministic.
- RFC-013's `autoplay` command gains no strategy field; for a steps game it
  opens the dialog, where the player picks. Since section D is built in the same
  pull request as RFC-013, a granted steps game's request is taken from the
  start (RFC-013 decision 119, which lifts decision 64's book-only limit).
- The limits stay client-side (RFC-010 decision 2), as for book rounds.
- _(Amended 2026-12-18, RFC-013 decision 133, D.)_ The rollout is guarded by the
  environment configuration's `stepsAutoplay` (a boolean, `false` when absent):
  config (`steps`) rounds offer autoplay only where it is `true`; otherwise
  their policy reads as off, so a steps session offers no autoplay, in the bar
  or the HUD, as before this ADR. An environment turns it on once its operators'
  autoplay policy covers steps games.

## References

- [RFC-010](../rfcs/archived/RFC-010-play-controls-part-2.md), section D and
  decisions 12 to 15
- W-13, W-23, W-24, W-61, W-83 of [the Wrapper spec](../specs/wrapper.md);
  folded into W-61 ("Config rounds"), W-13, and W-24 on 2026-12-17
