---
"@intraverse/se-client-play-client": minor
---

`closeSession(transport, options)`: `POST /sessions:close` with the play token
as the bearer and no body, sent once. It never rejects, so no error carries the
token: `ended` for `200` and for `401 SESSION_REVOKED` or `SESSION_EXPIRED`
while `options.tokenLive()` holds (a `401` on a token past its deadline
confirms nothing), `unconfirmed` for `401 UNAUTHENTICATED`, and `failed` for
anything else. `PlayRequest` gains `keepalive` and `RequestInitLike` gains
`keepalive`, for a close sent as the page is left. `PLAY_ROUTES` gains
`closeSession`.
