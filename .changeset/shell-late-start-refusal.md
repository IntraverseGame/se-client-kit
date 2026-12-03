---
"@intraverse/se-client-shell": patch
"@intraverse/se-client-wrapper": patch
---

Keep a late start's void as the signed start's refusal (#337). The backend
voids a start that arrived after its deadline with a retryable 503
`PREPARATION_TIMEOUT` whose detail is `START_TIMEOUT`; once W-80's repeats of
a 503 have run out, the shell now keeps that answer as `signedStart.refusal`, and the
Wrapper's failure alert shows W-81's line "The engine's deadline for this start
passed:" with the code and the detail. A retryable `PREPARATION_TIMEOUT` with
any other detail keeps no refusal, as before.
