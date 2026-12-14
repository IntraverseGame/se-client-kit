# Overlapping book rounds

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

Status: **built from
[RFC-011](../../rfcs/active/RFC-011-overlapping-book-rounds.md) and
[ADR-018](../../decisions/ADR-018-the-overlap-capability-and-rounds-message.md)**,
for human review. The backend's side (more than one open round per session, and
`ROUND_ACTIVE` once its slots are full) is its own ADR-075, referenced here by
name only.

A book round (W-50 to W-56) asks nothing of the player after the bet. A game
that can play several of them back to back may say so, and the player may then
bet again before the last round is shown. Without the game's word nothing here
applies, and the page plays exactly as before: one round at a time.

- **W-100. Overlapping book rounds.**
  1. **The opt-in.** A game declares the capability `overlap` in its `hello`
     (W-38's closed list, beside `inset` and `turbo`; the list's rules are
     unchanged: no repeats, from the closed list, in any order). The bridge
     acknowledges it with one `rounds` message,
     `{ schema, type: "rounds", depth }`, sent once, right after the first
     `snapshot` message the game is given after its `hello` was accepted (the
     depth comes from the session's presentation, which its first Snapshot sets,
     W-53): with a Snapshot due at the `hello`, after the `snapshot`, `layout`,
     and `settings`; with none, `layout` and `settings` go at once and `rounds`
     follows the first `snapshot`. It never goes to a game without the
     capability. `depth` is the most rounds the page keeps in flight at once: 8
     (`OVERLAP_MAX_DEPTH`) in a book session, 1 in any other (the game then
     plays one round at a time). It is also 1 when the session's evidence store
     cannot keep several records open (an embedder's own store with no
     `setOpenRounds`): overlap then stays off, failing safe, and `rounds` says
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
     changed, or a round of the page failed a check (W-88, as today); the wallet
     delegation refuses it (W-71); a run of autoplay plays (`busy`); the rounds
     in flight, the ended rounds still waiting in bet order, and the released
     results not yet shown together hold every place of the depth
     (`round-exists`; a result holds its place until it shows); or the bet is a
     free bet while any round is in flight (`round-exists`). The Bet control is
     the same rule, read from the shell's own count (`PlaySession.full`), never
     counted by the Wrapper (`full()`, and `full(true)` while the free-bet
     switch is on): it is open while a book round plays and waits only while
     every place is taken (or a free bet would join a round in flight).
  3. **Each round by its id.** The shell holds each round in flight by its round
     id; a Snapshot is observed only by the round it names, and a round's result
     comes from its own start's answer (W-86). A round that is not the newest
     open round (a later bet of the page is unanswered or holds a round still in
     flight; a later round that has already ended does not count) and whose
     commitment has not been seen when W-84's wait ends (30 s,
     `COMMITMENT_WAIT_MS`) is given up: nothing is signed for it, and the bar
     shows it as canceled with the note "This round was not prepared in time. No
     bet was signed for it." **A given-up round is never signed**, even if its
     commitment shows later. The newest round, and the one round of a page
     without overlap, keep W-86's rule: a commitment that shows after the wait
     is still taken up. A round never signs before its commitment check passes.
     **After a failed check** (W-88) no bet goes, and every round in flight that
     has not been signed is given up the same way and never signed, also a round
     whose start's answer, with its commitment, arrives after the failed check
     (the shell checks again right before it would sign); a round already signed
     is still followed: its resend, its receipt check, and its result. The
     decision is taken only at these events (the end of the wait, a newer round
     held while a round is past its wait, a failed check), never by a read, and
     it holds for good. A round whose bet went before the game's `hello` fixed
     the depth is adopted into the queue then, in its place in bet order.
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
     (W-39, W-59), and each announced once in the polite live region with its
     short round id; with no result waiting the bar shows the last round's state
     again.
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
     of the depth (part 2), so they are never more than the depth. When such
     records reach the store's cap, a bet is refused `evidence-full` until
     results show and their records may leave. Its closed list of keys is
     unchanged, and nothing new is stored. The menu lists the page's ended
     rounds the tab keeps evidence of, newest first, at most 10: each its short
     round id, the copy control of its full id (W-39's), and its verify link
     (with W-98's fragment, as today), never an amount (RFC-011 section H). The
     port that feeds the list gives round ids and verify links only, no amount
     and no result. A round still in flight is not listed.
  8. **A reload.** Rounds left open by a reload are left as they are: the new
     page holds none of them (W-40a, W-42), and the engine ends them.
