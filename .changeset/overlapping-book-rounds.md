---
"@intraverse/se-client-shell": minor
"@intraverse/se-client-wrapper": minor
---

Overlapping book rounds (RFC-011, ADR-018, W-100). The controller protocol
gains the `overlap` capability: a game's `hello` may declare it beside `inset`
and `turbo`, and the bridge then sends one
`{ schema: "se.controller/1", type: "rounds", depth }`, right after the first
`snapshot` message that follows the accepted `hello`: depth 8
(`OVERLAP_MAX_DEPTH`) in a book session, 1 otherwise. Only the first valid
`hello` counts. With depth above 1 a manual bet goes beside the rounds in flight,
each round is held by its id, its result comes from its own start's answer, and
results reach the UI and the game in bet order; the bridge compares `version`
within one round for such a game. A start is refused `round-exists` when every
place of the depth is taken or when a free bet would join a round in flight,
and autoplay stays serial (`busy` with a round in flight). A round that is not
the newest and has no commitment after the 30 s wait, and every unsigned round
after a failed check, is given up and never signed. The evidence store
never evicts the record of a round in flight, nor of a round whose result has
not shown yet; when they fill it, a bet is refused `evidence-full` until results
show. A result not shown yet holds its place of the depth (`round-exists`). An
evidence store without `setOpenRounds` keeps overlap off (depth 1). Public API, every change additive:
the type `RoundsMessage` (also on the `./controller` entry), the type
`RoundResult`, the value `OVERLAP_MAX_DEPTH`; `PlaySession`'s `depth()`,
`inFlight()`, `onRoundResult()`, `resultShown(roundId)`, `full(free?)` (the
shell's own count of the places taken, for the Bet control), and
`onDepth(listener)` (told once, when the game's `hello` fixed the depth); `GameCapability` gains `"overlap"`;
`RoundState` gains the optional `givenUp` (a round given up, nothing signed);
and `EvidenceStore` gains the optional `setOpenRounds(ids)`, which keeps every
round in flight and every result not shown yet. `EvidenceStore.setOpen(id)` is unchanged: an embedder's own
store without `setOpenRounds` keeps working, and the shell then keeps only the
latest round's record open. In the Wrapper, the bet control stays open while a book round
plays, released results show one after another with their own round id and
verify link, a full engine's `ROUND_ACTIVE` is worded as the page's own
earlier bets, and the menu lists recent rounds. A game without the capability
plays exactly as before. The Wrapper's size budget is raised by the human for
this change (2026-12-14): the page to 98304 bytes gzip (RFC-011 decision 11)
and the output to 311296 bytes.
