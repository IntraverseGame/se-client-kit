---
"@intraverse/se-client-shell": patch
---

`validateChainConfig` reads an RPC endpoint URL of `http:` on a loopback host
only in a `local` document, as the game-origin rule already did; in a `preview`
or `production` document an endpoint must be `https:`, else `invalid-endpoints`.
