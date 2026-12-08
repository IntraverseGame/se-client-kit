---
"@intraverse/se-client-play-client": patch
---

A `429` or `503` with no problem body now carries its `Retry-After` on
`ProtocolError` (`retryAfterMs`), and a resent player start waits it as it does
for a problem body.
