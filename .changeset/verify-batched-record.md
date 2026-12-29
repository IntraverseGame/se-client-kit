---
"@intraverse/se-client-contracts": minor
"@intraverse/se-client-play-client": minor
"@intraverse/se-client-signing": minor
"@intraverse/se-client-wrapper": minor
---

The verify page checks a round whose record the engine wrote in a signed batch.
Check 20 still reads the round from its registry first. When the registry holds
none and the evidence says `batched`, the page checks the engine's signed
statement of the record, its path to the batch's root, and the signed batch
head, then reads the root from the `RecordRootRegistry` contract and, for a
config round, the registered terms. A pass needs the root on chain; a served
statement alone never passes. A declared delay is shown and changes no result.

Check 20 no longer fails a config round that never started: such a round has no
record. It fails a book round served as `canceled`: a book round has no cancel.

The verify page's configuration gains the optional `recordRootRegistry`, the
contract's address. Without it a batched record is "not checked". Set it only in
the verifier's document: the Wrapper refuses it as an unknown field. The page
and the status page accept the new fields `playerSeed.records`,
`recordIncident`, and `incidents`.

The deploy order of batched records: the server deploys first, with batched
records off; then the kit; then batched records are turned on.

`@intraverse/se-client-signing` gains `hashRecordStatement`, `hashBatchHead`,
`recoverRecordStatement`, and `recoverBatchHead`, with the types
`RecordStatement` and `BatchHead`.

`@intraverse/se-client-contracts` has the verify API document with a batched
round's `playerSeed.records`, `recordIncident`, and the verifier status route,
and its types. `VERIFY_ROUTES` of
`@intraverse/se-client-play-client` names that route, `getVerifierStatus`.
