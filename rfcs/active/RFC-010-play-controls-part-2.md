# RFC-010 — Play controls, part 2

- Status: active (proposed 2026-12-08; its decisions of 2026-12-08 are recorded
  below; amended 2026-12-09; two points are open)
- Author: se-client-kit maintainers
- Created: 2026-12-08
- Relates to: [RFC-005](../archived/RFC-005-control-bar-v2.md) (section 6,
  section 10, and Q2); W-61 of
  [the single screen](../../specs/wrapper/the-single-screen.md); W-37 and W-38
  of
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
offered to games that declare it (C). It changes no Play API. It adds to the
shell's exported autoplay types (the `AutoplayRequest` limits, the `policy`,
`loss-limit`, and `win-limit` values of `AutoplayStop`, the `policy` and
`loss-limit` values of `AutoplayRefusal`; see Impact) and changes no existing
signature. It touches money loops (A and B), so each rule below is a check, not
a hint, and it is the shell's: before a run starts the shell gates on the policy
(the Snapshot's `context.autoplay`: counts and interval) and on
`requireLossLimit`, and it checks B's limits before every start. The Wrapper
offers the controls and builds the request.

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
  where the row is tight (under 51rem, and from 62rem to 70rem); from 51rem to
  62rem and from 70rem, 7.75rem wide with the bolt, the label "Turbo", and the
  track in a row (T-70; moved from 50rem to 51rem on 2026-12-11: the scroll-bar
  gutter, which a classic scroll bar keeps and the viewport's width counts).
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
  may sign unattended.
- **Q2. Do A and B need their own ADR?** _Recommendation_: no kit ADR. A is now
  an optional field of a backend-owned Snapshot contract (`se.snapshot/2`,
  vendored in `contracts`), and the decision behind it is the backend's ADR-072;
  the kit adds no protocol and no dependency, only a copy of the contract and
  the shell's rules (A's enforcement, B's limits), which this RFC's decisions
  and the specs hold. The turbo capability is a protocol change and has ADR-017.
  Still open.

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
   proposed).

Q1 and Q2 above are not decided (still open on 2026-12-09).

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
