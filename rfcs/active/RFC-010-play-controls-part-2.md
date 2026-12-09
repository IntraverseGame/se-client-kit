# RFC-010 — Play controls, part 2

- Status: active (proposed 2026-12-08; its decisions of 2026-12-08 are recorded
  below; one point is open)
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
  and resolves its Q2.

This RFC adds three play controls to the Wrapper: an autoplay switch per
operator (A), loss and win limits on an autoplay run (B), and a turbo toggle
offered to games that declare it (C). It changes no signature and no check of
the shell, and no Play API. It touches money loops (A and B), so each rule below
is a check the shell makes before a start, not a hint.

## Problem

- Autoplay (W-61) is on or off for a whole deployment. One deployment can serve
  operators in markets with different rules, and some of those rules forbid
  autoplay or require a loss limit.
- A run has a count and nothing else to bound it: the player cannot say "stop if
  I am down by this much" or "stop when I am up by this much".
- The bar has no turbo control. RFC-005 left speed to games, but a game cannot
  show a control in the Wrapper's bar, and the player would set it again in
  every game.

## Motivation

- Operators need to switch autoplay off, or require a loss limit, per market.
- A loss limit is a player-protection control; it must be enforced by the shell,
  which holds every number it needs (W-34), not by the UI.
- A single turbo setting, held by the Wrapper and offered to every game that can
  honour it, is a consistent control and costs the game one message.

## Proposed solution

### A. Autoplay per operator (branch `feat/autoplay-operator-limits`)

- The environment document's `autoplay` field gains an optional **`operators`**
  member: an object whose keys are origins, each of which must appear in
  `operatorOrigins` (else the whole document is refused, `invalid-autoplay`),
  and whose values are either `false` (autoplay off for that operator) or a full
  rule `{ counts, minIntervalMs, requireLossLimit? }` with the same bounds as
  the top level. (Decided 2026-12-08, Decision 1.)
- The top level gains an optional **`requireLossLimit`** (a boolean, default
  `false`).
- The session's operator is the operator origin the Wrapper already established:
  the proven parent of ADR-011, or the origin of the accepted `se.operator`
  hello. Its entry, if any, **replaces the top-level rule wholesale** (no
  merging of fields). An operator not listed, or no established operator, gets
  the top-level rule. Without the `autoplay` field there is no autoplay
  (unchanged, fail closed).
- Operator keys match by exact serialized-origin equality (not W-37's
  registrable-domain key). The effective rule is resolved when the operator gate
  opens, before the session opens.
- The switch is read from the document the SE origin serves, never from the
  operator's `hello`: `se.operator/1` and `/2` do not change, and ADR-011's
  proven path (no hello) is covered.
- The verify page validates the same field by the same rule and does not use it
  (V-3).

### B. Limits on a run (same branch)

- When starting a run the player may set **"Stop if down by"** (a loss limit)
  and **"Stop if up by"** (a win limit, measured on the run's net profit, not on
  one round's payout). Both are optional unless the rule's `requireLossLimit` is
  `true`: then the loss limit is required and the run cannot start without it.
- Inputs are decimal strings in the currency's display units, converted to base
  units with the decimals of the Snapshot's `Amount`. An input with more
  fractional digits than the currency has is refused (no rounding), as are zero,
  a negative, and a non-number.
- The shell tracks `net = sum(payout) - sum(bet)` over the run's rounds as
  `bigint` base units, read from the Snapshots' `Amount` values (W-34). Before
  each next start it stops if `(-net + nextBet) > lossLimit` (so a run never
  exceeds its loss limit: no overshoot), or if `net >= winLimit`. These join the
  stop rules of W-61.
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
- The Wrapper shows one **Turbo** toggle button in the control bar
  (`aria-pressed`, named "Turbo") only when the game declared `turbo`, and hides
  it once the game is found incompatible. Default off. In memory only (W-11,
  W-12): nothing is stored, so a reload resets it.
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
  than the document (RFC-005 Q2). Rejected.
- **Server-enforced limits** (a Play API change): the stronger guarantee, but it
  needs a backend contract and a release order. Deferred by the human; client
  only for now.
- **Persisting turbo** (so a player keeps it across visits): conflicts with W-11
  and W-12 and needs a storage spec. Rejected for now.
- **A game-owned speed control only** (RFC-005 section 10): a game's own control
  is not in the Wrapper's bar and is set again per game. Superseded.
- **`se.controller/2`** for settings: a second schema and a negotiation for one
  optional message; ADR-014 already chose to extend version 1.
- **Merging an operator's rule with the top level**: a partial rule could
  silently inherit a count list the operator never saw. Wholesale replacement is
  one rule to read.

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

## Impact

- **Specs** (updated with the code, then synced by the documenter): W-61 (the
  operator's rule, the limits, the new stop rules) and the bar's autoplay panel;
  the `autoplay` row of the configuration (`operators`, `requireLossLimit`,
  `invalid-autoplay`); the shell spec's autoplay run (`net`, the limits); V-3;
  W-37 and W-38 (the `turbo` capability and the `settings` message); the bar's
  Turbo button (W-57); the reference game's spec; the e2e and unit test rows
  (T-31, T-32 and new rows for the limits and for settings).
- **Code**: `shell`, the Wrapper's environment parser and bar, `verify`'s
  configuration check, the reference game.
- **Memories and runbook**: `.ai/memories/` (architecture, conventions) and the
  Wrapper's operator runbook, where an operator learns the `operators` map.
- **Changesets** for `shell` and anything else a published API touches.
- **No new dependency; no Play API change; no operator protocol change.**

## Migration considerations

- A deployment's existing `autoplay` document stays valid (`operators` and
  `requireLossLimit` are optional); its behaviour does not change.
- Wrapper releases that accept `turbo` ship before any game sends it. A game
  that declares it to an older Wrapper has its `hello` ignored and falls back to
  its own handling after its own timeout (ADR-014 decision 3).
- The two code branches are independent: the autoplay branch does not touch the
  controller protocol and the speed branch does not touch the shell's run.
  Either can merge first.

## Unresolved questions

- **Q1. Autoplay of config (steps) rounds.** It would need the shell to sign
  moves and cash-outs on a timer under a player-started run, which changes W-13
  (the player signs each move) and W-61's book-only rule. _Recommendation_: not
  in this RFC; a separate RFC if wanted, with its own review of what the shell
  may sign unattended.
- **Q2. Do A and B need their own ADR?** _Recommendation_: no. They are a
  configuration field and a shell rule, not a protocol change and not a new
  dependency; this RFC's decisions and the specs hold them. The turbo capability
  is a protocol change and has ADR-017.

## Decisions (2026-12-08)

Decided by the human:

1. **The autoplay switch is per operator**: an operator-keyed map in the
   environment document, never the operator's `hello` (resolves RFC-005 Q2 its
   recommended way).
2. **Loss and win limits are enforced on the client only**; no Play API change.
3. **Play settings (turbo) live in memory only**, consistent with W-11 and W-12;
   nothing is stored.
4. **Order**: the turbo toggle and autoplay limits proceed in parallel.
5. **This reverses RFC-005 section 10's "Turbo: the controller protocol does not
   change"**: the Wrapper now offers a turbo toggle to games that declare it,
   within `se.controller/1` through ADR-014's capability mechanism
   ([ADR-017](../../decisions/ADR-017-the-turbo-capability-and-settings-message.md),
   proposed).

Q1 and Q2 above are not decided.

On the same day the human **simplified item C**: it is one Turbo toggle button
in the control bar, replacing the first design (a "Game speed" menu group with
Normal, Quick, and Turbo, and a "Skip win screens" switch); the capability is
`turbo`, and the `settings` message carries only `turbo`.
