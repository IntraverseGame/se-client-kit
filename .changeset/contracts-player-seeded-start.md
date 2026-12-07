---
"@intraverse/se-client-contracts": minor
---

Vendor the player-seeded start's contracts: the Snapshot schema `se.snapshot/2`
as `snapshotSchemaV2` with its generated types, and, on the test-only entry, its
vectors (`snapshotV2Vectors`), `round-commitment/v1` (`roundCommitmentVectors`),
and `player-start/v2` with its receipt vectors (`playerStartVectors.v2`). The
Play API document gains the sessionless `submitPlayerStart` operation. No
released schema or vector changes.
