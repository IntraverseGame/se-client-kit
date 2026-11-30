---
"@intraverse/se-client-wrapper": minor
---

The verify page in the release artifact recomputes a book round's draw (check
8, #156). When the verify API's answer lists the mode's table (`book.table`, at
most 250,000 rows, each row's position being its index), the page recomputes
the table's Merkle root, entry count, and total weight from the rows, redraws
the row from the revealed seed with the fairness kernel's weighted draw, and
compares both with the answer; a difference is a mismatch, and so is a
multiplier that is not a whole number of hundredths of the bet. A table over
250,000 rows leaves check 8 not checked. The page does not recompute a book
round's payout or its won or lost label (#291), so an ended book round still
does not read "matches": its not-recomputable reason is now "This round's payout
and result were not recomputed", with the result and the payout labelled as the
verify API reports them.
