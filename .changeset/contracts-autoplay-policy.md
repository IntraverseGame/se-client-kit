---
"@intraverse/se-client-contracts": minor
---

Sync the Snapshot schema `se.snapshot/2` to the version whose `context` carries
the operator's autoplay rule. The schema adds the optional `context.autoplay`, an
`AutoplayPolicy` of `counts` (1 to 8 round counts, each an integer from 1 to
1000), `minIntervalMs` (0 to 600000), and `requireLossLimit`; absent is off, and
no member is an amount of money. The generated `snapshot-v2` types carry it, the
runtime entry exports the `AutoplayPolicy` type, and the test-only entry adds 15
`se.snapshot/2` vectors (4 valid, 11 invalid). No released vector changes, and
the Play API document is not synced here.
