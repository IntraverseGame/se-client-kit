---
"@intraverse/se-client-shell": minor
"@intraverse/se-client-wrapper": patch
---

`PlaySession.places()` (new, additive) returns the places of the overlap depth still free: the depth less the rounds in flight, the ended rounds queued behind an earlier one, and the released results not yet shown. The Wrapper takes the rounds a press of several offers and starts from it, so a press never starts more rounds than the shell accepts.
