---
"@intraverse/se-client-play-client": minor
---

`listGrants(transport, options)` reads the free-bet grants the session's player
can use (`GET /play/v1/grants`): one page, a read repeated on a lost
response or a retryable problem, answered as `unknown` for the caller to
validate. Its `pageSize` and `pageToken` options are in the paging entry of
the same release.
