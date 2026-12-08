---
"@intraverse/se-client-signing": minor
---

`signing` adds `hashNewRound` (a round's `created`,
`keccak256(abi.encode(newRound))`), `hashRandomnessTarget`, and `hashReady`
(`T_0`, `keccak256(abi.encode(created, seedHash))`), with the types
`NewRound`, `RandomnessTarget`, and `Ready`.
