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

The operator channel's accepted `HandshakeOutcome` names the fixed operator
origin: `{ ok: true, operatorOrigin }`, the proven parent's or the accepted
`hello`'s, as the browser serialized it.
