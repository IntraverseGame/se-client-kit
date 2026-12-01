---
"@intraverse/se-client-wrapper": patch
---

The verify page recomputes a book round's payout and its won or lost label in
check 8, from the row it redraws: the payout is the floor of the base bet (the
bet over the mode's cost, a whole number) times the row's multiplier over 1000,
and the round is won when that multiplier is above 0 and lost only at 0. A
`won` or `lost` book round whose checks all match now reads "matches"; one whose
body carries no table still reads "not recomputed". The payout is shown as the
game's full payout, not the credit.
