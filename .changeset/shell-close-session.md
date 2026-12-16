---
"@intraverse/se-client-shell": minor
---

`PlaySession.close(leaving?)` ends the session the moment it is called, as `end`
does (also while a token refresh is in flight), and sends its one close
(W-103): a `keepalive` fetch with the latest play token, once per session (a
second call gets the first one's answer, and a session that had already ended
sends nothing). It answers `ended`, `unconfirmed` (resent once, never when
`leaving`), or `failed`, and never rejects. Only the close keeps the token,
until its answer is in; no other call can use it.
