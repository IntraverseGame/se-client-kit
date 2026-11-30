---
"@intraverse/se-client-shell": minor
"@intraverse/se-client-wrapper": patch
---

The Wrapper words a finished round's result from its net outcome: its payout
against the bet the round staked, both compared as `bigint` base units. It reads
"You lost" when the payout is 0, whatever the stake (a zero bet included);
otherwise "You won" only when the payout is above the stake, "Bet returned" when
it equals it, and "Part of your bet returned" when it is below it, each with its
icon and text alternative; the state edge flashes on a win
only. Before, a book round that paid ×0.5 on a €0.20 stake read "You won €0.10".
When the stake is not known (a round the shell does not hold) or the Snapshot
carries no payout, a `lost` round reads "You lost" and a `won` one "Round over",
with the payout and no verdict, as a ×0.5 round cannot be told from a win.
A zero payout shows no "Payout" row on a `won` Snapshot either, as it did not on
a `lost` one, so "You lost" never carries "€0.00".

`RoundState` adds `bet`: the bet the round's start sent (`value` in base units
and `unit`), for a config and a book round alike.
