---
"@intraverse/se-client-snapshot": minor
---

Add `checkSnapshotBounds` and `checkPlayProblemBounds`, consumer-side sanity
bounds for a validated value: safe integers for `version`, `step`, the step,
draw, and event indexes, and `blockNumber`; an `optionCount` of at most 256; no
userinfo in a URL; the events' `data` within 32 levels and 10 000 values; and
caps on a Play API error's text. The validators are unchanged.
