---
"@intraverse/se-client-shell": minor
---

A book round whose `starting` Snapshot carries `start` now gets its signed
start (W-75 to W-81, RFC-008). The shell verifies the engine's `StartIssued`
against `runtimeSigner` under the draw registry domain, which
`validateChainConfig` now reads from the optional `drawRegistryDomain`
(refused as `invalid-domain` at that field when malformed). It checks the round,
the session, the currency, and the stake (the bet times the mode's cost, exact;
the cost is 1 unless the session's new `modeCost` lookup says otherwise), takes
the player's seed or 32 fresh bytes, and reads a finalized Solana slot from the
configured `solana` endpoints with the tip check's quorum (`getSlot`, then
`getBlock`; the public `RpcCall` gains `getBlock`), falling back to the
engine's slot. Before the signed deadline it signs one `PlayerStart` per round,
sends it to `rounds:submitStart`, resends the identical bytes once after a lost
answer, never retries a refusal, and keeps a receipt only when it verifies.
Without a pinned draw domain, a `solana` source, or a passing check, nothing is
signed and the round fails verification (`RoundState.failure` `signed-start`,
with `startFailure`). `RoundState.signedStart` gives the seed, the slot, the
`startHash`, the receipt, and a refusal; `PlaySession.setClientSeed` sets the
player's seed for the next start; `SessionParts` takes `seedRandom` and
`modeCost`. Everything is kept in memory only: a reload signs nothing for an
earlier round.
