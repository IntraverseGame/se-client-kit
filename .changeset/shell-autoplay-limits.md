---
"@intraverse/se-client-shell": minor
---

Autoplay run limits (W-61). `AutoplayRequest` takes the optional `lossLimit`
and `winLimit`, base units of the bet's currency as decimal strings above 0.
The run keeps its net (its rounds' payouts less their bets, as a `bigint`) and,
before each next start, stops with the new `AutoplayStop` reasons `win-limit`
(the net profit reached the win limit) and `loss-limit` (losing the next bet
would take the net loss past the loss limit; reaching it exactly is allowed).
A payout in another currency than the bet stops the run with `error`. A
malformed limit is refused `invalid-request`, and a loss limit below the bet
the new `AutoplayRefusal` `loss-limit`, with nothing sent.

Autoplay's policy comes only from the latest validated Snapshot's
`context.autoplay` (`se.snapshot/2`, book rounds, counts strictly ascending),
read by the new `autoplayPolicyOf` (with the `AutoplayPolicy` and
`AutoplayPolicySource` types). A run the policy does not allow (none, a count
it does not offer, a shorter interval, or no loss limit where it requires one)
is refused with the new `AutoplayRefusal` `policy`; a later Snapshot whose
policy no longer allows the run stops it at once with the new `AutoplayStop`
`policy`, the round in flight finishing.
