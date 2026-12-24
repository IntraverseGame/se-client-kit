# Overlapping book rounds

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

Status: **built**
([RFC-011](../../rfcs/active/RFC-011-overlapping-book-rounds.md),
[ADR-018](../../decisions/ADR-018-the-overlap-capability-and-rounds-message.md)).
The backend's side (more than one open round per session, and `ROUND_ACTIVE`
once its slots are full) is its own ADR-075, referenced here by name only.

A book round (W-50 to W-56) asks nothing of the player after the bet. A game
that can play several of them back to back may say so, and the player may then
bet again before the last round is shown. Without the game's word nothing here
applies: the page plays one round at a time.

- **W-100. Overlapping book rounds.**
  1. **The opt-in.** A game declares the capability `overlap` in its `hello`
     (W-38's closed list, beside `inset` and `turbo`; the list's rules are
     unchanged: no repeats, from the closed list, in any order). The bridge
     acknowledges it with one `rounds` message,
     `{ schema, type: "rounds", depth }`, sent once, as soon as both the `hello`
     was accepted and the shell has its first validated Snapshot (the depth
     comes from the session's presentation, which that Snapshot sets, W-53),
     whether or not a `snapshot` message goes to the game for it (W-38 may
     withhold one): with a Snapshot at the `hello`, last, after the `snapshot`,
     `layout`, and `settings` due then; with none, `layout` and `settings` go at
     once and `rounds` goes when the first Snapshot is validated, after its
     `snapshot` message when a read gives the game one. A copy of a round the
     fixed depth makes due (one adopted at the `hello`) goes after `rounds`,
     never before it. It never goes to a game without the capability. `depth` is
     the most rounds the page keeps in flight at once: 8 (`OVERLAP_MAX_DEPTH`)
     in a book session, 1 in any other (the game then plays one round at a
     time). It is also 1 when the session's evidence store cannot keep several
     records open (an embedder's own store with no `setOpenRounds`): overlap
     then stays off, failing safe, and `rounds` says
     1. It is fixed when it is sent; nothing the engine answers changes it, and
        there is no back-off. A game that gets no `rounds` in time falls back (a
        plain `hello`, as for `inset`) and still takes a late `rounds`. The
        Wrapper counts only the first valid `hello`: its per-round rules for an
        `overlap` game hold for the life of the page, also after the game's
        fallback.
  2. **When a bet may go.** With depth above 1, a manual bet goes at once, with
     no wait for the rounds in flight: each is its own start (W-22), with its
     own `idempotencyKey`, seed, commitment check (W-84), signed start, and
     receipt (W-86). The shell refuses a bet only when the session ended,
     changed, or a round of the page failed a check (W-88); the wallet
     delegation refuses it (W-71); a run of autoplay plays (`busy`); the rounds
     in flight, the ended rounds still waiting in bet order, and the released
     results not yet shown together hold every place of the depth
     (`round-exists`; a result holds its place until it shows); or the bet is a
     free bet while any round is in flight (`round-exists`). The Bet control is
     the same rule, read from the shell's own count (`PlaySession.full`), never
     counted by the Wrapper (`full()`, and `full(true)` while the free-bet
     switch is on): it is open while a book round plays and waits only while
     every place is taken (or a free bet would join a round in flight). The
     places still free, which bound the rounds one press starts (W-104), are the
     shell's own count too (`PlaySession.places()`: the depth less the places
     taken as above), never the depth less the rounds in flight. Beside it, the
     Wrapper throttles the player's own bets: a press of "Play" (a click, or
     Space on the bar) within 80 ms of the last bet it let go is dropped, never
     queued (the one press that starts several rounds, in the vertical
     controller, sends them that far apart itself: W-104), and the window counts
     from the last bet that went, not from a press dropped, so no two bets leave
     less than 80 ms apart. It is a rate limit, not a debounce: a slower repeat,
     as a double click is, still sends its bet. The throttle is on the page's
     clock, injected like every timer; autoplay has its own interval (W-61), and
     a game that did not declare `overlap` has no throttle, its start control
     being busy while a bet is in flight (W-31).
  3. **Each round by its id.** The shell holds each round in flight by its round
     id; a Snapshot is observed only by the round it names, and a round's result
     comes from its own start's answer (W-86). **The newest round** is the last
     in bet order among the rounds the page holds: a later bet not yet answered
     does not count, and a later round that has already ended does; a round
     stops being the newest when a newer bet's round is held, and once it
     stopped it never becomes the newest again. A round whose commitment has not
     been seen is given up as soon as it is both no longer the newest and past
     W-84's wait (30 s, `COMMITMENT_WAIT_MS`), whichever comes later: nothing is
     signed for it, and the bar shows it as canceled with the note "This round
     was not prepared in time. No bet was signed for it." **A given-up round is
     never signed**, even if its commitment shows later. The newest round, and
     the one round of a page without overlap, keep W-86's rule: a commitment
     that shows after the wait is still taken up. A round never signs before its
     commitment check passes. **A round whose receipt comes with no result**
     (the receipt accepted, the answer with no valid `draw` and `payout`) waits
     for a Snapshot that shows it over only while it is the newest, as W-86 has
     it: a read shows only the newest round. One that is not the newest when its
     receipt is checked ends for the page then; one that is ends as soon as a
     newer bet's round is held . It is released in bet order with its round id
     and verify link and no amount (`RoundState.endedAtReceipt`), and its
     evidence protection is released as any ended round's (part 7). At depth 1,
     and without overlap, nothing changes. **After a failed check** (W-88) no
     bet goes, and every round in flight that has not been signed is given up
     the same way and never signed, also a round whose start's answer, with its
     commitment, arrives after the failed check (the shell checks again right
     before it would sign); a round already signed is still followed: its
     resend, its receipt check, and its result. The decisions are taken only at
     these events (the end of the wait, the receipt, a newer round held, a
     failed check), never by a read, and they hold for good. **A bet before the
     depth is fixed**: until the game's `hello` is accepted and the shell has
     its first validated Snapshot, the page takes one place, as with depth 1, so
     at most one bet goes. When the depth is then fixed at 8, that bet's round
     is adopted as the first held round in bet order and later bets queue behind
     it; a round that ended before then was shown as for any round and is not
     adopted: it counts as released, so its result is never held back or
     stripped afterwards, and a read that shows it over goes as for any round.
     When the depth is fixed at 1, the session plays one round at a time.
  4. **Results in bet order.** The shell releases the rounds' results in the
     order of their bets, whatever order the answers came in, and gives the game
     each round's copies in that order: a round's final copy (the result from
     its start's answer laid over its latest Snapshot) before the next round's
     first, and nothing of a round after its result. The copy built from a
     start's answer keeps the `version`, and every other field, of the Snapshot
     it was built from: only `status` and `config.draw` come from the answer.
     For an `overlap` game the bridge compares `version` only within one round;
     for any other game W-29 and W-38 hold as they are. The bar shows the
     released results one after another, each for at least 1.5 s, with no act of
     the player, each with its own round id and verify link in the round receipt
     (W-39, W-59) as soon as it shows, also a result from its start's answer,
     not once a read shows the round over (RFC-011 section H; a game without
     `overlap` keeps W-39's wait for the read), and each announced once in the
     polite live region with its short round id (a round given up, ended at its
     receipt, or refused as late, with its heading, its note, and "Round" and
     its short id, never as a round's result), so two alike in a row are each
     read; with no result waiting the bar shows the last round's state again.
     The rounds of one press of several rounds (W-104) do not wait for one
     another when the newer one has a running total: it replaces the one shown
     at once, and of those waiting together only the newest with a total shows,
     its total covering the rest, which count as shown (their record may leave)
     and are not announced one by one; a canceled round adds neither payout nor
     stake, so a newer total covers it too. A round of the press with no total
     (a canceled one, or any once a payout of the press is unknown) waits its
     turn unless a newer round of the press with a total follows it, as does a
     result of another press, or of no press, in bet order. **A round that ended
     at its receipt** (part 3) has its own state, never a faked `won`: its
     Snapshot keeps its real status, and the released result is marked
     `endedAtReceipt`. The bar shows the heading "Round over" and the detail
     "Result not shown here — open the verify link to check it.", with its round
     id and verify link in the round receipt and no amount; the balance shows as
     updating (W-34, as after W-86's early result): the latest figure the page
     read, not a figure the Wrapper works out, still unless a later round of the
     page is in play, when it beats (W-34); and the fairness chip says how
     rounds are checked (`how`), never `checking`, as no reveal is awaited for
     it on the page; a failed check still wins. **A round refused as late**
     (W-86: its signed receipt refused the start, `late`, or `not open` after
     the deadline), the newest or not, shows W-86's refused state when its turn
     comes in bet order: canceled, with the line "The start did not arrive in
     time; the round is cancelled and your stake is returned.", its round id and
     verify link, no amount, and the balance as updating (RFC-011 section F).
     **A round whose start deadline passed with no receipt** proves nothing
     about its outcome (the engine may have accepted the start and every answer
     been lost), so the page claims no refund: one that is not the newest at the
     deadline is marked `endedAtReceipt` at once, leaves flight unread (a read
     cannot show it), and shows, when its turn comes in bet order, the state of
     a round that ended at its receipt above ("Round over", "Result not shown
     here — open the verify link to check it.", its round id and verify link, no
     amount, the balance as updating), never W-86's line. The newest keeps
     W-86's rule: it is read first and stays in flight until that read lands,
     even if a newer bet's round is held meanwhile; it is then released with
     what the read shows (RFC-011 section F, decision 21): its result if the
     read shows it over, else (the read failed, or shows it not over with no
     receipt) the same "Round over" state. A book round never shows `canceled`,
     so for it W-86's refund line comes only with a signed late receipt; a
     deadline read that shows the session `idle` is treated as a failed read
     ("Round over"). **No read reaches the UI as an ended Snapshot of a held
     round before its result is released**: the shell shows the UI that round's
     latest copy that had not ended in its place for its own reads (W-16's poll,
     "Check again"), and drops it from W-86's background read, as it withholds
     it from the game; so a later round's result never shows ahead of an earlier
     one, nor twice. A read that shows the first held round over releases it
     whether or not the game's bridge is mounted (a game being mounted again,
     for one); the game is given the round's copy only through a mounted bridge.
  5. **`ROUND_ACTIVE`.** A start answered `ROUND_ACTIVE` while the page's own
     rounds are in flight means the engine's slots are full: the round it embeds
     (the engine's oldest) replaces nothing on the page, and the alert says
     "Your earlier bets are still being prepared. Bet again once one is shown."
     With no round of its own in flight the page resumes from it as W-42 has it.
  6. **Autoplay stays serial.** A run of autoplay begins only with no round in
     flight (else `busy`), and plays one round at a time (W-61).
  7. **The evidence and the menu.** The evidence store never evicts the record
     of any round in flight, nor of any round whose result has not shown yet:
     one waiting in the bar's queue, or released and not yet shown (W-85,
     RFC-011 section H), so a shown result always has its verify link's
     evidence. The bar tells the shell each result once it shows it
     (`PlaySession.resultShown`), and at once for a round it shows no result of
     (a failed check, nothing to show). A result not yet shown holds its place
     of the depth (part 2), so they are never more than the depth, below the
     store's cap of 20 rounds. W-85 also never evicts two kinds of record that
     take no place of the depth: the seed of a bet whose fate is unknown (W-84)
     and a signed start with no receipt; with the protected records they count
     toward the cap of 20 rounds and the byte cap, so many bets of unknown fate
     can fill the store. A bet is refused `evidence-full` when the store cannot
     make room for its record: the count cap or the byte cap would be passed
     with no record that may leave, or storage refuses the write (W-85, RFC-011
     section H). Its closed list of keys is unchanged, and nothing new is
     stored. The menu lists the page's ended rounds the tab keeps evidence of,
     newest first, at most 10, in an accordion titled "Recent rounds" with the
     count, closed whenever the menu opens and kept as the player left it while
     the menu is built again; open, the list scrolls within a bounded height
     (about four rows and a half), so it never takes the menu's room: each its
     short round id, the copy control of its full id (W-39's), and its verify
     link (with W-98's fragment), never an amount (RFC-011 section H). The port
     that feeds the list gives round ids and verify links only, no amount and no
     result. A round still in flight is not listed.
  8. **A reload.** Rounds left open by a reload are left as they are: the new
     page holds none of them (W-40a, W-42), and the engine ends them.
