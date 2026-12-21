# ADR-023 — The `multiBet` of the game's `hello`: several rounds from one press, within `se.controller/1`

- Status: accepted
- Date: 2026-12-18

## Context

Some book games play several rounds from one press: a Plinko game drops several
balls. With `overlap` (ADR-018) a player can already bet again while rounds are
in flight, one press for each. Such a game wants one control for "how many",
named in its own terms, and one press to start them.

Each round is a real bet, signed on its own. The control sits among the
Wrapper's money controls, and the game is untrusted. How the game asks for it is
hard to reverse once games send it.

Relates to: [ADR-014](./ADR-014-controller-capabilities-and-layout.md) and
[ADR-022](./ADR-022-the-hello-controller-name.md) (the `hello`'s optional
fields, which this extends);
[ADR-018](./ADR-018-the-overlap-capability-and-rounds-message.md) (the `overlap`
capability, which this needs);
[W-100](../specs/wrapper/overlapping-book-rounds.md) (overlapping book rounds);
[W-104](../specs/wrapper/the-single-screen.md) (the vertical controller, where
the control is)

## Decision

1. The addition stays on **`se.controller/1`**. The `hello` gains one optional
   field, **`multiBet`**: an object with exactly `unit` and `counts`.
   - `unit` is a name, 1 to 32 characters from `[a-z0-9-]`, as `controller` is
     (ADR-022): what a round is in the game.
   - `counts` is 2 to 6 whole numbers from 1 to 100, strictly ascending.
   - Anything else fails the whole `hello`.
2. **The game supplies a name, never text.** The Wrapper shows its own word for
   a unit it knows (`rounds`, `balls`, `spins`, `drops`, `cards`, `bets`) and
   "Rounds" for any other well-formed name, so a game cannot put its own words
   beside the bet, and the label can be translated.
3. It needs **`overlap`**: without that capability in the same `hello` the field
   is taken and nothing is offered.
4. **Only the counts the session's depth holds are offered** (W-100: 8 in a book
   session), and one round is always offered beside them. With fewer than two
   counts in all (none above 1 fits the depth) nothing is offered. The Wrapper
   never queues rounds beyond the depth: a count of 10 would start 8 and then 2
   as places free, later bets the player no longer watches.
5. **One press starts the chosen count of rounds of the chosen bet**: each is
   its own start by W-100's rules (its own key, seed, commitment check,
   signature, and receipt), no two less than the bets' throttle (80 ms) apart.
   The shell stays the authority: a start with no place is refused as today. The
   starts still to come of a press are dropped, never sent, as soon as the page
   shows trouble (a blocking state, a refusal, a request with no response, or
   offline) or a typed error that was not showing at the press, or a run of
   autoplay goes. While trouble shows, a press starts one round and no higher
   count is offered. The starts do not wait for one another's answer: a quick
   refusal stops the rest, and a slow one may find them already sent.
6. **The total on the start control.** The Wrapper shows the count and the bet
   beside the label ("5 × 1.00 EUR"), and on the start control what the press
   stakes in all ("Place bet 5.00 EUR"): the bet's `value` times the count as
   `bigint` base units, written as the bet's figure writes its digits (its group
   mark, point, and shown fraction digits, in the reading that agrees with the
   bet's `value`; none for a figure that is not plain grouped digits or that no
   reading agrees with) and its currency code (W-34). A count the balance does
   not cover is disabled: a `bigint` comparison in base units, of the same unit
   only. A player should see what one press commits before pressing, and the
   backend sends no total. The Wrapper writes a money figure the backend did not
   send; it is bounded by computing in base units only, writing the bet's own
   digits, and showing no total wherever the figure and the `value` disagree, so
   a wrong total is never shown, only none.
7. The Wrapper sends the game **no new message**; the game sees its rounds as
   any overlapping rounds. A capability in the closed list would carry no counts
   and no unit.
8. The control is in **the vertical controller only** (W-104), not while the
   free-bet switch is on (a free bet starts one round, W-74), and not in Auto (a
   run plays one round at a time).
9. **No operator gate.** The offer follows the game's `hello` and the session's
   depth alone; it does not read the Snapshot's autoplay policy, and an operator
   has no field of its own to turn it off. Every round of a press is a bet the
   player chose, on the screen, with its count and total shown before the press,
   and each is started, signed, and checked as one press would be; autoplay is
   gated because it bets with no press at all.

## Consequences

- One press now commits several bets. The count is on the start control before
  the press, and unaffordable counts cannot be chosen.
- The balance check is against the balance last read; the engine still refuses a
  bet the balance cannot cover, and that error shows as today.
- A count above the free places is disabled and never started. The Wrapper takes
  the free places from the shell's own count (`PlaySession.places()`), which
  also holds the ended rounds queued behind an earlier one and the results not
  yet shown, so a press never offers or starts more rounds than the shell
  accepts. A start refused all the same (a race with another press) still drops
  the starts yet to come.
- A design that lists 10 shows 1, 2, 5 at a depth of 8.
- The shell's `HelloMessage` has the optional `multiBet`, and `onCapabilities`
  passes the `hello`'s asks as one object (`HelloAsks`), an addition to a
  published package's API.
- Accepted risk of decision 9: a session whose operator offers no autoplay, or
  sets autoplay's `minIntervalMs`, still lets a game offer up to the depth (8 in
  a book session) bets per press, 80 ms apart, and that interval is the
  Wrapper's throttle, not the operator's. If operators need a say, a Snapshot
  field of their own is the way to add one.

## References

- [The vertical controller](../specs/wrapper/the-single-screen.md#the-vertical-controller)
  (W-104)
- [The game iframe and the controller boundary](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
  (W-38, the `hello`)
