---
"@intraverse/se-client-wrapper": minor
---

Play a round under the player's seed: the optional seed before the bet, the
round shown only after the engine's commitment checks, the failed-round and
session-ended states, the resend on a new launch, and the verify link carrying
the player's evidence in its fragment. The evidence is kept in the tab's
`sessionStorage` under `se.evidence.v1.*` and `se.evidence.index.v1` only. The
configuration gains the optional `refuseOldRuleStarts` (W-97), off unless a
build sets it from `PAGES_REFUSE_OLD_RULE_STARTS`, and the verifier's document
the optional `recordEndpoint`; both leave an existing secret valid.
