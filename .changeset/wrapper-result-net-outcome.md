---
"@intraverse/se-client-shell": minor
"@intraverse/se-client-wrapper": patch
---

The Wrapper words a finished round's result from its net outcome: its payout
against the bet the round staked, both compared as `bigint` base units. It reads
"You won" only when the payout is above the stake, "Bet returned" when it equals
it, "Part of your bet returned" when it is above 0 and below it, and "You lost"
at 0, each with its icon and text alternative; the state edge flashes on a win
only. Before, a book round that paid ×0.5 on a €0.20 stake read "You won €0.10".
When the stake is not known (a round the shell does not hold) or the Snapshot
carries no payout, the status words the result, as before.

`RoundState` adds `bet`: the bet the round's start sent (`value` in base units
and `unit`), for a config and a book round alike.
