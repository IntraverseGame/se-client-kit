---
"@intraverse/se-client-shell": minor
"@intraverse/se-client-wrapper": minor
---

Overlapping book rounds (RFC-011, ADR-018, W-100). The controller protocol
gains the `overlap` capability: a game's `hello` may declare it beside `inset`
and `turbo`, and the bridge then sends one
`{ schema: "se.controller/1", type: "rounds", depth }`, once the accepted
`hello` came and the session has its first validated Snapshot, whether or not
the game is given it: depth 8
(`OVERLAP_MAX_DEPTH`) in a book session, 1 otherwise. Only the first valid
`hello` counts. With depth above 1 a manual bet goes beside the rounds in flight,
each round is held by its id, its result comes from its own start's answer, and
results reach the UI and the game in bet order; the bridge compares `version`
within one round for such a game. A start is refused `round-exists` when every
place of the depth is taken or when a free bet would join a round in flight,
and autoplay stays serial (`busy` with a round in flight). A round with no
commitment that is both no longer the newest (the last in bet order the page
holds) and past the 30 s wait, and every unsigned round after a failed check, is
given up and never signed. A book round whose receipt comes with no result ends
at its receipt once it is not the newest, and is released with no amount; no
read reaches the UI as an ended Snapshot of a round whose result waits to be
released. The evidence store
never evicts the record of a round in flight, nor of a round whose result has
not shown yet; `evidence-full` comes when the store cannot make room for the
bet's record (its count or byte cap passed with no record that may leave, kept
seeds of unknown fate and starts with no receipt counting too), or storage
refuses the write. A result not shown yet holds its place of the depth (`round-exists`). An
evidence store without `setOpenRounds` keeps overlap off (depth 1). Public API, every change additive:
the type `RoundsMessage` (also on the `./controller` entry), the type
`RoundResult`, the value `OVERLAP_MAX_DEPTH`; `PlaySession`'s `depth()`,
`inFlight()`, `onRoundResult()`, `resultShown(roundId)`, `full(free?)` (the
shell's own count of the places taken, for the Bet control), and
`onDepth(listener)` (told once, when the game's `hello` fixed the depth); `GameCapability` gains `"overlap"`;
`RoundState` gains the optional `givenUp` (a round given up, nothing signed)
and the optional `endedAtReceipt` (a round ended at its receipt, no amount);
`ControllerBridge` gains `presented()` and `ControllerBridgeOptions` the
optional `presented` and `onRounds`, for the `rounds` message and the copies
that follow it;
and `EvidenceStore` gains the optional `setOpenRounds(ids)`, which keeps every
round in flight and every result not shown yet. `EvidenceStore.setOpen(id)` is unchanged: an embedder's own
store without `setOpenRounds` keeps working, and the shell then keeps only the
latest round's record open. In the Wrapper, the bet control stays open while a book round
plays, released results show one after another with their own round id and
verify link (a round ended at its receipt keeps its real status and shows
"Round over" with a note to open the verify link, no amount, and the balance
updating; a round whose signed receipt refused it as late with W-86's line,
and one past its start deadline with no receipt, not the newest, as "Round
over", claiming no refund), a full engine's `ROUND_ACTIVE` is worded as the page's own
earlier bets, and the menu lists recent rounds. A game without the capability
plays exactly as before. The Wrapper's size budget is raised by the human for
this change (2026-12-14): the page to 98304 bytes gzip (RFC-011 decision 11)
and the output to 311296 bytes.

A behaviour change for every page, with overlap and without (RFC-011 decision
21, decided 2026-12-14): after a start deadline with no receipt, the round is
still read before anything shows, but W-86's refund line ("the round is
cancelled and your stake is returned") now shows only for a signed late receipt
(`late`, or `not open` after the deadline) or when that read shows a config round `canceled`; for a book round only the receipt does (a read that shows the session `idle` counts as a failed read). When the read fails, or shows the round not over with no receipt,
the round ends for the page with no result (`RoundState.endedAtReceipt`), and
the Wrapper shows "Round over" with a note to open the verify link, the round id
and verify link, no amount, and the balance updating; it claims no refund. A
page without overlap used to show the refund line on any deadline with no
receipt. W-84's recovery of a bet with no answer now stops at 15 s of elapsed
time on the injected clock, a slow read included: its last read is aborted at
that end.
