# RFC-010 — Play controls, part 2

- Status: active, with one open question (Q1). The outcome is in W-61 of
  [the single screen](../../specs/wrapper/the-single-screen.md), the autoplay
  run of [the shell spec](../../specs/client-kit/the-shell-package.md), the
  [configuration](../../specs/wrapper.md#configuration) of the Wrapper spec, and
  [ADR-017](../../decisions/ADR-017-the-turbo-capability-and-settings-message.md).
  The specs are canonical.

## Problem

- Autoplay (W-61) needs a rule per operator: one deployment can serve operators
  in markets with different rules, and some forbid autoplay or require a loss
  limit. The party that knows the market's rules is the backend, not the
  Wrapper's deployment.
- A run has a count and nothing else to bound it: the player cannot say "stop if
  I am down by this much" or "stop when I am up by this much". A loss limit is a
  player-protection control; the shell, which holds every number it needs
  (W-34), must enforce it, not the UI.
- The bar has no turbo control, and a game cannot show a control in the
  Wrapper's bar, so every game would draw its own, each in a different place.

## Proposal (as accepted)

No Play API change. It touches money loops (A and B), so each rule is a check
that belongs to the shell; the Wrapper offers the controls and builds the
request.

### A. Autoplay per operator

- The backend owns each operator's autoplay policy and sends it in the Snapshot
  as the optional **`context.autoplay`** of `se.snapshot/2`:
  `{ counts, minIntervalMs, requireLossLimit }`. The `snapshot` validator turns
  it into a typed value.
- **A missing policy means autoplay off**, and so does a policy whose `counts`
  are not strictly ascending; the shell does not repair it. Otherwise the policy
  has the bounds of the shell's autoplay request (`counts` 1 to 8 whole numbers
  from 1 to 1000, `minIntervalMs` 0 to 600 000).
- The shell refuses a run whose count is not one of the policy's `counts`, whose
  interval is under `minIntervalMs`, or, when `requireLossLimit` is `true`, that
  has no loss limit. The Wrapper shows the autoplay panel only with a usable
  policy and offers its `counts`. The shell reads the policy again from every
  Snapshot; a run it no longer allows stops at once with stop reason `policy`
  (the round in flight finishes, and restoring the policy resumes nothing). A
  refusal to start uses the reason `policy` too.
- The policy is read only from a `se.snapshot/2` Snapshot of book rounds. The
  source is the Snapshot alone: a launch outside an operator's frame gets
  whatever policy its Snapshot carries. The Wrapper never reads the switch from
  the operator's `hello`.
- The environment document's `autoplay` field is accepted but ignored and
  deprecated. The verify page does not use the policy (V-3).

### B. Limits on a run

- The player may set **"Stop if down by"** (a loss limit) and **"Stop if up
  by"** (a win limit, measured on the run's net profit, not on one round's
  payout). Both are optional unless `requireLossLimit` is `true`, then the loss
  limit is required.
- Inputs are decimal strings in the currency's display units, converted to base
  units with the decimals of the Snapshot's `Amount`. More fractional digits
  than the currency has, zero, a negative, and a non-number are refused.
- The shell tracks `net = sum(payout) - sum(bet)` over the run's rounds as
  `bigint` base units from the Snapshots' `Amount` values (W-34). A round that
  finished `won` or `lost` with no `payout` credits 0; a `payout` not in the
  bet's currency or malformed fails closed (the run stops with `error`). Before
  each next start it stops if `(-net + nextBet) > lossLimit` (a run never
  exceeds its loss limit) or if `net >= winLimit`. These join the stop rules of
  W-61. A loss limit below the bet is refused before the run starts (the
  `loss-limit` refusal); reaching the limit exactly is allowed.
- The limits live in the run, in memory; nothing is stored, logged, or sent.
  Enforcement is on the client only: a convenience and a player-protection
  control the player's own browser applies, not a server guarantee, and the spec
  says so in plain words.

### C. A turbo toggle

One **Turbo** switch in the control bar for games that declare the `turbo`
capability, in memory only, decided in ADR-017 (capability, `settings` message,
look, and fallback). Turbo never shortens autoplay's `minIntervalMs` nor any
shell check.

## Tradeoffs

- Client-side limits can be bypassed by a player who edits their own page; they
  bound a run for an honest player.
- A limit that stops a run when `(-net + nextBet) > lossLimit` may stop earlier
  than the player expects (the next bet would cross the line); the status line
  says why.
- A policy in the Snapshot is the backend's to keep right: a Wrapper cannot tell
  a wrong policy from a right one, and a missing or malformed policy turns
  autoplay off (fail closed).

## Open questions

- **Q1. Autoplay of config (steps) rounds.** It would need the shell to sign
  moves and cash-outs on a timer under a player-started run, which changes W-13
  (the player signs each move) and W-61's book-only rule. Not part of this RFC;
  a separate RFC, with its own review of what the shell may sign unattended.
