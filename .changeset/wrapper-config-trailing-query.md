---
"@intraverse/se-client-wrapper": patch
---

The environment configuration document refuses a URL with a lone trailing `?` or
`#` in `playApiBaseUrl`, `verifyBaseUrl`, `verifyApiBaseUrl`, and the origins,
and refuses two RPC endpoints of one source that share an origin
(`shared-provider`).
