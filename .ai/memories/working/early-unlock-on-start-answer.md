# Working: Bug fix, unlock on the start's answer

Branch docs/early-unlock-spec.

- Decided 2026-12-09 (human): the small version. Unlock on the validated start
  answer; no derived balance (the backend does not promise `bet.balance` at
  `starting` is net of the stake); the shell reads the Snapshot in the
  background and checks it against the answer (W-87, W-88).
- Built 2026-12-09, waiting for review: `validateStartResult` (snapshot), the
  shell's early resolve (`seeded-result.ts`, `seeded-run.ts`), the agreement
  check (`checkAgreement`, `seeded-core.ts`), the background read
  (`session-follow.ts`, through `session-reads.ts`'s `follow`), the Wrapper's
  render (`session-read.ts`'s overlay, "Updating…" balance, round id held
  back), a changeset. Durable parts promoted to `.ai/memories/architecture.md`.
- Open for review: a terminal read without `payout` or `draw` is not compared
  (W-29: nothing inferred from an absent field); when the shell's read lands,
  the redrawn status heading drops the focus to the body, as any poll's redraw
  does today; the e2e case (T-67) was not run on Windows.
- Review round 1 (REQUEST CHANGES) addressed: the background read now starts
  whenever the result is set (`onResult` from `runStart`, idempotent per round
  in `session-reads.ts`), including after a late commitment; the focus gap,
  the agreement check's skipped absent fields, autoplay's `covers` on the
  `starting` balance, and autoplay not seeing the shell's own read (a void to
  `idle` is noticed only at the next start's refusal) are written into the
  specs (W-55, W-87, W-61). Follow-ups: a redrawn heading keeps the focus;
  autoplay sees the shell's own reads.
- PR review round (2026-12-10), waiting for review: the
  background read stops before its next read once another round is current;
  an earlier round's read in flight no longer replaces the open-round guard's
  Snapshot (`readFor`) and only a read showing it over reaches the UI; the
  run of autoplay sees the shell's own reads; a late result is told at once
  and the Wrapper shows it at the same `version`; an earlier round's failure
  reaches the Wrapper through `onRoundFailed` (`failedRound`); an early ended
  round keeps its id back once the next round is current; `validateStartResult`
  appends issues without a spread; T-67 sends the next bet while the read is
  held. The e2e suite was not run on Windows (its harness needs `ps -A`).
- Delete this file once the branch merges.
