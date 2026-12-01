---
"@intraverse/se-client-wrapper": patch
---

The verify page in the release artifact now checks the engine's signed close
statement of a config round (the verify API's `closeAuthorization`; item 10 of
check 10, #292). The page recomputes its digest, recovers the signature to the
pinned runtime signer under the registry pair the round's signature check
selected, and compares the statement's last action with the last signed action
it recomputed (32 zero bytes when the round ended with no action), its payout
with the payout it recomputed, and its time-limit flag with the round's
`closeReason`. When these match, the round reads "matches" and says that the
engine's close statement names the last signed action, so no later action was
dropped; the statement's result hash is shown as not checked, since the
document does not say what it is computed from, and its expiry is never
compared. A statement that does not fit, or that names an action the list does
not hold, makes check 10 and the verdict a mismatch. A round with no close
authorization (a canceled round, an older answer) is unchanged: the page still
says it did not check that the list of signed actions is complete.
