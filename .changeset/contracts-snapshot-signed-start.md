---
"@intraverse/se-client-contracts": minor
---

Sync the Snapshot schema `se.snapshot/1` and the Snapshot vectors to the
version that carries a book round's signed start (RFC-008). The Snapshot gains
the optional `start` (`BookStart`: `secretHash`, the reserved `stake`, the
engine's `fallback` slot and blockhash as `BookStartFallback`, the deadline
`expiresAt`, and the engine's `issued` signature), allowed only on a `starting`
`playback` Snapshot of a `book` round, and the optional `startReceipt`
(`StartReceipt`: `startHash` and `signature`), which `PlayProblem` may carry
too; the closed `ErrorCode` list gains `SECOND_START`. The runtime entry
exports `BookStart`, `BookStartFallback`, and `StartReceipt`. The test-only
entry adds the valid vectors `book-signed-start-awaiting` and
`book-signed-start-receipt` and the invalid vectors `book-signed-start-on-won`
and `book-signed-start-stake-missing`. No vendored vector changed. The Play API
document is not synced yet.
