---
"@intraverse/se-client-contracts": patch
---

The test-only entry adds the kernel set `kernel/public/v1/book-seed` (as
`kernelVectors.v1["book-seed"]`): the seed of a signed-start book round,
`SHA-256("RFC021/seed/v1" || roundId || blockhash || secret || clientSeed)`.
