# ADR-018 — The `overlap` capability and the `rounds` message, within `se.controller/1`

- Status: accepted (by the human, 2026-12-17, with RFC-011; the message order
  extended by [ADR-020](./ADR-020-the-sound-capability-and-sound-message.md),
  proposed: `sound` comes after `settings` and before `rounds`)
- Date: 2026-12-11 (proposed with RFC-011; the opt-in by a game capability, its
  name `overlap`, the `rounds` message with `depth`, and the fixed depth of 8
  were decided by the human on 2026-12-11; when `rounds` is sent and the depth's
  fail-safe value (decision 3), and the move-on promise (decision 2), were added
  by the human on 2026-12-14, after review; accepted by the human on 2026-12-17)
- Relates to: [RFC-011](../rfcs/archived/RFC-011-overlapping-book-rounds.md)
  (overlapping book rounds);
  [ADR-014](./ADR-014-controller-capabilities-and-layout.md) (whose decisions 1
  and 3 it extends);
  [ADR-017](./ADR-017-the-turbo-capability-and-settings-message.md) (whose
  decision 5 it extends);
  [W-37 and W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md);
  [W-55](../specs/wrapper/book-playback.md)

## Context

RFC-011 lets a player bet on a book game while earlier rounds of the page are
still between their bet and their result, and lets those bets go in parallel. A
game is then given the results of several rounds close together, the result of a
round it was never shown starting, and rounds whose Snapshots do not rise in
`version` from one round to the next. Not every game can show that, and the game
team decides which games play this way, so the game must say so. W-38's schema
is closed and versioned, and games and Wrappers deploy independently, so how the
opt-in is carried is hard to reverse once games ship it. ADR-014 created the
mechanism (an optional `capabilities` array in `hello`, from a closed list) and
ADR-017 used it a second time.

## Decision

1. The addition stays on **`se.controller/1`**. The closed capability list grows
   by `"overlap"`: it was `["inset", "turbo"]` and becomes
   `["inset", "turbo", "overlap"]`. The list's rules are unchanged: no repeats,
   from the closed list.
2. **What a game promises by declaring `overlap`.** It can be given the result
   of a round with no `starting` copy of that round before it, and the result of
   one round right after another's. It keys its playback by `roundId`: a second
   result of a round it has played is not played again. It compares `version`
   only between copies of one round, never across rounds. It moves on when it is
   given a later round's copy: a round that ended for the page with no result to
   give (RFC-011 section G, a round that ended at its receipt) gets no result
   copy, and the next round's latest copy follows (added 2026-12-14). These
   promises hold from the `hello` that declared `overlap` for the life of the
   page, whatever the game sends after it: the Wrapper counts only the first
   valid `hello` (W-38), so a later plain `hello` changes nothing on the
   Wrapper's side.
3. A game whose accepted `hello` declares `overlap` receives a new Wrapper
   message: `{ schema: "se.controller/1", type: "rounds", depth }` (exactly
   these fields). `depth` is an integer, at least 1: the most rounds the page
   keeps in flight. It is 8 for a session of book rounds (RFC-011 section C, the
   kit's own bound) and 1 for any other session. It is also 1, failing safe,
   when the embedder's evidence store has no `setOpenRounds`: that store cannot
   protect every round's record (RFC-011 decision 18, added 2026-12-14). This is
   decided once, from the store the session was given, and is not learned from
   the engine. The session's presentation comes from its first validated
   Snapshot (W-53), so `rounds` is sent once, as soon as both hold: the game's
   `hello` declaring `overlap` was accepted, and the shell has its first
   validated Snapshot. It does not wait for a `snapshot` message: W-38 lets the
   Wrapper withhold one, and a game that declared `overlap` must not fall back
   for that (amended 2026-12-14; it was tied to the first `snapshot` message).
   The depth does not change on a page. It is never sent to a game that did not
   declare `overlap`.
4. **What the game is given changes only for a game that declared it** (RFC-011
   section G): each round's result as a `snapshot` message whose `draw` comes
   from the validated answer of the round's start, in bet order, one round at a
   time. The bridge ignores a copy whose `version` is lower than the last one
   given of the same round; across rounds the order is the order in which the
   game is sent them. A game that did not declare `overlap` is given what it is
   given today, under W-38's rule as it stands.
5. **The capability is not a permission.** The shell alone decides when a bet
   may go (RFC-011 section B), and declaring `overlap` weakens no check, changes
   no signature, and changes no Play API call. A game cannot start a round: the
   bet stays the Wrapper's control (W-37).
6. **Compatibility runs one way**, as in ADR-014 and ADR-017: an old game on a
   new Wrapper works; a new game on an older Wrapper has its `hello` ignored, so
   Wrapper releases that accept `overlap` ship before any game sends it.
   - **Message order** after an accepted `hello`: the snapshot, if one is given,
     then `layout` (if `inset` was declared), then `settings` (if `turbo` was
     declared), then `rounds` (if `overlap` was declared and the shell has its
     first validated Snapshot). When the shell has no validated Snapshot yet,
     `layout` and `settings` go at once, as today, and `rounds` goes as soon as
     the first one is validated, whether or not a `snapshot` message goes with
     it (decision 3).
   - **Fallback**, extending ADR-017 decision 5: `rounds` is the message a game
     that declared `overlap` expects. If it does not arrive within the game's
     own timeout, the game sends a plain `hello`, once. An older Wrapper, which
     does not know `overlap`, then treats the game as one without the
     capability: one round at a time, from the Snapshot. A Wrapper that accepted
     `overlap` counts only the first valid `hello`, so the plain one revokes
     nothing there: it keeps sending per-round copies, and a late `rounds` is
     still taken, as a late `settings` is (ADR-017 decision 5). A game that
     declared `overlap` therefore keeps decision 2's promises after a fallback
     (keyed by `roundId`, `version` compared within a round), and the fallback
     never promises it one round at a time.
7. An unknown capability string is still refused (ADR-014 decision 2). The
   `rounds` message is checked against the closed schema before it is sent, and
   its value comes from the shell, never from a game.
8. The reference game declares `overlap` and shows how: it keys its playback by
   `roundId` and plays results back to back.

## Alternatives considered

- `se.controller/2`: a second schema and a negotiation for one capability.
  Rejected, as in ADR-014 and ADR-017.
- No capability, every book game overlaps: a game is given back-to-back results
  whether or not it can show them. Rejected by the human (RFC-011, decision 3).
- A capability with no message: a game that declares only `overlap` on an older
  Wrapper gets no answer and has nothing whose absence tells it to fall back (a
  missing `snapshot` is never the signal, W-38). Rejected by the human (RFC-011,
  Q1).
- A message that only confirms, with no depth: it acknowledges as well, but the
  depth is the one value a game can use (the most places the page keeps taken; a
  place is released when the bar shows a result, without waiting for the game's
  playback, so it does not bound how many results wait to play). Rejected by the
  human (RFC-011, Q1).
- Acknowledging through `settings`: its shape is exact (`turbo` only), so a new
  field would fail a game that checks the closed schema.
- Keeping one `version` order over everything the game is sent: bets go in
  parallel, so an earlier round may carry a higher `version` than a later one,
  and the game would be given rounds out of bet order or have copies dropped.
- A new message type for a result, in place of a `snapshot` copy: a second way
  to deliver a round, and every game would have to read both.

## Consequences / tradeoffs

- The game is shown a draw that comes from the start's answer. The receipt of
  that answer is signed; its `draw` is not, and for an overlapped round no check
  on the page compares it with a Snapshot (RFC-011 section H).
- `depth` is the kit's bound, not the engine's limit for the game's version: a
  game is not told that limit, and the engine may refuse a bet below the depth.
- For a game that declared `overlap`, `version` no longer orders everything it
  is sent. A game that compares it across rounds drops rounds; that is the
  game's bug, and the Wrapper cannot detect it.
- A round that is stuck before its result holds later rounds' copies from the
  game until it ends for the page. RFC-011 bounds that end: with no commitment,
  at the later of 30 s after its answer and the moment a later round is held
  (section B); with no receipt, at its start deadline; with a receipt and no
  valid result, at its receipt, or when it stops being the newest (section D,
  decided 2026-12-14). The next round's copies then follow.
- A game that declares `overlap` and replays a round it has played is that
  game's bug; the Wrapper cannot detect it.
- A new game on an older Wrapper waits for a `rounds` that never comes, then
  falls back: a delay, not a failure.
- A later capability needs a spec change; a breaking change needs
  `se.controller/2` and a superseding ADR.

## References

- [RFC-011](../rfcs/archived/RFC-011-overlapping-book-rounds.md), sections A, C,
  and G
- [ADR-014](./ADR-014-controller-capabilities-and-layout.md)
- [ADR-017](./ADR-017-the-turbo-capability-and-settings-message.md)
- [W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
- [the reference game](../specs/client-kit/the-reference-game.md)
