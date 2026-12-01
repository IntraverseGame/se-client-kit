---
"@intraverse/se-client-play-client": minor
---

`listGrants(transport, options)` takes the Play API document's two optional
query parameters: `pageSize` (1 to 100; the server's default is 50) and
`pageToken` (the previous page's `nextPageToken`, opaque). New public API:
`ListGrantsOptions`, and an optional `query` on `PlayRequest`, a record of text
values the transport writes percent-encoded after the path. The query is kept
apart from the path, so an error's message and JSON form still carry the path
only, never a page token.
