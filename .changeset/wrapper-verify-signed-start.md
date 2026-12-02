---
"@intraverse/se-client-wrapper": minor
---

The verify page in the release artifact now checks a signed-start book round:
checks 5 to 7 read its signed start (the signed `secretHash` against the
round's commitment, the signed slot read by a quorum of Solana endpoints
against the signed `blockhash` and `cluster`, and the seed recomputed from the
client seed), and a new check 11, "Signed start", compares the signed round,
currency, and stake with the round and its signature with the round's action
key under the configured draw registry domain. A slot read that fails is
reported as "could not be verified", never as a mismatch. The labels are
provisional; the on-chain draw record is still pending, and the session is
not verified.
