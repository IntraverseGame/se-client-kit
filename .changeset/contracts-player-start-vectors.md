---
"@intraverse/se-client-contracts": patch
---

Vendor the backend's signed-start vectors on the test-only entry, as
`playerStartVectors.v1`: `vectors` (the `player-start/v1 vectors`, one signed
`PlayerStart` with its hashes) and `start-receipts` (the
`player-start/v1 receipt vectors`, the engine's `StartIssued` and
`StartReceived`). No released vector changes.
