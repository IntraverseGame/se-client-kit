---
"@intraverse/se-client-signing": minor
---

Add the player-seeded start (`player-start/v2`, `round-commitment/v1`): the
seed's hashes and mix (`hashPlayerSeed`, `hashRoundSeed`, `hashRoundSecret`,
`mixPlayerSeed`, `roundSeed`, `typedSeedHex`), the player's start
(`playerSeedStartDigest`, `hashPlayerSeedStart`, `signPlayerSeedStart`,
`recoverPlayerSeedStart`, `verifyPlayerSeedStart`), the engine's commitment
(`roundCommitmentDigest`, `verifyRoundCommitment`, `checkRoundCommitment`) and
receipt (`hashStartReceipt`, `verifyStartReceipt`), `configTranscriptRoot`,
`sha256`, and the verify link's evidence fragment (`buildEvidenceFragment`,
`parseEvidenceFragment`), all replaying the vendored vectors. No released
function changes.
