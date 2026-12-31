# ADR-018 — The `overlap` capability and the `rounds` message, within `se.controller/1`

- Status: proposed
- Date: 2026-12-11

## Context

A player can bet on a book game while earlier rounds of the page are still
between their bet and their result, and those bets go in parallel. A game is
then given the results of several rounds close together, the result of a round
it was never shown starting, and rounds whose Snapshots do not rise in `version`
from one round to the next. Not every game can show that, and the game team
decides which games play this way, so the game must say so. W-38's schema is
closed and versioned, and games and Wrappers deploy independently, so how the
opt-in is carried is hard to reverse once games ship it.

Relates to: [ADR-014](./ADR-014-controller-capabilities-and-layout.md) (the
capability mechanism and the fallback);
[ADR-017](./ADR-017-the-turbo-capability-and-settings-message.md);
[overlapping book rounds](../specs/wrapper/overlapping-book-rounds.md);
[W-37 and W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md);
[W-55](../specs/wrapper/book-playback.md)

## Decision

1. The addition stays on **`se.controller/1`**. ADR-014's closed capability list
   includes `"overlap"`.
2. **What a game promises by declaring `overlap`.** It can be given the result
   of a round with no `starting` copy of that round before it, and the result of
   one round right after another's. It keys its playback by `roundId`: a second
   result of a round it has played is not played again. It compares `version`
   only between copies of one round, never across rounds. It moves on when it is
   given a later round's copy: a round that ended for the page with no result to
   give (one that ended at its receipt) gets no result copy, and the next
   round's latest copy follows. These promises hold from the `hello` that
   declared `overlap` for the life of the page, whatever the game sends after
   it: the Wrapper counts only the first valid `hello` (W-38), so a later plain
   `hello` changes nothing on the Wrapper's side. A game that does not declare
   `overlap` makes no such promise, so the Wrapper does not send it a later copy
   that only confirms what a start's answer gave: the same round, status, and
   step (W-86).
3. A game whose accepted `hello` declares `overlap` receives a Wrapper message:
   `{ schema: "se.controller/1", type: "rounds", depth }` (exactly these
   fields). `depth` is an integer, at least 1: the most rounds the page keeps in
   flight. It is 8 for a session of book rounds (the kit's own bound) and 1 for
   any other session. It is also 1, failing safe, when the embedder's evidence
   store has no `setOpenRounds`: that store cannot protect every round's record.
   This is decided once, from the store the session was given, and is not
   learned from the engine. The session's presentation comes from its first
   validated Snapshot (W-53), so `rounds` is sent once, as soon as both hold:
   the game's `hello` declaring `overlap` was accepted, and the shell has its
   first validated Snapshot. It does not wait for a `snapshot` message: W-38
   lets the Wrapper withhold one, and a game that declared `overlap` must not
   fall back for that. The depth does not change on a page. It is never sent to
   a game that did not declare `overlap`.
4. **What the game is given changes only for a game that declared it**: each
   round's result as a `snapshot` message whose `draw` comes from the validated
   answer of the round's start, in bet order, one round at a time. The bridge
   ignores a copy whose `version` is lower than the last one given of the same
   round; across rounds the order is the order in which the game is sent them. A
   game that did not declare `overlap` is given what it is given under W-38's
   rule as it stands.
5. **The capability is not a permission.** The shell alone decides when a bet
   may go, and declaring `overlap` weakens no check, changes no signature, and
   changes no Play API call. A game cannot start a round: the bet stays the
   Wrapper's control (W-37).
6. **Compatibility** is ADR-014 decision 3. `rounds` is the message a game that
   declared `overlap` expects. If it does not arrive within the game's own
   timeout, the game sends a plain `hello`, once. An older Wrapper, which does
   not know `overlap`, then treats the game as one without the capability: one
   round at a time, from the Snapshot. A Wrapper that accepted `overlap` counts
   only the first valid `hello`, so the plain one revokes nothing there: it
   keeps sending per-round copies, and a late `rounds` is still taken, as a late
   `settings` is. A game that declared `overlap` therefore keeps decision 2's
   promises after a fallback (keyed by `roundId`, `version` compared within a
   round), and the fallback never promises it one round at a time.
7. An unknown capability string is still refused (ADR-014 decision 2). The
   `rounds` message is checked against the closed schema before it is sent, and
   its value comes from the shell, never from a game.
8. The reference game declares `overlap` and shows how: it keys its playback by
   `roundId` and plays results back to back.

## Consequences

- The game is shown a draw that comes from the start's answer. The receipt of
  that answer is signed; its `draw` is not, and for an overlapped round no check
  on the page compares it with a Snapshot.
- `depth` is the kit's bound, not the engine's limit for the game's version: a
  game is not told that limit, and the engine may refuse a bet below the depth.
- For a game that declared `overlap`, `version` no longer orders everything it
  is sent. A game that compares it across rounds drops rounds; that is the
  game's bug, and the Wrapper cannot detect it. Likewise a game that replays a
  round it has played.
- A round that is stuck before its result holds later rounds' copies from the
  game until it ends for the page; the bounds on that end are in
  [overlapping book rounds](../specs/wrapper/overlapping-book-rounds.md).
- A new game on an older Wrapper waits for a `rounds` that never comes, then
  falls back: a delay, not a failure.

## References

- [overlapping book rounds](../specs/wrapper/overlapping-book-rounds.md)
- [ADR-014](./ADR-014-controller-capabilities-and-layout.md)
- [ADR-017](./ADR-017-the-turbo-capability-and-settings-message.md)
- [W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
- [the reference game](../specs/client-kit/the-reference-game.md)
