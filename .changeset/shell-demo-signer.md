---
"@intraverse/se-client-shell": minor
---

Demo rounds (Fun Mode, ADR-021). `SessionConfig` gains the optional
`demoSigner`, read by `validateSessionConfig` (`invalid-signer` at `demoSigner`
when present and not a non-zero address). The commitment check chooses the
signer and the registry domain by the Snapshot's `context.mode`: `"demo"` pins
`demoSigner` and the domain derived from it (`chainId` `0x44454D4F`, the signer
as `verifyingContract`); a demo round with no `demoSigner` is refused as
`signer`, a demo round signed by the real key and a real round signed by the
demo key as `signature`. `CheckedCommitment` gains `signer`, and the start
receipt is checked against it. `resendKeptStarts` accepts a kept book commitment
signed under either pin.
