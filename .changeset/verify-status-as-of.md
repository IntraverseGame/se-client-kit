---
"@intraverse/se-client-contracts": minor
"@intraverse/se-client-wrapper": minor
---

The verifier status page shows when the report was made, from the new field
`asOf`. A report more than 15 minutes old by the reader's clock is "out of
date", not a clean result.

`@intraverse/se-client-contracts` has the verify API document that defines
`asOf` and states the whole check of a `RecordProof`.
