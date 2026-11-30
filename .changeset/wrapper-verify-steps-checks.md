---
"@intraverse/se-client-wrapper": minor
---

The verify page in the release artifact now recomputes check 5 (commitment and
reveal) and check 7's seed and each played step's losing options for a config
round of any shape, such as Cash or Crash, not only one step of two options.
The losers come from StepsDerive over the game's terms and the path the verify
API's replay played, and are compared with the replay's. The payout and the won,
lost, or cashed-out status of such a round are still not recomputed (#290), and
which steps and options the player took is the verify API's own replay, not
checked against the signed actions (#292), so the page never says such a round
"matches": it shows "This round's payout and status were not recomputed" with
the result and the payout labelled as the verify API's. This replaces the page's
earlier "cannot be recomputed" state for another shape. A one-step, two-option
round is checked and shown as before.
