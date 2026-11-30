---
"@intraverse/se-client-shell": patch
---

The shell accepts a Snapshot or a Play API error from the Play API only within
the snapshot package's bounds (`checkSnapshotBounds`, `checkPlayProblemBounds`):
one the schema allows but a bound refuses is a malformed response, rejected as a
schema refusal is. `validateChainConfig` also refuses two endpoints of one
source with the same origin as `shared-provider`, whatever their names and
paths.
