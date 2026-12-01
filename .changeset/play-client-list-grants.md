---
"@intraverse/se-client-play-client": minor
---

`listGrants(transport, options)` reads the free-bet grants the session's player
can use (`GET /play/v1/grants`): the first page, a read repeated on a lost
response or a retryable problem, answered as `unknown` for the caller to
validate. The transport takes no query, so the server's default page size
applies.
