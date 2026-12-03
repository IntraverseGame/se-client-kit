---
"@intraverse/se-client-contracts": patch
---

Vendor the backend's two Solana `signature/` Snapshot vectors on the test-only
entry: `create-round-auth-accept-solana` (a round on Solana cluster 101,
accepted) and `create-round-auth-entropy-chain-id-solana` (the same round naming
cluster 102, refused as `cross-field`). No released vector changes.
