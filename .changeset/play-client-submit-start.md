---
"@intraverse/se-client-play-client": minor
"@intraverse/se-client-contracts": minor
---

Add `submitStart` (`POST /play/v1/rounds:submitStart`), which passes a book
round's signed start (`SubmitStartRequest`: `roundId`, the signed
`playerStart`, and `signature`) unread and answers the round's Snapshot as
`unknown`. A lost response and a retryable `503` are repeated with the
identical bytes (retry class `idempotent`): the Play API answers an identical
resend with the round as it stands. `SECOND_START` and `SIGNED_START_FAILED`
are `ProblemError`s, never repeated. The vendored Play API document now has the
`submitStart` operation, with `SubmitStartRequest` and `PlayerStart`, the
Snapshot's `start` and `startReceipt`, `startReceipt` on a problem,
`SECOND_START`, and the redeem answer's optional `previousRound`; its generated
types and `PlayApiOperationRoutes` include them. `startRound`'s description no
longer says that a book game's start with a `keyDelegation` is
`INVALID_ARGUMENT`.
