# RFC-011 — Overlapping book rounds

- Status: archived (proposed 2026-12-11; every question it raised, and those
  raised in review, was decided by the human on 2026-12-11, and decision 11's
  raw output limit, decisions 16 to 21, and the refinements of 12 and 13 on
  2026-12-14; accepted by the human with ADR-018 on 2026-12-17 and folded into
  [overlapping book rounds](../../specs/wrapper/overlapping-book-rounds.md)
  (W-100); see [Decisions (2026-12-17)](#decisions-2026-12-17))
- Author: se-client-kit maintainers
- Created: 2026-12-11
- Relates to: W-22 of
  [signing start, move, cash-out, and cancel](../../specs/wrapper/signing-start-move-cash-out-and-cancel.md);
  W-29 and W-35 of
  [rendering from the Snapshot](../../specs/wrapper/rendering-from-the-snapshot.md);
  W-37 to W-40 of
  [the controller boundary](../../specs/wrapper/the-game-iframe-and-the-controller-boundary.md);
  W-42 of [the Wrapper spec](../../specs/wrapper.md); W-50 to W-56 of
  [book playback](../../specs/wrapper/book-playback.md); W-57 and W-61 of
  [the single screen](../../specs/wrapper/the-single-screen.md); W-82 to W-90
  and W-98 of [the signed start](../../specs/wrapper/the-signed-start.md);
  [the shell spec](../../specs/client-kit/the-shell-package.md);
  [ADR-014](../../decisions/ADR-014-controller-capabilities-and-layout.md);
  [ADR-015](../../decisions/ADR-015-the-player-seeded-start-in-the-kit.md);
  [ADR-017](../../decisions/ADR-017-the-turbo-capability-and-settings-message.md);
  [ADR-018](../../decisions/ADR-018-the-overlap-capability-and-rounds-message.md)
- Amends (accepted 2026-12-17): the shell spec's `busy` rule ("a `start` while
  another start ... is in flight is `refused` with `busy`") and its
  `round-exists` rule ("a `start` while the round the session holds is not over
  ... is `refused` with `round-exists`"), both for an `overlap` session only
  (section B); W-22 (the session holds one round); W-29 (a lower `version` is
  ignored: not between rounds); W-38 (the bridge's `version` rule, per round for
  an `overlap` game); W-39, W-40, and W-54 (when a round's id and verify link
  show); W-42 (`ROUND_ACTIVE`); W-55 and W-87 (a book round's playback and
  checks need the Snapshot that reveals `s`); W-57 (the bar's results in bet
  order and the menu's list); W-61 (autoplay begins only with no round in
  flight); W-84 (its wait gives up a round that is not the newest); W-85 (which
  records are never evicted); W-86 (a result for each round, and a round that is
  not the newest ends at its receipt when its answer gives no valid result, in
  place of waiting for the read; and, on every page, the refund line after a
  start deadline with no receipt shows only with proof, decision 21); W-88 (the
  rounds in flight after a failed check); and the Wrapper's page budget. The
  `round-exists` rule, W-86's end at the receipt, and W-86's refund line
  (decision 21) were added to this list on 2026-12-14.

This RFC lets a player place a bet of a book game while earlier rounds of the
same page are still between their bet and their result. It follows the backend's
decision that a session of a book game may hold several open rounds (the
backend's ADR-075, named only). It changes no Play API call, no signed message,
and no vendored contract. It adds one capability and one message to
`se.controller/1` (ADR-018) and changes how the shell's session holds rounds. It
touches the money path, so each rule below is the shell's check, not a hint to
the UI.

## Problem

- The engine now accepts a bet of a book game while earlier rounds of the
  session are open, up to a limit the game version declares. No player-facing
  contract carries that limit: the kit cannot read it.
- Three answers mean something new. A bet may be accepted while a round is open.
  `ROUND_ACTIVE` means every slot is taken, and the Snapshot it embeds is the
  session's **oldest** open round. `GET /play/v1/snapshot` shows the session's
  **newest** open round, and there is no read of one round by its id.
- The backend's ADR-075 states these three; the vendored Play API document does
  not yet (it says only "that round's Snapshot"). The kit does not depend on
  which round a read or a `ROUND_ACTIVE` shows: it observes every Snapshot by
  the round id it names (section D), so a different choice by the engine costs
  playback and checks, never money.
- The kit sends one start at a time. The session holds one round (W-22), the
  Wrapper shows one, and both the Wrapper and the game's bridge drop a Snapshot
  whose `version` is lower than the last one taken (W-29). A second round of the
  page cannot be followed, shown, or played back.

## Motivation

- A book round has no move after its start, and its rounds share no state, so
  nothing in the game needs them to be serial.
- A round spends its time on two round trips, the bet and the signed start. Bets
  that go without waiting for the rounds before them overlap both.
- The game team decides which games play this way, so the switch must be the
  game's. The engine alone decides how many rounds a session may hold.

## Decisions

Decided by the human, 2026-12-11, except decision 11's raw output limit, the
refinements of 12 and 13, and decisions 16 to 21, all added 2026-12-14. The
first six came before this RFC was written; 7 to 11 answer the questions its
first draft raised (Q1 to Q7), with 3 to 5 refined by them; 12 to 21 answer
questions raised in review.

1. The kit uses the extra slots (this RFC), and does not stay at one start at a
   time.
2. **Manual bets overlap. A run of autoplay is always serial**, as W-61 has it.
   This is closed, not deferred (Q7): a change needs a new RFC.
3. A game opts in with a capability in its `hello`: `overlap`, acknowledged by a
   `rounds` message that carries the depth (Q1, ADR-018).
4. **The depth is a fixed 8** (Q2). Nothing is learned from `ROUND_ACTIVE`, and
   the page neither backs off nor throttles: the engine decides how many rounds
   a session holds, and its refusal is shown.
5. **Bets may go in parallel** (Q3): a bet does not wait for the answer of an
   earlier bet.
6. An overlapped round is played back from its start's answer.
7. **The bar shows results one after another, in bet order** (Q4).
8. A round's id and verify link show with its result, and the menu keeps a list
   of the page's recent rounds (Q5).
9. A Snapshot read that shows an open round the page does not hold is left as it
   is, and documented (section J).
10. The `ROUND_ACTIVE` resume is fixed on its own, ahead of this RFC (branch
    `fix/round-active-other-round`): it is right with any limit.
11. The Wrapper's page budget may rise for this work, to at most 98304 bytes
    gzip (Q6, approved in advance), and its raw output limit from 303104 to
    311296 bytes (decided by the human on 2026-12-14, when the build measured
    94235 bytes gzip and 304176 raw).
12. **A round that is not the newest waits 30 seconds for its commitment**, the
    shell's existing bound, then is given up (section B). Raised in review,
    confirmed by the human the same day. Refined 2026-12-14: "newest" means last
    in bet order among the rounds the page holds, and a round with no commitment
    is given up as soon as it is both no longer the newest and past its
    30-second wait, whichever comes later.
13. **A given-up round is never signed**, even if its commitment shows later
    (section B). Confirmed after review. Refined 2026-12-14: this holds however
    the commitment shows, `ROUND_ACTIVE`'s embedded round included.
14. **After a failed check**, every round not yet signed is given up and every
    round already signed is followed to its result (section B). Confirmed after
    review.
15. **The gap of section H is accepted:** for an overlapped round, neither the
    page nor the verify page checks the draw and payout the page showed against
    the recorded round, and W-85's closed list is not extended to hold them.
    Raised in review.
16. **A round that is not the newest ends at its receipt** when its start's
    answer gives no valid result, or, if it was the newest then, as soon as it
    stops being the newest (section D). The newest round keeps W-86's wait for
    the read. Raised in review, decided 2026-12-14.
17. **`rounds` is sent when the shell has its first validated Snapshot** (W-53),
    whether or not a `snapshot` message goes to the game (ADR-018 decision 3).
    Raised in review, decided 2026-12-14.
18. **The depth fails safe to 1:** when the embedder's evidence store has no
    `setOpenRounds`, the store cannot protect every round's record, so the depth
    is 1 (section C, ADR-018 decision 3). Decided 2026-12-14.
19. **A round that ended at its receipt has its own state on the bar**, not a
    faked `won`: its real status is kept, the heading reads "Round over", the
    detail reads "Result not shown here — open the verify link to check it.", no
    amount shows, and the balance shows as updating (section F). Decided
    2026-12-14.
20. **The given-up notice reads** "This round was not prepared in time. No bet
    was signed for it." (section B). Decided 2026-12-14.
21. **No refund is claimed without proof** (section F): after a start deadline
    with no receipt, the refund line shows only for a signed late receipt or a
    read that shows the round cancelled; otherwise the page shows decision 19's
    state. This amends W-86 for pages without overlap too. Decided by the human,
    2026-12-14.

## Proposed solution

Five words are used below. A **held round** is a round this page started and
follows by its round id. A round is **in flight** from the moment its bet is
sent until it ends for the page (section D). The **depth** is the most places
the page keeps taken: a place is taken by a round in flight, by an ended round
still queued behind an earlier one, and by a result not yet shown (section F).
**Bet order** is the order in which the page sent the bets. The **newest** round
is the held round last in bet order. A later bet that has not been answered yet
is not held, so it does not count; a later round that has already ended does
count. Once a round stops being the newest, it never becomes the newest again.

### A. The opt-in: the `overlap` capability

- A game declares `overlap` in its `hello` `capabilities`
  ([ADR-018](../../decisions/ADR-018-the-overlap-capability-and-rounds-message.md)).
  The closed list becomes `inset`, `turbo`, `overlap`.
- Overlap applies only to a session of book rounds (`presentation: playback`)
  whose game declared it. A config session, and a book session whose game did
  not declare it, behave as they do today, rule for rule.
- The Wrapper acknowledges the capability with a `rounds` message that carries
  the depth (ADR-018).

### B. When a bet may go

This section applies only where overlap applies: a book session whose game
declared `overlap` (section A). Any other session, a session whose game did not
declare the capability among them, keeps today's rules exactly, the shell spec's
`busy` and `round-exists` rules included.

In such a session, the player's `start(bet)` is refused, and nothing is sent,
when any of these holds:

| Condition                                                                                                                          | Refusal          |
| ---------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| the session ended or changed, a round of the page failed a check (W-88), or a delegated start was refused (W-71)                   | as today         |
| a run of autoplay goes                                                                                                             | `busy`, as today |
| the places taken (rounds in flight, ended rounds still queued, results not yet shown) have reached the depth                       | `round-exists`   |
| the evidence store cannot hold the bet's record: its count or byte cap with nothing that may leave, or a refused write (section H) | `evidence-full`  |
| the start carries a `grantId`, and a round is in flight                                                                            | `round-exists`   |

A free bet keeps today's one-round rule, so the grant list (W-74) the player
chose from is never stale while the bet goes. The page's rule counts only the
rounds it holds: a round that ended for the page at its receipt (section D) is
not counted, though the engine may still run it. The engine is the authority on
a grant, as today (W-74): a start on a grant that cannot be used is refused 422
`FAILED_PRECONDITION`, nothing starts, the page shows "This free bet can no
longer be used.", and the grants are read again. Two bets on one grant are
therefore never both accepted beyond what the grant allows.

Otherwise the bet goes, whether or not an earlier bet has been answered. It is
W-22's start, unchanged: a fresh `idempotencyKey`, a fresh seed stored before
the bet leaves (W-83), and the wallet delegation when there is one (W-70).

**A bet before the depth is fixed.** The depth is fixed when the game's `hello`
is accepted and the shell has its first validated Snapshot (section C, ADR-018
decision 3). Until then the page takes one place, as with depth 1, so at most
one bet goes. When the depth is then fixed at 8, a round whose bet went before
it is adopted as the first held round in bet order, and later bets queue behind
it. A round that ended before then was shown as today and is not adopted. When
the depth is fixed at 1, the session goes on as today.

**What parallel bets cost.** A bet's answer carries its commitment (W-84). When
an answer comes without it (the engine has not finished the reserve), the shell
polls the Snapshot for it, and that read shows only the session's newest open
round, so a round that is not the newest cannot be polled. For **a round that is
not the newest**, the wait is bounded: **30 seconds** from the answer (the
shell's `COMMITMENT_WAIT_MS`, written into W-84 when the spec is written). A
round whose commitment has not been seen is given up as soon as it is both no
longer the newest and past its 30-second wait, whichever comes later. Then
nothing is signed for it, it is no longer in flight, the page says so with the
notice "This round was not prepared in time. No bet was signed for it."
(decision 20), and the engine cancels it at its deadline and returns the stake
(W-99). **A given-up round is never signed**, even if its commitment shows
later, for example in the round `ROUND_ACTIVE` embeds (section E). The newest
round, and the one round of a page without overlap, keep today's rule: a
commitment that comes after the wait is still taken up (W-86). The same holds
for a bet with no answer whose round W-84's recovery cannot find because a newer
round shows: its fate stays unknown, as W-84 has it today. Its fate becomes
unknown when W-84's recovery stops: a read shows another round, or the
recovery's 15 seconds (`BET_RECOVERY_MS`) pass. The 15 seconds are elapsed time
from the start of the recovery, not a sum of its waits: each read the recovery
makes is bounded so that the recovery ends by then (how, the shell spec sets).
From then on it is not in flight, holds no later result, and takes no depth
place. Its seed stays in the evidence store as W-84 has it: it is dropped only
when a read shows `idle` or the engine refuses the bet in a way that stores
nothing.

**After a failed check.** When a round fails a check (W-88), the page takes no
bet. Every round in flight that has not been signed is given up as above and is
never signed. A round already signed is still followed: its resend, its receipt
check, and its result, so a stake that is already committed is not left without
its answer.

**The balance.** A bet that is sent and not answered is not in the latest
Snapshot's balance. The Wrapper checks the bet against that balance, as today
(W-34), and the engine refuses a bet the balance cannot cover
(`INSUFFICIENT_FUNDS`, shown as today).

### C. The depth

- The depth is `OVERLAP_MAX_DEPTH`, 8, the kit's own bound. It is a constant: it
  is not learned, lowered, or raised.
- **It fails safe to 1** (decision 18). When the embedder's evidence store has
  no `setOpenRounds`, it cannot protect every round's record (section H), so the
  depth is 1 and the page plays one round at a time, as today. This is decided
  once, when the depth is fixed, from the store the session was given; it is not
  a depth learned from the engine, and it never changes on the page.
- The engine enforces each game version's own limit. A bet beyond it is answered
  `ROUND_ACTIVE`: nothing was created and nothing reserved. The page shows the
  notice (section E) and changes nothing else. The player may bet again once a
  round has ended.
- For a session that is not of book rounds, or whose game did not declare
  `overlap`, the page keeps one round in flight, as today.
- `PREVIOUS_ROUND_SETTLING` (W-99) is unchanged: it is shown with its message,
  and nothing was reserved.

### D. Following each round

- Each held round is the round of W-82 to W-88, unchanged, with its own seed,
  commitment check, signed start, resend, and receipt check. The session keeps
  the held rounds by round id.
- A validated Snapshot (a read, an action's answer, the one a problem embeds) is
  observed only by the held round it names (W-29's rule inside a round is
  unchanged).
- "The session's round" (what `PlaySession.round()` answers) is the held round
  that is last in bet order.
- W-86's background read is made for that round, as today, and whatever round a
  read shows is observed by the held round it names.
- A round stops being in flight when its result came from its start's answer
  (W-86) or a Snapshot shows it over; when its bet was refused or its fate is
  unknown (W-84); when its receipt refused the start; when its start deadline
  passed with no receipt; when the page gave it up (section B); when it ended at
  its receipt (below); or when it failed a check (W-88, after which the page
  takes no bet and gives up every round it has not signed, section B).
- **A round that ends at its receipt** (decision 16). Its receipt is accepted
  (W-86), but its start's answer has no valid `draw` or `payout`, or fails
  `validateStartResult`. Today W-86 has such a round wait for the read. No read
  shows a round that is not the newest, so such a round would hold its place of
  the depth, the bar's queue, the game's playback, and its protected evidence
  for ever. So a round that is not the newest ends for the page when its receipt
  is checked; a round that was the newest then ends as soon as it stops being
  the newest. It is released in bet order, with its round id and verify link,
  and the state of section F, with no amount. Nothing more is signed or sent for
  it; the engine settles it, and the verify page checks the round it recorded.
  The newest round keeps W-86's wait for the read, as today: nothing changes at
  depth 1.

### E. `ROUND_ACTIVE`

- It means every slot is taken. Nothing was created and nothing reserved.
- The Snapshot it embeds is observed by the held round it names, if the page
  holds that round, and never replaces another round on screen or in the game. A
  given-up round takes no commitment from it (section B).
- A round the page does not hold is not taken as the page's round while the page
  shows a round of its own; the Wrapper shows the notice of the fix (decision
  10). With no round of its own on screen the page resumes from it, as W-42 has
  it.
- Nothing is learned from it (decision 4).

### F. A round's result, to the UI

- A round's result comes from its own start's answer (W-86).
- The session tells the UI each held round's result as that round's own answer:
  its read-only `RoundState` (with `over` and `result`) and its latest Snapshot.
  W-29's `version` rule compares Snapshots of the session's latest state; it is
  not applied between rounds, so a result is never dropped for its round's lower
  `version`.
- **The bar shows results in bet order, one after another.** A round's result
  shows only when every round before it in bet order has ended for the page.
  When several are ready, each shows for a minimum time before the next replaces
  it, with no new act of the player. Each is announced once in the polite
  region. With no result waiting, the status slot shows the last round's state,
  as today.
- A result shows by W-86's rules for a result from the start's answer: the
  payout as the answer's `formatted`, and the balance as updating (W-34) until a
  read lands.
- **A round that ended at its receipt** (section D, decision 19) has its own
  state, not a faked `won`: its `RoundState` keeps its real status, from its
  latest Snapshot. When its turn comes in bet order, the bar shows the heading
  "Round over" and the detail "Result not shown here — open the verify link to
  check it.", with its round id and verify link, no amount, and the balance as
  updating (W-34). The Snapshot with the highest `version` stays the source of
  the balance, the bet options, and the autoplay policy.
- **A round refused as late** (its signed receipt refused the start, W-86)
  shows, when its turn comes in bet order, W-86's refused state: "The start did
  not arrive in time; the round is cancelled and your stake is returned.", with
  the round id and verify link, no amount, and the balance as updating (W-34).
- **A round whose start deadline passed with no receipt** proves nothing about
  its outcome: the engine may have accepted the start before the deadline and
  every answer been lost, so the round may have run. When it is not the newest,
  no read can show it, so the page claims no refund: when its turn comes in bet
  order it shows decision 19's state, "Round over" and "Result not shown here —
  open the verify link to check it.", with the round id and verify link, no
  amount, and the balance as updating (W-34). The newest round, and the one
  round of a page without overlap, reads the round before it shows anything
  (W-86). It shows W-86's refund line only when that read shows the round
  cancelled (a config round; for a book round only a signed late receipt is
  proof, and a read that shows the session `idle` counts as no proof); when the
  read fails, or shows the round not over with no receipt, it too shows decision
  19's state and claims no refund (decision 21). This amends W-86 for every
  page, with overlap or without.
- Either way no round the page signed leaves the bar without a word, the newest
  or not.

### G. Playback, to the game

Today the game plays a book round's draw back from the Snapshot that shows the
round over (W-55). An overlapped round never has that Snapshot on the page: the
read shows the newest open round. So, for a game that declared `overlap`:

- The game is given each held round's result as a `snapshot` message built from
  the round's latest validated Snapshot, with the `status` of W-86's result
  (`won` when the payout is above 0, `lost` at 0) and the `draw` of the start's
  answer. The answer passed `validateStartResult`, and the copy is built by the
  rules of the `playback` copy (the allow-list, the bounds on an event's
  `data`), failing closed. Its `version` is that of the Snapshot it was built
  from, so a later copy of the same round always passes it; its other fields are
  that Snapshot's.
- **Bet order, one round at a time.** After the game was given a copy of one
  held round, nothing of a later round is given until that round ended for the
  page. Then the next round's latest copy goes: its `starting` copy, or its
  result if that is already known.
- **A round that ended at its receipt** (section D) has no result to give: the
  game gets no result copy of it, and the next round's latest copy follows. A
  game that declares `overlap` moves on when it is given a later round's copy:
  it stops waiting for the earlier round's result (ADR-018 decision 2).
- **`version` orders the copies of one round.** Bets go in parallel, so a round
  that is earlier in bet order may carry a higher `version` than a later one.
  For a game that declared `overlap`, the bridge ignores a copy whose `version`
  is lower than the last one given **of the same round**; across rounds the
  order is the order in which the game is sent them (ADR-018). For every other
  game the bridge's rule is unchanged (W-38).
- The last round's read may still land (W-86). Its Snapshot is then given to the
  game as today, so the game may see the result of a round twice. A game that
  declares `overlap` keys its playback by `roundId` and does not play a round
  again (ADR-018).
- The shell does not wait for the game's animation. `turbo` stays a hint
  (ADR-017).

### H. The checks, the evidence, and the verify link

- **Before the start, unchanged.** W-84's commitment check runs for every round
  before anything is signed, and W-86's receipt check for every start. No round
  is signed or sent on a weaker check than today.
- **After the result.** W-87's reveal check and agreement check need a Snapshot
  that shows the round over. They run for a round whose read lands, in practice
  the last of a burst. For an overlapped round they do not run on the page, and
  the player is not told, as W-86 already has it for a read that never lands;
  the verify page checks the round the engine recorded. Neither the page nor the
  verify page can then tell whether the draw and payout the page showed (from
  the start's answer, not signed) match the recorded round: the fragment holds
  neither. Closing that gap needs either the backend's read of one round by its
  id (Alternatives) or adding the shown draw and payout to W-85's closed list,
  and the human accepted the gap (decision 15; Tradeoffs).
- **The evidence.** The store keeps every held round's record (W-85): the seed
  parts, the commitment, the signed start, and the receipt. It holds `s` only
  for a round whose read landed. Every round in flight, and every round whose
  result waits in the bar's queue (section F) and has not yet shown, is never
  evicted, where today the one open round is: a result always shows with the
  evidence its verify link needs. Each protected record takes a place of the
  depth, so there are never more than 8 of these, below the store's cap of 20
  rounds (a provisional value while OQ-19 is open); OQ-19's answer must keep the
  cap above the depth. W-85 also never evicts two kinds of record that take no
  depth place: the seed of a bet whose fate is unknown (section B), and a signed
  start with no receipt. With the protected records they count toward the cap of
  20 and the byte cap, so many bets of unknown fate can fill the store. A bet is
  refused `evidence-full` (section B) when the store cannot make room for its
  record: the count or the byte cap would be passed with nothing that may leave,
  or storage refuses the write (W-85). Nothing new is stored.
- **The round id and the verify link.** For a game that declared `overlap`, both
  are offered as soon as the round's result shows, not once a read shows the
  round over (W-39). The link's fragment is W-98's, built from what the store
  holds: it has no `s` unless a read landed, and the verify page reads the
  engine's data itself.
- **The list of recent rounds.** The menu (W-57) keeps a list of the rounds the
  evidence store holds that have ended for the page, newest first: each with its
  round id, the copy control, and its verify link. It is read from the store
  through a read-only port of the shell that gives round ids and verify links
  only, never the key or the token. A link's fragment is W-98's, so it may carry
  the seed the player typed, as the link of a single round does today. It shows
  no amount: the store holds none, and none is added.

### I. Autoplay

Always serial (decision 2). A run begins only with no round in flight (`busy`
otherwise), and sends each start only when its previous round has its result, as
W-61 has it. A run never has two unsettled stakes, so its net, its loss limit,
and its win limit are as they are. While a run goes, the player's own start is
refused `busy`.

### J. A reload, and a round the page does not hold

- A reload ends the session: the session token and the action key were never
  stored, so the page reads no Snapshot and shows the session-ended page (W-89)
  with each stored round's verify link and evidence. It resends every kept book
  start that has no receipt with its stored bytes (W-89, W-90), each round by
  itself, so such a round still completes; it signs nothing and starts nothing.
  A round with no signed start is not started from the page: the engine cancels
  it at its start deadline and returns the stake (W-99).
- A read can show an open round the page does not hold that is older than the
  page's own last round (a bet whose answer was lost, say). The page shows it as
  a round it cannot play, as W-40a and W-42 have it, until the engine ends it.
  This is decision 9: it is no worse than today, where the same round refuses
  the next bet with `ROUND_ACTIVE`.

### K. What does not change

The Play API calls and their bodies; every signed message; the order of W-85's
writes and its closed list; the session's one-presentation guard (W-53); a
config round; a session whose game did not declare `overlap`; a run of autoplay;
the signer lock (W-14); what the game is never given (W-38).

## Alternatives

- **One start at a time.** The kit already gains the engine's shorter wait for
  the previous credit with no change. Rejected by decision 1.
- **No capability: every book game overlaps.** No protocol change, but a game is
  given back-to-back results whether or not it can show them. Rejected by
  decision 3.
- **A depth learned from `ROUND_ACTIVE`,** lowered to the rounds in flight when
  the engine refuses. One refused bet per page in place of one per bet beyond
  the limit, but a second model of the engine's limit in the page. Rejected by
  decision 4.
- **A bet waits for the checked commitment of every earlier round.** No round
  could be left without a commitment the page cannot fetch, but only the start
  would overlap, not the reserve. Rejected by decision 5.
- **The bar shows the newest round's status with the last result beside it.**
  Never behind, but results can show out of the order the player bet in.
  Rejected by decision 7.
- **A list of games in the environment configuration.** The deployment does not
  know how a game plays; the game does.
- **A read of one round by its id from the backend.** It would keep W-55 and
  W-87 whole for every round, and let the page fetch any round's commitment. It
  is a Play API and contract change, which the backend left to a later proposal.
  This RFC does not need it; it would close the gaps of sections B and H later.
- **A run of autoplay that overlaps.** Closed by decision 2.

## Tradeoffs

- With parallel bets a round can be left without a commitment the page can
  fetch. Its stake is held until the engine's deadline, then returned. It is
  never lost.
- An overlapped round's draw is played back, and its result shown, from an
  answer whose `draw` and `payout` are not signed (the receipt is), and no check
  on the page compares them with a Snapshot. The verify page checks the round
  the engine recorded, but holds nothing of what the page showed, so a
  difference between the two goes undetected (section H).
- A game that declares `overlap` on a lower engine limit has every bet beyond
  that limit refused with a notice. Nothing moves, and the page does not adapt.
- The bar can lag behind what is already decided, and a round that is stuck
  holds the results and the playback of later rounds until it ends for the page.
  That end is bounded: with no commitment, at the later of 30 s after its answer
  and the moment a later round is held (section B); with no receipt, at its
  start deadline; with a receipt and no valid result, at its receipt, or when it
  stops being the newest (section D).
- For a game that declared `overlap`, `version` no longer orders everything the
  game is sent, only the copies of one round.
- The session, the bridge, and the Wrapper's state each gain a notion of more
  than one round. Section K lists what stays fixed, and the tests below pin a
  game without `overlap` to today's behaviour.

## Impact

- **`shell`.** The session holds rounds by id (`session-play.ts`,
  `session-reads.ts`, `session-follow.ts`); the evidence store protects a set of
  open records and gives the list of section H; the bet rule and the depth; a
  round's result to the UI; the game's per-round queue, the `version` rule per
  round, and the copy built from the start's answer (`controller-bridge.ts`,
  `playback-copy.ts`); `GameCapability` gains `overlap`, and the Wrapper
  messages gain `rounds`. Exported types grow; no existing signature changes its
  meaning for a game without `overlap`.
- **Wrapper.** The Bet control's rule, the results in bet order, the id and link
  with each result, the list in the menu, and their messages. This is design
  work: the minimum time a result shows, the list's look, and the wording are
  set with it (the wordings of a round that ended at its receipt and of a round
  given up are decisions 19 and 20's), by `AGENTS.md`'s rule for what a player
  sees.
- **Reference game.** It declares `overlap`, keys its playback by `roundId`, and
  plays results back to back.
- **e2e.** The fake Play API gets slots: `ROUND_ACTIVE` with the oldest open
  round, the read with the newest, and bets answered out of order.
- **Specs, when accepted.** A new chunk for sections A to J under one new rule
  (proposed: W-100), and the amendments listed at the top (the shell spec's
  `busy` and `round-exists` rules, W-22, W-29, W-38, W-39, W-40, W-42, W-54,
  W-55, W-57, W-61, W-84, W-85, W-86, W-87, W-88); the controller protocol in
  the controller boundary spec; the reference game's spec; the testing spec.
- **Tests** (ids when the spec is written): a game without `overlap` plays as
  today; several rounds in flight each get their own commitment check, signed
  start, receipt, and result; a ninth bet is refused with nothing sent;
  `ROUND_ACTIVE` shows its notice, replaces nothing, and changes no depth; a
  round answered without a commitment behind a newer round is given up after 30
  seconds and is never signed, even when its commitment shows later, while the
  newest round still takes a late commitment up; a round with no commitment that
  is past its wait while it is still the newest is given up as soon as a newer
  round is held; a round that is not the newest, whose receipt is accepted but
  whose answer has no valid `draw` or `payout` (or fails `validateStartResult`),
  ends at its receipt and is released in bet order with its round id, its verify
  link, and no amount, while the newest round in the same case still waits for
  the read; after a failed check, unsigned rounds are given up and signed ones
  still get their result; a result is never dropped for its round's lower
  `version`; the bar and the game are given rounds in bet order when the answers
  arrive out of order; a run refuses to begin with a round in flight; the
  evidence of every round in flight survives eviction; the id and link show with
  a result that has no `s`; the menu's list; overlapping manual bets in the
  browser against a fake with several slots, and against one.
- **Size.** The Wrapper's page budget (94208 bytes gzip) may rise to at most
  98304 for this work, and its raw output limit (303104 bytes) to 311296
  (decision 11). The measured numbers are recorded with the change that raises
  them.
- No telemetry: the shell logs nothing new, and nothing is stored but W-85's
  evidence.

## Migration considerations

- Compatibility runs one way, as for `inset` and `turbo` (ADR-014, ADR-017): a
  Wrapper release that accepts `overlap` ships before any game sends it. A game
  that declares it on an older Wrapper falls back to a plain `hello` when the
  `rounds` message does not arrive.
- The build follows in four changes: the session holds rounds by id with no
  change of behaviour; the shell's overlap; the Wrapper; the reference game with
  the browser test.
- A game version with one slot needs nothing: its game does not declare
  `overlap`.

## Unresolved questions

None. Two wordings listed here earlier on 2026-12-14 were decided by the human
the same day: that of a round that ended at its receipt (decision 19, section F)
and that of a round given up (decision 20, section B). The three details left to
the spec and the design work were set there when it was built:

- the minimum time a result shows on the bar before the next replaces it: at
  least 1.5 s (W-100 part 4 of
  [overlapping book rounds](../../specs/wrapper/overlapping-book-rounds.md));
- the look and the wording of the list of recent rounds in the menu: an
  accordion titled "Recent rounds" with the count, at most 10 rounds newest
  first, closed whenever the menu opens, scrolling within a bounded height
  (W-100 part 7);
- the wording of the notice when the page's own rounds hold every slot: "Your
  earlier bets are still being prepared. Bet again once one is shown." (W-100
  part 5, and W-42 of [the Wrapper spec](../../specs/wrapper.md)).

The backend is asked to state in the published Play API document which open
round `ROUND_ACTIVE` embeds and which one the Snapshot read shows (section
Problem); the kit does not wait for it.

## Decisions (2026-12-17)

Decided by the human, 2026-12-17: this RFC and
[ADR-018](../../decisions/ADR-018-the-overlap-capability-and-rounds-message.md)
are accepted, and the RFC is archived. Its decisions above were built and now
live in the specs, which are canonical:

- sections A to J: W-100 in
  [overlapping book rounds](../../specs/wrapper/overlapping-book-rounds.md);
- the capability and the `rounds` message: W-38 in
  [the controller boundary](../../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
  and ADR-018;
- the amendments listed at the top: the shell's `busy` and `round-exists` rules
  in [the shell spec](../../specs/client-kit/the-shell-package.md), W-84 to W-88
  in [the signed start](../../specs/wrapper/the-signed-start.md) (decision 21's
  refund line among them), W-42 in [the Wrapper spec](../../specs/wrapper.md),
  and the page budget (decision 11) in
  [testing and CI](../../specs/client-kit/testing-and-ci.md);
- the tests: T-92 in [the Wrapper spec](../../specs/wrapper.md).

OQ-19 (the evidence store's cap, section H) stays open in
[the Wrapper spec](../../specs/wrapper.md); the depth's bound below that cap
stands as section H has it.
