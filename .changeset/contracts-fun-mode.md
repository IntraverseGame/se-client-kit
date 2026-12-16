---
"@intraverse/se-client-contracts": minor
---

Synced from the backend's Fun Mode (demo play): `SnapshotV2` `context.mode`
(`"real"` or `"demo"`; the backend sends only `"demo"`), `RedeemResponse.mode`
(`"demo"` only), and `RoundVerification.demo` (`true` only for a demo round),
with the `context-mode-*` Snapshot vectors (one valid, two invalid).

The Play document is synced at the backend's commit, so it also brings the
backend's other changes since the last sync: `SessionContextV2`,
`GameConfigV2` and `StepV2` (`losingIndices`), `AutoplayPolicy`, and
descriptions on `allOf` references.

`startRound` also documents a `429` answer (rate limited).
