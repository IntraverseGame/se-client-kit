---
"@intraverse/se-client-wrapper": patch
---

The verify page in the release artifact now recomputes the status and the
payout of a round of more than one step (such as Cash or Crash) in check 7, from
the game's terms, the signed path, the closing action, and the bet the backend
signed, as the kernel's published steps payout vectors and the verify API
document state them: a losing pick is lost and pays 0, a cash-out or a
surviving last pick is won and pays the schedule's payout, a time limit after a
surviving pick pays the schedule's payout, won at or above the bet and lost
below it, and a cancel is canceled. A round whose check 10 matched and whose
status and payout match now reads "matches"; a mismatch names check 7. An end
the sources do not cover (a cash-out with no survived pick, a time limit beside
a closing action, a list that stops at a surviving pick with no time limit)
still reads "This round's payout and status were not recomputed", and check 7
says why. The payout is shown as the game's full payout, never the credit, for
every round the page recomputes.
