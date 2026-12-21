# RFC-011 — Overlapping book rounds

- Status: draft. The design is in
  [overlapping book rounds](../../specs/wrapper/overlapping-book-rounds.md) and
  [ADR-018](../../decisions/ADR-018-the-overlap-capability-and-rounds-message.md);
  the specs are canonical.

## Problem

The backend lets a session of a book game hold several open rounds, up to a
limit the game version declares (the backend's ADR-075, named only). No
player-facing contract carries that limit. Three answers mean something new: a
bet may be accepted while a round is open; `ROUND_ACTIVE` means every slot is
taken and the Snapshot it embeds is the session's **oldest** open round; and
`GET /play/v1/snapshot` shows the session's **newest** open round, with no read
of one round by its id. The kit does not depend on which round a read or a
`ROUND_ACTIVE` shows: it observes every Snapshot by the round id it names, so a
different choice by the engine costs playback and checks, never money. The
backend is asked to state it in the published Play API document.

The kit sent one start at a time: the session holds one round (W-22), the
Wrapper shows one, and both the Wrapper and the game's bridge drop a Snapshot
whose `version` is lower than the last one taken (W-29). A book round has no
move after its start and its rounds share no state, so nothing needs them to be
serial, and bets that go without waiting for the rounds before them overlap the
bet and the signed-start round trips.

## Proposal (as accepted)

It changes no Play API call, no signed message, and no vendored contract. It
adds one capability and one message to `se.controller/1` (ADR-018) and changes
how the shell's session holds rounds. It touches the money path, so each rule is
the shell's check, not a hint to the UI.

1. **The opt-in is the game's:** the `overlap` capability, acknowledged by a
   `rounds` message that carries the depth (ADR-018).
2. **Manual bets overlap; a run of autoplay is always serial** (W-61). A change
   needs a new RFC.
3. **The depth is a fixed 8**, and 1 when the embedder's evidence store has no
   `setOpenRounds`. Nothing is learned from `ROUND_ACTIVE`, and the page neither
   backs off nor throttles: the engine decides how many rounds a session holds
   and its refusal is shown.
4. **Bets may go in parallel**: a bet does not wait for the answer of an earlier
   bet. An overlapped round is played back from its start's answer.
5. **The bar shows results one after another, in bet order.** A round's id and
   verify link show with its result, and the menu keeps a list of the page's
   recent rounds.
6. **A round that is not the newest waits 30 seconds for its commitment** (the
   shell's existing bound), then is given up. "Newest" means last in bet order
   among the rounds the page holds; a round with no commitment is given up as
   soon as it is both no longer the newest and past its 30-second wait,
   whichever comes later. A given-up round is never signed, however its
   commitment shows later (`ROUND_ACTIVE`'s embedded round included). The notice
   reads "This round was not prepared in time. No bet was signed for it."
7. **After a failed check,** every round not yet signed is given up and every
   round already signed is followed to its result.
8. **A round that is not the newest ends at its receipt** when its start's
   answer gives no valid result, or, if it was the newest then, as soon as it
   stops being the newest. The newest round keeps W-86's wait for the read. Such
   a round has its own state on the bar: its real status is kept, the heading
   reads "Round over", the detail reads "Result not shown here — open the verify
   link to check it.", no amount shows, and the balance shows as updating.
9. **No refund is claimed without proof:** after a start deadline with no
   receipt, the refund line shows only for a signed late receipt or a read that
   shows the round cancelled; otherwise the page shows the state of point 8.
   This amends W-86 for pages without overlap too.
10. **`rounds` is sent when the shell has its first validated Snapshot** (W-53),
    whether or not a `snapshot` message goes to the game.
11. **A Snapshot read that shows an open round the page does not hold** is left
    as it is.
12. **The gap is accepted:** for an overlapped round, neither the page nor the
    verify page checks the draw and payout the page showed against the recorded
    round, and W-85's closed list is not extended to hold them.
13. **The Wrapper's page budget** is at most 98304 bytes gzip, with a raw output
    limit of 311296 bytes.

The rules it amends are in the specs: the shell's `busy` and `round-exists`
rules (for an `overlap` session only), W-22, W-29, W-38, W-39, W-40, W-54, W-42,
W-55, W-57, W-61, W-84 to W-88.
