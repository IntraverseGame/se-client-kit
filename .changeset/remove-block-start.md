---
"@intraverse/se-client-shell": minor
"@intraverse/se-client-snapshot": minor
"@intraverse/se-client-signing": minor
"@intraverse/se-client-contracts": minor
"@intraverse/se-client-wrapper": minor
"@intraverse/se-client-play-client": minor
---

Remove the `block` start path and every chain read. The shell no longer starts
a round under `se.snapshot/1`, signs `CreateRoundAuth` checks, signs a required
cancel, signs a book round's `block` start, resends a lost start, or reads a
chain: `validateChainConfig`, `RpcTransport`, the tip check
and the delegation check are replaced by `validateSessionConfig`. The
environment configuration refuses `rpcEndpoints`, `entropyChainKind`,
`entropyChainId`, `minRpcQuorum`, `tipLagMargin`, and `refuseOldRuleStarts`. The
verify page checks an old round from the block value stored with it, says it did
not check that value against the chain, and links to a public explorer. The
vendored `entropy/v1/solana` vector sets are retired from `contracts` (ADR-015,
decision 6); the Snapshot vectors of old rounds stay.

The shell no longer signs or re-issues a cancel, and `RoundActions` loses
`resend` (a lost move or cash-out is sent again once, by a read of the round).
A book Snapshot answering a config round's move is now reported as a changed
session, as it is for a start. The refusal line of a `SIGNED_START_FAILED`
alert is replaced by the engine's last start problem in the round's details.

`play-client` drops `submitStart` (`POST /play/v1/rounds:submitStart`) and
`SubmitStartRequest`: the Play API document no longer has the operation. A
player-seeded round's start goes through `submitPlayerStart`.
