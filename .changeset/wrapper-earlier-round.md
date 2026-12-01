---
"@intraverse/se-client-play-client": minor
"@intraverse/se-client-shell": minor
"@intraverse/se-client-wrapper": minor
---

The Wrapper shows the player's earlier round after a relaunch. `play-client`'s
`redeemLaunchCode` returns the redeem answer's optional `previousRound` (a round
id, a status, and `closeReason` and `payout` when present) when it meets the Play
API's design, and drops one that does not without failing the redeem; its answer
type is `RedeemedSession`. The shell's session gives it as `previousRound()`,
fixed at the open. At `idle` the Wrapper words it by its status as of the launch,
led by "As of launch", with the round's id, a copy control, and the verify page's
link, until a round of the page shows; nothing is stored.
