---
"@intraverse/se-client-shell": patch
"@intraverse/se-client-wrapper": patch
---

Keep a late start's void as the signed start's refusal (#337). The backend
voids a start that arrived after its deadline with a retryable 503
`PREPARATION_TIMEOUT`. When that answer carries the detail `START_TIMEOUT`, the
shell now keeps it as `signedStart.refusal` once W-80's repeats of a 503 have
run out, and the Wrapper's failure alert shows W-81's line "The engine's
deadline for this start passed:" with the code and the detail. The backend
sends no detail on a 5xx problem today, so the line shows only once it does;
until then, and for a retryable `PREPARATION_TIMEOUT` with any other detail,
no refusal is kept, as before.
