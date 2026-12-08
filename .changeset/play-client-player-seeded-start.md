---
"@intraverse/se-client-play-client": minor
---

Add `submitPlayerStart`, the sessionless signed start of a player-seeded round,
with its request and response types, and the `resend` retry class: a lost
response, a timeout, and any `429` or `503` are repeated with the same bytes
with no attempt limit, at least 250 ms apart and no sooner than the response's
`Retry-After` (capped at 60 s); the caller's signal or `notAfterMs` stops it.
Every problem now carries the parsed `Retry-After` as `retryAfterMs`, and a bet
refused before anything moved is answered once by the `start` class.
