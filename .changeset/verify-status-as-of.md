---
"@intraverse/se-client-contracts": minor
"@intraverse/se-client-wrapper": minor
---

The verifier status page shows when the report was made, from the new field
`asOf`; an answer without it is still shown. Release it with the status page
itself: a page that does not know the field says "Status unavailable".

`@intraverse/se-client-contracts` has the verify API document that defines
`asOf` and states the whole check of a `RecordProof`.
