---
"@intraverse/se-client-wrapper": patch
"@intraverse/se-client-play-client": patch
---

The verify page in the release artifact checks a Coin Flip round's payout
against the bet the backend signed in `newRound` (its amount and currency), not
the bet the verify API reports: a body whose bet differs, or a round with no
signed authorization, now fails check 7 and reads as a mismatch. A round that
matches now says in its heading when the player's pick (a won or lost round) or
cancellation (a canceled round with no signed cancel the round's key made) is
not authenticated by a signed action, since the page does not yet derive the
path from the signed actions. Check 6 sends each EVM call as the Solana read
does (no redirect, no referrer, only HTTP 200) and reads at most 1 MiB of an
answer. The configuration refuses two endpoints of one source on the same
origin. Text from the verify API (a notice, a signed action's text, a mode, a
check's detail) is shown with control and bidirectional characters written as
`[U+XXXX]`.

`play-client` reads the Play API base and each request path as the URL parser
writes them: the transport refuses a base with a backslash, a dot segment
(encoded or not), an encoded host, or an encoded `/` or `\`, and a path with a
backslash, an encoded dot segment, or an encoded `/` or `\`, instead of passing
it to `fetch`.
