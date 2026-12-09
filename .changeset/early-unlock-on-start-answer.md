---
"@intraverse/se-client-snapshot": minor
"@intraverse/se-client-shell": minor
"@intraverse/se-client-wrapper": patch
---

A book round's next bet unlocks as soon as the start's answer arrives (W-86),
instead of waiting for the Snapshot read after it. The snapshot package adds
`validateStartResult`, which checks the answer's `draw` and `payout` against
the vendored schema. When the receipt accepted the start and both validate, the
shell resolves the start at once: `RoundState.over` is true and
`RoundState.result` gives `won` or `lost` (from the payout) with the answer's
payout. The answer carries no balance and none is derived, so the Wrapper shows
the balance as updating until the read lands. The shell now reads the Snapshot
itself in the background, with W-35's backoff, until the round shows `won` or
`lost`. Those answers reach the UI through `onChange` with the new source
`read`. The shell then runs W-87's checks, including a new agreement check:
a payout value, payout currency, or draw index that differs from the answer
fails the round (`SeededFailure` `agreement`, W-88). If the answer lacks either
member, does not validate, or the receipt did not accept the start, the round
waits for the read as before. Autoplay goes on from the shell's own `over()`.
