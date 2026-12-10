---
"@intraverse/se-client-wrapper": patch
---

From 40rem to 50rem, where the start slot stays 11rem with the autoplay segment,
a Turbo button in the same slot no longer pushes the segment out of the bar:
beside it the segment narrows to 2.75rem and the start control's label is set at
0.75rem. In that band a busy start control keeps 1.5rem for its spinner, set
0.5rem from its end, so the label fits at rest and clear of the spinner while a
run goes.
