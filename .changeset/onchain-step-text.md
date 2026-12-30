---
"@intraverse/se-client-contracts": patch
---

The recorded verify bodies of a steps game carry the text the backend now sends for the `onchain_record` check: the answer does not compare the round with its on-chain record. The old text said that on-chain anchoring is not live, which is no longer true. Only that sentence changes, in five vectors.
