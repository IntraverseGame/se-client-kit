---
"@intraverse/se-client-signing": minor
---

Add the signed start of a book round, under the draw registry's EIP-712 domain
the caller passes in: `playerStartHash` (a `PlayerStart`'s `startHash`, its
EIP-712 digest), `signPlayerStart` (signs it with a signer's `sign` and returns
`{ startHash, signature }`), `recoverPlayerStart` (the address a signature
recovers to), and `verifyStartIssued` and `verifyStartReceived` (whether the
engine's `StartIssued` or `StartReceived` signature is the given runtime
signer's: `false` for any other signer, domain, or message; a malformed value
or a non-canonical signature throws a `SigningError`). With the types
`PlayerStart`, `SignedPlayerStart`, `StartIssued`, and `StartReceived`. A
`PlayerStart`'s `slotSource` is 1 or 2 only, and its `stake` and `slot`, and an
issuance's `expiresAt` (whole unix seconds), are a `bigint` or a decimal string
within `uint128` and `uint64`; anything else is `invalid-input`.
