---
"@intraverse/se-client-contracts": minor
---

Vendor the player-seeded start's contracts: the Snapshot schema `se.snapshot/2`
as `snapshotSchemaV2` with its generated types, and, on the test-only entry, its
vectors (`snapshotV2Vectors`), `round-commitment/v1` (`roundCommitmentVectors`),
and `player-start/v2` with its receipt vectors (`playerStartVectors.v2`). The
Play API document gains the sessionless `submitPlayerStart` operation. The
backend's `se.snapshot/1` schema gained two retryable problem codes,
`PREVIOUS_ROUND_SETTLING` and `RECORDS_BEHIND`, additively (the vendored copy
follows it); no other released schema or vector changes.
