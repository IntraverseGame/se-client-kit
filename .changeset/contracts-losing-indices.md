---
"@intraverse/se-client-contracts": minor
---

Sync the Snapshot schema `se.snapshot/2` to the version whose steps carry every
loser of a played step. The schema adds the optional
`config.steps[].losingIndices`, at least one integer of at least 0, under the
same rules as `losingIndex`: never on `idle` or `starting`, and on `active` and
`resolving` only on a step with `selectedIndex`. `losingIndex` stays, and the
backend sends it only on a step with exactly one loser. The generated
`snapshot-v2` types carry the member, and the test-only entry adds 8
`se.snapshot/2` vectors (3 valid, 5 invalid). No released vector changes, and
the Play API document is not synced here.
