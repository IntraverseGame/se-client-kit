---
"@intraverse/se-client-wrapper": minor
---

Autoplay per operator and run limits (W-61). The environment configuration's
`autoplay` takes the optional `requireLossLimit` (a boolean) and `operators`,
keyed by entries of `operatorOrigins`, each `false` (no autoplay for that
operator) or a rule of its own; the session's operator, the one the gate
established, gets its entry wholesale, and any other the top-level rule. The
verify page validates the same field by the same rule. The autoplay popover
offers "Stop if down by" and "Stop if up by", read in the bet's currency and
refused rather than rounded, with the loss limit required where the rule says
so; the limit that stopped a run is shown and announced.
