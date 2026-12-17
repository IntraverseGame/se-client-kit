---
"@intraverse/se-client-play-client": minor
---

The redeem answer may carry `controls`, the game-owned HUD's grant for the
session (RFC-013): `redeemLaunchCode` returns `controls: true` when the answer's
`controls` is an object, and leaves it out otherwise; an answer without it
redeems as before.
