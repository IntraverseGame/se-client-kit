---
"@intraverse/se-client-snapshot": minor
---

Add the validator for `se.snapshot/2` (`validateSnapshotV2`) and the version-
agnostic `validateAnySnapshot` and `validateAnyPlayProblem`, with the narrowed
types (`ValidSnapshotV2`, `ValidPlayProblemV2`, and one per status) and the
helpers `commitmentOf`, `hasCommitment`, `seedHashOf`, `openingRecordOf`,
`acceptedReceipt`, `isAcceptedStart`, `isNewRound`, and `isNewDrawRound`.
`validateSnapshot` still accepts `se.snapshot/1` only; the bounds check covers
both versions.
