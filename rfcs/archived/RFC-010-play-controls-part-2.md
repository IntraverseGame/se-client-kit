# RFC-010 — Play controls, part 2

- Status: archived (sections A to D built and every question decided; section D
  built 2026-12-17 in the pull request of RFC-013; proposed 2026-12-08; its
  decisions of 2026-12-08, 2026-12-09, and 2026-12-17 are recorded below;
  amended 2026-12-09; Q1 and Q2 decided by the human 2026-12-17, and ADR-017
  accepted the same day; section D, autoplay of config rounds, proposed
  2026-12-17 and its Q3 to Q6 decided by the human the same day, recorded in
  [ADR-027](../../decisions/ADR-027-autoplay-of-config-rounds.md), and folded
  into W-61 ("Config rounds"), W-13, and W-24 on 2026-12-17)
- Author: se-client-kit maintainers
- Created: 2026-12-08
- Relates to: [RFC-005](./RFC-005-control-bar-v2.md) (section 6, section 10, and
  Q2); W-61 of [the single screen](../../specs/wrapper/the-single-screen.md);
  W-37 and W-38 of
  [the controller boundary](../../specs/wrapper/the-game-iframe-and-the-controller-boundary.md);
  W-11, W-12, W-34, and the
  [configuration](../../specs/wrapper.md#configuration) of
  [the Wrapper spec](../../specs/wrapper.md); the autoplay run of
  [the shell spec](../../specs/client-kit/the-shell-package.md); V-3 of
  [the verify page](../../specs/verify-page.md);
  [ADR-014](../../decisions/ADR-014-controller-capabilities-and-layout.md);
  [ADR-017](../../decisions/ADR-017-the-turbo-capability-and-settings-message.md)
- Amends: RFC-005 section 10 ("Turbo: the controller protocol does not change")
  and the per-deployment autoplay switch decided under its Q2 (2026-11-13,
  W-61), which section A replaces by a policy per operator.

This RFC adds three play controls to the Wrapper: an autoplay switch per
operator (A), loss and win limits on an autoplay run (B), and a turbo toggle
offered to games that declare it (C). Section D, added 2026-12-17 after the
human brought it into this RFC (Q1), adds a fourth: autoplay of config rounds,
decided by the human the same day (Q3 to Q6,
[ADR-027](../../decisions/ADR-027-autoplay-of-config-rounds.md)). It changes no
Play API. It adds to the shell's exported autoplay types (the `AutoplayRequest`
limits, the `policy`, `loss-limit`, and `win-limit` values of `AutoplayStop`,
the `policy` and `loss-limit` values of `AutoplayRefusal`; see Impact) and
changes no existing signature. It touches money loops (A and B), so each rule
below is a check, not a hint, and it is the shell's: before a run starts the
shell gates on the policy (the Snapshot's `context.autoplay`: counts and
interval) and on `requireLossLimit`, and it checks B's limits before every
start. The Wrapper offers the controls and builds the request.

## Problem

- Autoplay (W-61) is on or off for a whole deployment (the environment
  document's `autoplay`). One deployment can serve operators in markets with
  different rules, and some of those rules forbid autoplay or require a loss
  limit.
- A run has a count and nothing else to bound it: the player cannot say "stop if
  I am down by this much" or "stop when I am up by this much".
- The bar has no turbo control. RFC-005 left speed to games, but a game cannot
  show a control in the Wrapper's bar, so every game would draw its own, each in
  a different place.

## Motivation

- The switch for autoplay, or the requirement of a loss limit, must follow the
  operator's market, and the party that knows the market's rules is the backend,
  not the Wrapper's deployment.
- A loss limit is a player-protection control; it must be enforced by the shell,
  which holds every number it needs (W-34), not by the UI.
- A single turbo toggle, held by the Wrapper and offered to every game that can
  honour it, is one control in one place in the bar, and costs the game one
  message instead of its own control.

## Proposed solution

### A. Autoplay per operator (branch `feat/autoplay-operator-limits`)

Amended 2026-12-09 (Decisions 6 to 8 below): the first design of this section,
an `operators` map in the Wrapper's environment document, is superseded. The
rule now comes from the backend, in the Snapshot.

- The backend owns each operator's autoplay policy (the backend's operator
  autoplay policy, ADR-072) and sends it in the Snapshot as the optional
  **`context.autoplay`** of `se.snapshot/2`:
  `{ counts, minIntervalMs, requireLossLimit }`. The kit vendors the schema into
  `contracts`, and the `snapshot` validator turns the field into a typed value
  like the rest of the Snapshot (a Snapshot is untrusted until validated).
- **A missing policy means autoplay off.** So does a policy whose `counts` are
  not strictly ascending; the shell treats it as off (and the Wrapper offers
  nothing) and does not repair it. Otherwise the policy has the bounds of the
  shell's autoplay request (`counts` 1 to 8 whole numbers from 1 to 1000,
  `minIntervalMs` 0 to 600 000).
- The shell enforces the policy: it refuses a run whose count is not one of the
  policy's `counts` or whose interval is under `minIntervalMs`, and, when
  `requireLossLimit` is `true`, it refuses a run without a loss limit. It checks
  B's limits too (below). The Wrapper offers the controls and builds the
  request: it shows the autoplay panel only with a usable policy, offers its
  `counts`, passes its `minIntervalMs`, and, when `requireLossLimit` is `true`,
  asks for a loss limit in the popover. The shell's check is the rule; the
  popover only shows it.
- The policy is read only from a `se.snapshot/2` Snapshot of book rounds. The
  shell reads it again from every Snapshot, and a run it no longer allows stops
  at once with stop reason `policy`; the round in flight finishes, and restoring
  the policy resumes nothing. A refusal to start uses the reason `policy` too.
- The source is the Snapshot alone. A launch outside an operator's frame (W-49a)
  has no operator the Wrapper knows of, and gets whatever policy its Snapshot
  carries: the rule follows the session the backend resolved, not how the page
  is framed. The Wrapper never reads the switch from the operator's `hello`
  (`se.operator/1` and `/2` do not change; ADR-011's proven path, with no hello,
  is covered).
- The environment document's `autoplay` field (released in 0.1.2) is still
  accepted, so no deployment's document is refused, but it is ignored and
  deprecated. The `operators` map of the first design is dropped; it was never
  released.
- **Rollout order**: the kit vendors the schema and releases first; only then
  does the backend's switch turn the field on. Until then no Snapshot carries a
  policy and autoplay is off.
- The verify page does not use the field (V-3); it keeps validating the
  deprecated environment `autoplay` by its present rule while it is accepted.

### B. Limits on a run (same branch)

- When starting a run the player may set **"Stop if down by"** (a loss limit)
  and **"Stop if up by"** (a win limit, measured on the run's net profit, not on
  one round's payout). Both are optional unless the policy's `requireLossLimit`
  is `true`: then the loss limit is required and the shell refuses the run
  without it.
- Inputs are decimal strings in the currency's display units, converted to base
  units with the decimals of the Snapshot's `Amount`. An input with more
  fractional digits than the currency has is refused (no rounding), as are zero,
  a negative, and a non-number.
- The shell tracks `net = sum(payout) - sum(bet)` over the run's rounds as
  `bigint` base units, read from the Snapshots' `Amount` values (W-34). A round
  that finished `won` or `lost` with no `payout` credits 0 (the display rule of
  W-34), so its net is minus its bet; a `payout` that is not in the bet's
  currency (`unit` and `decimals`) or is malformed fails closed: the run stops
  with `error`, as no net can be read. Before each next start it stops if
  `(-net + nextBet) > lossLimit` (so a run never exceeds its loss limit: no
  overshoot), or if `net >= winLimit`. These join the stop rules of W-61.
  **Amended 2026-12-17 (D, the integrator's call, RFC-013 decision 64):** the
  player may also choose "Stop on any win" (`stopOnWin`): the run stops (`win`)
  after a round whose payout is above its bet, compared as `bigint` base units;
  a round that only pays its bet back goes on. It applies to book and config
  runs.
- A loss limit below the bet is refused before the run starts (the shell's
  `loss-limit` refusal); reaching the limit exactly is allowed.
- The limits live in the run, in memory. Nothing is stored, logged, or sent.
- Enforcement is on the client only; the Play API does not change (decided).
  This is a convenience and a player-protection control the player's own browser
  applies; it is not a server guarantee, and a spec says so in plain words.

### C. A turbo toggle (branch `feat/controller-speed-settings`)

Decided in
[ADR-017](../../decisions/ADR-017-the-turbo-capability-and-settings-message.md):

- ADR-014's closed capability list grows by `"turbo"` (`["inset"]` becomes
  `["inset", "turbo"]`). A game whose accepted `hello` declares it receives
  `{ schema: "se.controller/1", type: "settings", turbo: boolean }` (exactly
  these fields), sent after the hello is accepted and again only on a change
  (never twice with the same value); never to a game that did not declare it.
- The Wrapper shows one **Turbo** switch in the control bar (`role="switch"`,
  `aria-checked`, named "Turbo") only when the game declared `turbo`, and hides
  it once the game is found incompatible. Default off. In memory only (W-11,
  W-12): nothing is stored, so a reload resets it.
- Its look (changed 2026-12-09, approved by the human on #374; changed
  2026-12-11 by the human from a toggle button to a switch): off, the neutral
  control colours, the track ringed in the muted colour; on, the thumb at the
  end of a muted track, a muted border, and a filled bolt: a setting, not a
  proof, so never mint, and never the start control's paper fill. The bolt and
  the track show at every width: a 2.75rem square, the bolt over the track,
  where the row is tight (under 50rem, and from 62rem to 70rem); from 50rem to
  62rem and from 70rem, 7.75rem wide with the bolt, the label "Turbo", and the
  track in a row (T-70).
- Turbo never shortens autoplay's `minIntervalMs` (the operator's floor stands)
  nor any shell check. It is a rendering hint the game honours and the Wrapper
  cannot enforce.
- Order after an accepted `hello`: snapshot, `layout` (if `inset`), `settings`
  (if `turbo`). A game that declared capabilities falls back to a plain `hello`
  once if an expected message does not arrive within its own timeout (2 s in the
  reference game), then defaults only what did not arrive (a received `layout`
  is kept, a missing one is 0; missing settings mean turbo off) and still
  accepts late messages (ADR-017).
- The reference game declares `turbo` and honours it, as the example: on, its
  transitions last 0 ms; off, 150 ms. A game SDK implements the game side in
  parallel, outside this repository.

### D. Autoplay of config rounds (decided 2026-12-17)

The human decided on 2026-12-17 that autoplay of config (`steps`) rounds belongs
in this RFC (Q1), and decided its questions Q3 to Q6 the same day (Decisions 12
to 15; [ADR-027](../../decisions/ADR-027-autoplay-of-config-rounds.md)). It is
deliberately conservative, because it changes what the shell signs without a
press of the player.

- **A strategy the player chooses, owned by the Wrapper.** Before a run of a
  config game the player picks, in the Wrapper's own autoplay panel, which
  option to take at each step and when to cash out:
  - the option: one fixed option, or an option drawn uniformly at random from
    the step's legal options with a `RandomSource` injected into the session
    like W-83's `seedRandom` and the action key's `random` (as built, the
    session's `seedRandom` itself, drawn by rejection sampling)
    (`crypto.getRandomValues` by default, a seeded fake in tests; never
    `Math.random`, never the game);
  - the cash-out: at a target step, an integer the shell compares with the
    Snapshot's step. The kit never derives money from a multiplier nor computes
    one (rendering from the Snapshot, W-34), so there is no multiplier target
    (Q3, decided).
- **The shell signs unattended only inside a run the player started from the
  Wrapper's own control.** Each move and cash-out of such a run is signed by the
  shell from the strategy, checked like a press of the player (W-23 against the
  shell's own latest Snapshot, W-15). Outside a run nothing changes: the player
  signs each move. A step at which the strategy's option is not legal stops the
  run (stop reason `not-legal`, as built), and nothing is signed for that step;
  the round waits for the player.
- **Every rule of W-61 and of sections A and B applies**: the operator's policy
  (`context.autoplay`), its counts and `minIntervalMs` between rounds,
  `requireLossLimit`, the loss and win limits on the run's net, and every stop
  rule (the page hidden, the session ended, a failed check, a refusal).
- **W-13 (the player signs each move) is amended for the run only**, and so is
  W-24 (the shell never signs a cash-out on its own); W-61's book-only rule is
  lifted for a config game under this section.
- **The game never drives an unattended pick.** The game's `action` messages are
  not taken while a run goes, and the game neither sees, chooses, nor changes
  the strategy; it is shown the moves as Snapshots, as today (Q4).
- **A granted game's autoplay request** (RFC-013) opens the Wrapper's own
  dialog; the strategy is chosen there by the player, never named by the game
  (Q5).

## Alternatives

- **A field in the operator's `hello`** for the switch: needs an ADR superseding
  ADR-016 (`se.operator/2`), is absent on ADR-011's proven path, and is weaker
  than a source the SE origin serves (RFC-005 Q2). Rejected.
- **An `operators` map in the Wrapper's environment document** (the first
  design, 2026-12-08): the market rule would live in a deployment's file, apart
  from the backend that knows it, and a launch outside an operator's frame would
  need its own rule (a review finding). Superseded 2026-12-09 by the Snapshot's
  policy; never released.
- **Server-enforced limits** (a Play API change): the stronger guarantee, but it
  needs a backend contract and a release order. Deferred by the human; client
  only for now.
- **Persisting turbo** (so a player keeps it across visits and games): conflicts
  with W-11 and W-12 and needs a storage spec. Rejected for now, so the player
  sets Turbo again on every page.
- **A game-owned speed control only** (RFC-005 section 10): a game's own control
  is not in the Wrapper's bar, and each game draws its own. Superseded.
- **`se.controller/2`** for settings: a second schema and a negotiation for one
  optional message; ADR-014 already chose to extend version 1.

## Tradeoffs

- Client-side limits can be bypassed by a player who edits their own page; they
  bound a run for an honest player and cannot be shown to the backend.
- A limit that stops a run when `(-net + nextBet) > lossLimit` may stop earlier
  than the player expects (the next bet would cross the line); that is the
  point, and the status line says why.
- Turbo reveals nothing the game did not already see, but it is a hint: a game
  can ignore it, and the Wrapper cannot tell.
- A game declaring `["inset","turbo"]` on a released Wrapper that knows only
  `inset` has its whole `hello` ignored and falls back after 2 s, losing inset
  until Wrappers ship first (ADR-014 decision 3).
- Games and Wrappers deploy independently (ADR-014's one-way compatibility): a
  Wrapper release with `turbo` must ship before any game sends it.
- A policy in the Snapshot is the backend's to keep right: a Wrapper cannot tell
  a wrong policy from a right one, and a missing or malformed policy turns
  autoplay off (fail closed).

## Impact

- **Specs** (updated with the code, then synced by the documenter): W-61 (the
  policy from the Snapshot, the limits, the new stop rules) and the bar's
  autoplay panel; the `autoplay` row of the configuration table in
  `specs/wrapper.md` (accepted, ignored, deprecated; that table is where an
  operator-facing description lives); the shell spec's autoplay run (`net`, the
  limits); V-3; W-37 and W-38 (the `turbo` capability and the `settings`
  message); the bar's Turbo button (W-57); the reference game's spec; the test
  rows: T-31 takes the autoplay policy and the limits (no new row), T-70 (the
  Turbo button, with #374) is new.
- **Shell public types** (a changeset for `shell`; additive, no existing member
  changes): `AutoplayRequest` gains the optional `lossLimit` and `winLimit`
  (decimal strings of base units); `AutoplayStop` gains `loss-limit`,
  `win-limit`, and `policy`; `AutoplayRefusal` gains `loss-limit` and `policy`;
  the shell's entry exports `autoplayPolicyOf` and the types `AutoplayPolicy`
  and `AutoplayPolicySource`. A consumer that switches exhaustively on the stop
  or refusal reasons must handle the new ones.
- **Code**: `contracts` (the vendored Snapshot schema with `context.autoplay`;
  the `snapshot` validator applies it with no code change), `shell`, the
  Wrapper's bar and autoplay panel, `verify`'s configuration check, the
  reference game.
- **Memories**: `.ai/memories/architecture.md` (both branches) and, for #373,
  `.ai/memories/testing.md` (the T-31 e2e note). `conventions.md` is not
  touched.
- **Runbook**: #373 adds a note to `runbook/preview-e2e.md` that the environment
  document's `autoplay` field is deprecated. No operator runbook is added; the
  backend publishes the operator's policy.
- **Changesets** for `shell` (the type additions above) and anything else a
  published API touches.
- **No new dependency; no Play API change; no operator protocol change.** The
  Snapshot (`se.snapshot/2`) gains an optional field, owned by the backend.

## Migration considerations

- A deployment's existing `autoplay` document stays valid (the field is
  accepted), but from the release of section A it is ignored: autoplay follows
  the Snapshot's policy, and is off until the backend turns the field on (the
  rollout order above).
- Wrapper releases that accept `turbo` ship before any game sends it. A game
  that declares it to an older Wrapper has its `hello` ignored and falls back to
  its own handling after its own timeout (ADR-014 decision 3).
- The two code branches are independent in behaviour: the autoplay branch does
  not touch the controller protocol and the speed branch does not touch the
  shell's run. They overlap in files (the bar, the Wrapper's view options and
  wiring, `styles.css`, the Wrapper and shell specs, and
  `.ai/memories/architecture.md`), so whichever merges second rebases and is
  reviewed again (ADR-003).

## Unresolved questions

- **Q1. Autoplay of config (steps) rounds.** It would need the shell to sign
  moves and cash-outs on a timer under a player-started run, which changes W-13
  (the player signs each move) and W-61's book-only rule. _Recommendation_: not
  in this RFC; a separate RFC if wanted, with its own review of what the shell
  may sign unattended. **Decided 2026-12-17 by the human, against the
  recommendation: in this RFC** (Decision 9); proposed in section D, whose own
  questions are Q3 to Q6.
- **Q2. Do A and B need their own ADR?** _Recommendation_: no kit ADR. A is now
  an optional field of a backend-owned Snapshot contract (`se.snapshot/2`,
  vendored in `contracts`), and the decision behind it is the backend's ADR-072;
  the kit adds no protocol and no dependency, only a copy of the contract and
  the shell's rules (A's enforcement, B's limits), which this RFC's decisions
  and the specs hold. The turbo capability is a protocol change and has ADR-017.
  **Decided 2026-12-17 by the human, as recommended: no kit ADR** (Decision 10).

Section D's questions were first answered under the human's delegation on
2026-12-17; the human decided all four the same day (Decisions 12 to 15).

- **Q3. The strategy set.** Which strategies does the Wrapper offer?
  _Recommendation_ (delegated, to be confirmed in review): only those of section
  D: a fixed option or a uniform random option from the session's injected
  random source, and a cash-out at a target step (an integer); nothing that
  reads the game's state beyond the Snapshot, and no strategy a game supplies.
  Open point: a cash-out at a target multiplier. If kept, it compares the
  Snapshot's served multiplier as a decimal string by exact rules (no JS
  `number`, no computed multiplier); which rules, and whether the Wrapper may
  act on a multiplier at all, is to be decided here. **Decided 2026-12-17 by the
  human, as recommended, with no multiplier target** (Decision 12).
- **Q4. Can the game see or choose the strategy?** _Recommendation_ (delegated,
  to be confirmed in review): no. The strategy is the player's, chosen in the
  Wrapper and held by the shell; the game is shown the moves only as Snapshots.
  **Decided 2026-12-17 by the human, as recommended** (Decision 13).
- **Q5. RFC-013's game-configured autoplay.** How does section D meet the
  game-owned HUD of [RFC-013](./RFC-013-game-owned-hud-and-the-game-sdk.md),
  where a granted game may ask for autoplay? _Recommendation_ (delegated, to be
  confirmed in review): through the same Wrapper dialog; a granted game may
  request only a strategy the Wrapper defines (Q3), and the player confirms it
  in that dialog. **Decided 2026-12-17 by the human, as recommended** (Decision
  14), and worded under the human's delegation the same day to agree with Q4:
  the request names no strategy; it opens the Wrapper's dialog, where the player
  chooses one.
- **Q6. Does section D need its own ADR?** _Recommendation_ (delegated, to be
  confirmed in review): yes, because it changes what the shell signs unattended
  (W-13); the ADR is written once Q3 to Q5 are settled. **Decided 2026-12-17 by
  the human, as recommended**: ADR-027 (Decision 15).

## Decisions (2026-12-08)

Decided by the human:

1. **The autoplay switch is per operator**: an operator-keyed map in the
   environment document, never the operator's `hello` (RFC-005 Q2's
   recommendation of a map "when a deployment needs it"). _Superseded 2026-12-09
   by Decision 6; kept as decided._
2. **Loss and win limits are enforced on the client only**; no Play API change.
3. **Play settings (turbo) live in memory only**, consistent with W-11 and W-12;
   nothing is stored.
4. **Order**: the turbo toggle and autoplay limits proceed in parallel.
5. **This reverses RFC-005 section 10's "Turbo: the controller protocol does not
   change"**: the Wrapper now offers a turbo toggle to games that declare it,
   within `se.controller/1` through ADR-014's capability mechanism
   ([ADR-017](../../decisions/ADR-017-the-turbo-capability-and-settings-message.md),
   accepted by the human on 2026-12-17).

Q1 and Q2 above are not decided (still open on 2026-12-09; decided on
2026-12-17, below).

On the same day the human **simplified item C**: it is one Turbo toggle button
in the control bar, replacing the first design (a "Game speed" menu group with
Normal, Quick, and Turbo, and a "Skip win screens" switch); the capability is
`turbo`, and the `settings` message carries only `turbo`.

## Decisions (2026-12-09)

Decided by the human; Decision 1 of 2026-12-08 is superseded, and the others
stand:

6. **The backend owns each operator's autoplay policy** (the backend's operator
   autoplay policy, ADR-072) and sends it in the Snapshot as the optional
   `context.autoplay` of `se.snapshot/2`:
   `{ counts, minIntervalMs, requireLossLimit }`. **A missing policy means
   autoplay off**, and counts that are not strictly ascending are treated as
   off. A launch outside an operator's frame gets whatever policy its Snapshot
   carries.
7. **The environment document's `autoplay` (released in 0.1.2) is still accepted
   but ignored and deprecated**; the `operators` map is dropped (it was never
   released).
8. **Rollout order**: the kit vendors the schema and releases; only then does
   the backend's switch turn the field on.

The shell gates a run on the policy and on `requireLossLimit` and checks B's
limits; the Wrapper offers the controls and builds the request. Written down
here after review of #373.

On 2026-12-09 the human also approved the **Turbo button's look** on #374 (item
C above).

## Decisions (2026-12-17)

Decided by the human, 2026-12-17:

9. **Autoplay of config rounds is in this RFC** (Q1, against its
   recommendation). It is proposed in section D, with its questions Q3 to Q6
   open, so this RFC stays active until they are decided.
10. **No kit ADR for A and B** (Q2, as recommended): the backend's ADR-072, this
    RFC's decisions, and the specs hold them.
11. **[ADR-017](../../decisions/ADR-017-the-turbo-capability-and-settings-message.md)
    (turbo, section C) is accepted.**
12. **The strategy set** (Q3): a fixed option, or an option drawn uniformly from
    the step's legal options with the session's injected random source, and a
    cash-out at a target step (an integer). **No multiplier target.** Nothing
    reads the game's state beyond the Snapshot, and a game supplies no strategy.
13. **The game cannot see or choose the strategy** (Q4). It is the player's,
    chosen in the Wrapper and held by the shell; the game sees the moves only as
    Snapshots.
14. **A granted game's autoplay request** (Q5, RFC-013) uses only
    Wrapper-defined strategies, confirmed by the player in the Wrapper's own
    dialog. Worded under the human's delegation the same day (D), to agree with
    Decision 13: the request opens the Wrapper's dialog; the strategy (the fixed
    or random option, the cash-out step) is chosen there by the player, never
    named by the game.
15. **Section D has its own ADR** (Q6), because it changes what the shell signs
    unattended (W-13):
    [ADR-027](../../decisions/ADR-027-autoplay-of-config-rounds.md), accepted.
    This RFC stays active until section D is built.
