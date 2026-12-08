---
"@intraverse/se-client-wrapper": minor
---

The verify page in the release artifact reads book rounds (#156, V-18 to
V-21). A verify API body with `book` is a book round, and one with `book` and a
signed creation authorization, ready evidence, or signed actions is refused as
an API error. For a book round the page recomputes the round secret's
commitment (check 5, replayed against the kernel's `round-secret-hash`
vectors), the block value stored with the round, said not to be checked
against the chain (check 6), and the seed (check 7); checks 2 to 4 do not apply; the
payout is shown as not checked. An ended `won` or `lost` book round reaches a new
not-recomputable reason, with its result and payout labelled as the verify API
reports them; a `canceled` one is read under the `canceled` rules. Check 8 (the
draw) now recomputes the row and the table's commitment, and the reason reads
"This round's payout and result were not recomputed"; see
wrapper-verify-book-draw.
