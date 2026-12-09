---
"@intraverse/se-client-wrapper": minor
---

Autoplay per operator and run limits (W-61). Autoplay's policy now comes only
from the validated `se.snapshot/2` Snapshot's `context.autoplay` (its counts,
its interval, and whether a loss limit is required); without it, on a
`se.snapshot/1` Snapshot, or with counts not strictly ascending, autoplay is
off, and a later Snapshot that changes or removes it takes effect at once. The
environment configuration's `autoplay` field is deprecated and ignored: a
document in its released shape still loads, and a malformed one is still
refused, alike on the verify page. A deployment that turned autoplay on through
the environment field loses it until the backend serves `context.autoplay`. The autoplay popover offers "Stop if down
by" and "Stop if up by", read in the bet's currency and refused rather than
rounded, with the loss limit required where the policy says so; the limit that
stopped a run is shown and announced.
