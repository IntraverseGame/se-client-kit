---
"@intraverse/se-client-wrapper": patch
---

The environment configuration document accepts `http:` on a loopback host in
`playApiBaseUrl`, `verifyBaseUrl`, `verifyApiBaseUrl`, `gameOrigins`, and
`operatorOrigins` only when its `environment` is `local`, as `signingPageOrigin`
and the RPC endpoints already did; a `preview` or `production` document must
use `https:` in each of them.
