---
"@intraverse/se-client-shell": minor
"@intraverse/se-client-wrapper": patch
---

The shell starts a free bet: `start(bet, grantId?)` sends the grant's id as the
start's `grantId` (the bet is then the grant's stake), and the one resend
repeats it. `RoundState` adds `grantId`, beside `bet`, for a round whose start
carried one, for a config and a book round alike; it is absent on a round paid
from the balance.

The Wrapper words a free-bet round's result from its credit alone, as the
Snapshot's `payout` is the winnings only there: "You won" above 0 (never "Bet
returned" or "Part of your bet returned", whatever the stake) and "You lost" at
0, with the same icons and the state edge's flash on a win only. A round the
shell does not hold is worded from its status, as before.
