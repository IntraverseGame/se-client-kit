# ADR-019 — The `reveal` capability and the `revealed` message, within `se.controller/1`

- Status: accepted (a straight decision by the TPO on 2026-12-15, with no RFC:
  the Wrapper holds a result until the game releases it, with a 10 s deadline,
  and the release may name a round, to cover rounds in flight together; it
  records and extends the hold of one round with a 10 s cap that the human
  decided on 2026-12-11, W-38 and W-101)
- Date: 2026-12-15
- Relates to: [ADR-014](./ADR-014-controller-capabilities-and-layout.md) (whose
  decisions 1 and 3 it extends);
  [ADR-017](./ADR-017-the-turbo-capability-and-settings-message.md);
  [ADR-018](./ADR-018-the-overlap-capability-and-rounds-message.md) (overlapping
  book rounds);
  [W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md);
  [W-101](../specs/wrapper/the-single-screen.md);
  [W-61](../specs/wrapper/the-single-screen.md) (autoplay)

## Context

A game plays its own reveal of a result: a draw played back, a card turned, a
multiplier counted up. The Wrapper's bar shows the result, the payout, and the
new balance as soon as it has the Snapshot, so it can give the outcome away
before the game shows it. Only the game knows when its reveal is done. The bar
must not wait forever on a game that never says so, and a game given results of
several rounds in flight together (ADR-018's `overlap`) reveals each one in
turn. W-38's schema is closed and versioned, and games and Wrappers deploy
independently, so the opt-in is carried the way ADR-014 set up and ADR-017 and
ADR-018 used: a capability in `hello`.

## Decision

1. The addition stays on **`se.controller/1`**. The closed capability list grows
   by `"reveal"`: it becomes `["inset", "turbo", "overlap", "reveal"]`. The
   list's rules are unchanged.
2. **The hold.** When the Wrapper sends a game that declared `reveal` a Snapshot
   whose `status` is `won`, `lost`, or `canceled` and that carries a `roundId`,
   it holds that round's result in its bar: once per round, never for the
   Snapshot that answers the `hello` (the game did not see that round play), nor
   again for a later copy of that round. While a round is held and its result is
   the one the bar shows, the bar reads "Revealing", with no result, no payout,
   and no balance (W-101).
3. **The release.** A game ends a hold with a new game message:
   `{ schema: "se.controller/1", type: "revealed", roundId? }`. With `roundId`
   (the Snapshot schema's `RoundId`, a lowercase UUIDv7), that round's hold
   ends; a `roundId` that names no held round is ignored. Without it, every
   round the Wrapper holds is released. No other field is allowed, and a
   `revealed` from a game whose accepted `hello` did not declare `reveal` is
   ignored.
4. **The deadline.** Each held round has its own deadline: 10 s
   (`REVEAL_HOLD_CAP_MS`) on the session's clock from when its hold began. At
   the deadline its hold ends whatever the game does, so a game that never says
   `revealed` delays the bar by at most 10 s per round.
5. **Rounds in flight together.** Several rounds may be held at once, each to
   its own deadline and its own release. For a game that also declared
   `overlap`, a later round's result does not end an earlier round's hold: such
   a game names each round it releases, or releases them all. For a game that
   did not declare `overlap` (one round at a time), a Snapshot of another round
   sent to it ends every earlier hold.
6. **What else ends a hold.** The bridge's close and an incompatible game; once
   the game is incompatible, the Wrapper also shows a result from a start's
   answer again (W-86), as for a game without `reveal`. A blocking state is not
   held: it shows at once over a held result.
7. **The hold is a courtesy, never a gate.** The round's checks (W-84, W-87),
   its money, the evidence (W-85), a place of the depth (ADR-018), and W-38's
   hold of an `active` Snapshot neither wait on it nor change for it. For a
   one-round-at-a-time game, the next bet stays in place but busy while the
   shown result is held, and a run of autoplay sends its next start only once
   its own round's hold ended (W-61); with `overlap`, the next bet stays open.
   For a `reveal` game the bar shows no book round's result from its start's
   answer (W-86): it waits for the Snapshot the game is sent.
8. **Compatibility runs one way**, as in ADR-014, ADR-017, and ADR-018: a game
   without `reveal` is unaffected. `reveal` has no acknowledgement message of
   its own, so a game that declares it on an older Wrapper would get no answer:
   it declares `inset`, `turbo`, or `overlap` beside it, whose acknowledgement
   drives ADR-014 decision 3's fallback.
9. The reference game declares `reveal` and shows how: it says `revealed` with
   each round's id after that round's motion (150 ms, none with turbo on), one
   round never cancelling another's.

## Alternatives considered

- An RFC first: not taken; the TPO decided it directly.
- `roundId` required on every `revealed`: a game that reveals one round at a
  time, or reveals everything at once, would have to track ids it does not
  otherwise need. Optional, with "none means all", covers both.
- One hold at a time, a later round replacing it: breaks with `overlap`, whose
  rounds' results come back to back; the earlier result would show before the
  game revealed it.
- One deadline for all held rounds: a stream of results would keep extending or
  cutting short each other's wait; a deadline per round bounds each.
- No deadline: a game that crashes or never says `revealed` would freeze the bar
  and a run of autoplay.
- Holding the money or a check on the game's word: the game is not trusted; the
  hold changes only what the bar shows and when.

## Consequences / tradeoffs

- A `reveal` game shows its result up to 10 s before the bar does, never after.
- A `reveal` game sees no early result from the start's answer in the bar; the
  result shows once the read lands and the game releases it.
- For a game with `overlap`, a run of results each waits on its own deadline: a
  game that reveals them one after another must release each in time, or the
  later ones show at their deadline.
- A later capability needs a spec change; a breaking change needs
  `se.controller/2` and a superseding ADR.

## References

- [W-38, the controller boundary](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
- [W-101, the single screen](../specs/wrapper/the-single-screen.md)
- [The shell package spec](../specs/client-kit/the-shell-package.md)
- [The reference game](../specs/client-kit/the-reference-game.md)
