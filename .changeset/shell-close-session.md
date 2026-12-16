---
"@intraverse/se-client-shell": minor
---

`PlaySession.close(leaving?)` ends the session as `end` does and sends its one
close (W-103): with the latest play token, once per session (a second call gets
the first one's answer, and a session that had already ended sends nothing).
`ended`, `unconfirmed` (resent once, never when `leaving`), or `failed`; it never
rejects. With `leaving` it is a `fetch` with `keepalive`. The token is kept only
until the answer is in, and no other call can use it after the close is sent.
