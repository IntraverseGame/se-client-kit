---
"@intraverse/se-client-wrapper": minor
---

The verify page in the release artifact now recomputes check 5 (commitment and
reveal) and check 7's seed and each played step's losing options for a config
round of any shape, such as Cash or Crash, not only one step of two options.
The losers come from StepsDerive over the game's terms and the path the round
played, and are compared with the verify API's replay. The payout and the won,
lost, or cashed-out status of such a round are not recomputed by this change
(#290; the steps payout entry of the same release builds it), so on its own
the page would not say such a round "matches": it shows "This round's payout and
status were not recomputed" with the result and the payout labelled as the
verify API's. This replaces the page's earlier "cannot be recomputed" state for
another shape. A one-step, two-option round is checked and shown as before.
