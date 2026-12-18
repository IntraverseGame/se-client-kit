# ADR-023 — The `multiBet` of the game's `hello`: several rounds from one press, within `se.controller/1`

- Status: proposed
- Date: 2026-12-18 (decided by the human on 2026-12-18: the game asks for it in
  its `hello`; only the counts the session's depth holds are offered; the label
  is a name from a fixed list; the Wrapper shows the count and the bet, never a
  total; accepted when a maintainer accepts this ADR)
- Relates to: [ADR-014](./ADR-014-controller-capabilities-and-layout.md) and
  [ADR-022](./ADR-022-the-hello-controller-name.md) (the `hello`'s optional
  fields, which this extends);
  [ADR-018](./ADR-018-the-overlap-capability-and-rounds-message.md) (the
  `overlap` capability, which this needs);
  [W-100](../specs/wrapper/overlapping-book-rounds.md) (overlapping book
  rounds); [W-104](../specs/wrapper/the-single-screen.md) (the vertical
  controller, where the control is)

## Context

Some book games play several rounds from one press: a Plinko game drops several
balls. With `overlap` (ADR-018) a player can already bet again while rounds are
in flight, one press for each. Such a game wants one control for "how many",
named in its own terms, and one press to start them.

Each round is a real bet, signed on its own. The control sits among the
Wrapper's money controls, and the game is untrusted. How the game asks for it is
hard to reverse once games send it.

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
   session). With fewer than two such counts nothing is offered. The Wrapper
   never queues rounds beyond the depth.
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
   stakes in all ("Place bet 5.00 EUR"; decided by the human, 2026-12-18,
   replacing the count "×5"): the bet's `value` times the count as `bigint` base
   units, written as the bet's figure writes its digits (its group mark, point,
   and shown fraction digits, in the reading that agrees with the bet's `value`;
   none for a figure that is not plain grouped digits or that no reading agrees
   with) and its currency code (W-34). A count the balance does not cover is
   disabled: a `bigint` comparison in base units, of the same unit only.
7. The Wrapper sends the game **no new message**; the game sees its rounds as
   any overlapping rounds.
8. The control is in **the vertical controller only** (W-104), not while the
   free-bet switch is on (a free bet starts one round, W-74), and not in Auto (a
   run plays one round at a time).

## Alternatives considered

- **Free text for the label.** Any game could name its own thing, but the
  Wrapper could not vouch for or translate words set beside the bet.
- **Queue the rounds beyond the depth.** A count of 10 would start 8 and then 2
  as places free: later bets the player no longer watches, and more states to
  fail in. Getting 10 at once is the backend's limit to raise.
- **A total computed by the Wrapper.** It would have to format money, which W-34
  rules out; the backend could send formatted totals in a later contract.
- **A capability in the closed list.** It carries no counts and no unit.

## Consequences / tradeoffs

- One press now commits several bets. The count is on the start control before
  the press, and unaffordable counts cannot be chosen.
- The balance check is against the balance last read; the engine still refuses a
  bet the balance cannot cover, and that error shows as today.
- A count above the free places is disabled and never started. The Wrapper
  counts free places from the rounds in flight; the shell's own count also holds
  ended rounds not yet shown, so a press near the depth can still have a start
  refused with the "rounds full" notice, and that refusal drops the starts still
  to come.
- A design that lists 10 shows 1, 2, 5 at a depth of 8.
- The shell's `HelloMessage` has the optional `multiBet`, and `onCapabilities`
  passes the `hello`'s asks as one object (`HelloAsks`), replacing ADR-022's
  second argument before either was released.

## References

- [The vertical controller](../specs/wrapper/the-single-screen.md#the-vertical-controller)
  (W-104)
- [The game iframe and the controller boundary](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
  (W-38, the `hello`)
