---
"@intraverse/se-client-contracts": patch
---

Sync the verify API document (`/verify/v1`) to the version whose `Entropy`
description says the height is the block on an EVM chain or the slot on Solana.
No schema change: the generated types differ only in that doc comment.
