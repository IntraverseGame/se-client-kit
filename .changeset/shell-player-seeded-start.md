---
"@intraverse/se-client-shell": minor
---

Add the player-seeded start. A round under the player-seed rule set checks the
engine's commitment before anything is signed, signs one start, keeps its
evidence, resends it until a receipt is held, and checks the revealed secret.
New: the evidence store (`createEvidenceStore`, `createMemoryStorage`, the key
and size constants, `evidenceOf`, `evidenceFragmentOf`) over a storage port the
host injects, `resendKeptStarts` and `resendKeptStartsAt`, the `roundFailed`
operator message and `OPERATOR_SCHEMA_V2`, the seeded session state and its
types, and the `evidence` and `refuseOldRuleStarts` session options. The
evidence (seed parts, commitment, signed start, receipt, round id) is the only
thing written to storage, and never the key or the token.
