---
"@intraverse/se-client-snapshot": minor
---

`validateSnapshotV2` accepts a step's `losingIndices` (every loser of a played
step) where the synced `se.snapshot/2` schema allows it, and refuses it where
the schema does not. `checkSnapshotBounds` checks the new member too: each item
a safe integer, and at most `MAX_OPTION_COUNT` items.
