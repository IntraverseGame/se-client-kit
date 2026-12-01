---
"@intraverse/se-client-contracts": patch
---

Sync the verify API document (`/verify/v1`) to the version whose
`RoundVerification.status` description names the four `book-draw` vectors
(`payout-zero-multiplier`, `payout-floor-to-zero`, `payout-bet-max`,
`payout-multiplier-max`) that pin the won or lost multipliers and their
payouts. Only that doc comment of the generated `verify.ts` changes; no type,
field, or vector changes.
