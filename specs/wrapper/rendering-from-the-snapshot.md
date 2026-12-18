# Rendering from the Snapshot

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

- **W-28.** The Wrapper MUST render only from a Snapshot that passed the
  `snapshot` package's validation against `se.snapshot/2` (the schema's keyword
  profile, with the golden vectors). A response that fails validation MUST NOT
  be rendered or forwarded to the game: the Wrapper shows the generic error
  state and logs the schema path of the first failure, never the document. One
  exception, a book round's result (W-86): the shell may take it from the
  validated answer of the round's start, which is not a Snapshot, before the
  Snapshot read lands. The answer's `draw` and `payout` are not signed (only the
  receipt is): until the read lands, the player sees an unsigned result that the
  engine's TLS answer delivered and the next bet can start; W-87's agreement
  check is what flags a contradiction. `context.mode` is read here too (W-102):
  `"demo"` is a session of play money, and the field is absent for a real one.
  It is read from the validated Snapshot only, for the bar's badge, the
  `INSUFFICIENT_FUNDS` line, the operator links, and the signer the round is
  checked against; it is not forwarded to the game.
- **W-29.** The Snapshot is the only source of round state, but for that
  exception. The Wrapper MUST NOT infer hidden state from an absent field, and
  MUST ignore a Snapshot whose `version` is lower than the last one it accepted
  for the session (a stale response). A Snapshot whose presentation, model,
  `config.kind`, `config.model`, or `context.mode` (absent is real, W-102)
  differs from the session's first is W-53's changed session
  ([Book playback](./book-playback.md)), final until a reload. With overlapping
  book rounds (W-100, RFC-011), the stale rule holds within one round: a
  Snapshot is ignored when its `version` is lower than the last one accepted of
  the same round, and a Snapshot of another round the shell holds in flight is
  observed by that round whatever its `version`, since bets go in parallel and
  an earlier round may carry a higher `version` than a later one. It is a
  tolerant reader only within what the schema allows: an optional field the
  schema lists may be absent, and a field the schema leaves open
  (`context.view`, `theme.colorPalette`, `theme.tileStyles`, a book event's
  `data`) may hold members the Wrapper does not read, which it ignores. A field,
  `status`, or value the schema does not allow fails validation (W-28): every
  object of `se.snapshot/2` is closed (the allow-list), so a new field or status
  reaches the Wrapper only with a kit that has synced the new schema. The
  Wrapper also ignores a Snapshot whose `version` equals the last accepted one
  (it carries nothing new), but for the shell's result of the shown round from a
  book start's answer (W-86) that came after the start was answered (a late
  commitment, W-84): no newer Snapshot carries it, so the Wrapper shows it at
  that `version`. `version` is the per-session counter the Play API document and
  the Snapshot schema describe: the first run of the e2e suite's preview mode
  against a real stack (a win, a loss, and a cash-out) saw no `version` go down
  among responses that did not overlap in time. A response can still arrive
  after a newer one when two requests overlap; the Wrapper drops it as above: it
  is neither an error nor newer state, and a later read shows the current state.
  Where a poll runs, a drop delays a newer balance or status by one read; where
  none runs (an action's answer to an `active` round, or the start's answer from
  an ended round), the Wrapper reads the Snapshot again until a read is taken
  (W-35's re-read after a drop), so the state it shows catches up. The shell
  applies the same rule to the round it holds, config or book (decided by the
  human, 2026-10-28, #146): a Snapshot of the round whose `version` is lower
  than the round's latest is ignored before the round's tracking, its checks
  (W-84 to W-88), and its transcript state see it, so a stale read never moves
  the round back, fails it, or changes what is signed; an equal `version` is
  read. The comparison is the shell's `isStale` (`snapshot-reading.ts`), in the
  round (`seeded-round.ts`); W-16's resend keeps its own rule (only the newest
  read of the round decides it). An action whose own answer was such a stale
  read hands the UI that answer, which it drops and reads again as above; the
  round itself never read it in.
- **W-30.** The Wrapper MUST declare its capabilities when the session starts:
  presentations `["steps"]` and every `RoundStatus` it handles (all seven: the
  six of R3 and `canceled`, which the engine's own cancel gives). Decided (issue
  #146, 2026-10-28; [Book playback](./book-playback.md)):
  `["steps", "playback"]`, as the Wrapper renders a book round; the declaration
  is still not sent (below).
  - **The carrier** (decided 2026-10-18, RFC-001 Q9, agreed by the backend's
    TPO; specified in the backend's documentation). The declaration is the
    backend's Snapshot negotiation, never the operator handshake
    (`se.operator/1` carries no capability): an optional `capabilities` object
    on the `sessions:redeem` request body, beside `launchCode`, declared once
    per session. It is specified, not built. The redeem request body is a closed
    object today, and the vendored Play API document (`play/v1`) does not list
    the field, so a client that sent it would be refused. The kit sends nothing
    until the vendored Play API document defines the field. The backend adds it
    with the first Snapshot variant (a new `RoundStatus`), with no date.
  - **The statuses `se.snapshot/2` defines need no declaration**: a session that
    declares nothing gets `/2` with all of them. Only a status added later waits
    for a declaration.
  - **Until then the Wrapper fails closed.** A status outside the schema fails
    validation (W-28), and a presentation the Wrapper does not render
    (`playback`) is valid but never forwarded to the game. Decided (#146,
    2026-10-28): a `playback` Snapshot is rendered and forwarded by W-50 to W-56
    and RFC-003.
  <!-- TODO(Play API, #69): deferred to #69 (owner: backend; the issue is closed as deferred and reopened when the field ships). Vendor the Play API document once it carries the optional `capabilities` object of the `sessions:redeem` request (specified at the backend's documentation, not built), then send W-30's declaration in it. Reason: the field is specified but not built and not scheduled. -->
- **W-31.** Statuses. The Wrapper MUST handle each as follows:

  | `status`                                   | The Wrapper shows                                                                                                                                                                                                                  | Input                                                                      |
  | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
  | `idle`                                     | the bet stepper (`bet.suggestedBets`, defaulting to `bet.defaultBet`, within `minBet` and `maxBet`) and the start control, the balance. A typed error from the call that led here (a void) shows beside it                         | start enabled                                                              |
  | `starting`                                 | "preparing the round"; the game is not shown as ready; the shell is checking the engine's commitment (W-84)                                                                                                                        | none                                                                       |
  | `active`                                   | the game, ready, only after W-84 passed; the multiplier; cash-out when allowed, its control showing the Snapshot's `cashOutValue` as `formatted` when it carries one (below), else the multiplier                                  | game picks, cash-out                                                       |
  | `active`, a move or cash-out not confirmed | "your move hasn't been confirmed" (or "your cash-out hasn't been confirmed"), "if it never arrives, the round ends by its time limit", the round id, and "check again" in place of the round; the game stays shown, waiting (W-16) | "check again" (a read only); no pick, no cash-out                          |
  | `resolving`                                | the game with inputs disabled, "resolving"                                                                                                                                                                                         | none                                                                       |
  | `won`                                      | the payout heading (below) and the round receipt (W-39; see W-86)                                                                                                                                                                  | the next bet: the bet stepper and start, from this Snapshot's `bet` (W-40) |
  | `lost`                                     | the payout heading (below) and the round receipt (W-39; see W-86)                                                                                                                                                                  | the next bet: the bet stepper and start, from this Snapshot's `bet` (W-40) |
  | `canceled`                                 | "round canceled, your bet was returned", the round id and verify link, and with `closeReason: "expired"` the words "the time limit ended this round". `canceled` is final (W-33)                                                   | the next bet: the bet stepper and start, from this Snapshot's `bet` (W-40) |
  | typed error                                | per [error and degraded states](../wrapper.md#error-and-degraded-states)                                                                                                                                                           | per code                                                                   |

  A round that is over (`won`, `lost`, and `canceled`, W-33) shows its result,
  the round id, and the verify link with the next bet beside them: the bet
  stepper and the start control of the `idle` row, drawn from that Snapshot's
  own `bet` (`suggestedBets`, `defaultBet`, `minBet`, `maxBet`, the balance).
  There is no separate "new round" step: since the contract's source the
  Snapshot read keeps answering the ended round until the next `rounds:start`,
  so the next bet is offered from it, never from an `idle` read the Wrapper
  waits for and never from a mode of the UI's own. The result stays until the
  player starts (W-40). Focus follows W-46: the result heading takes it when the
  player's own action ended the round, and the bet stepper and the start control
  follow it in the tab order.

  **The bet stepper** (RFC-005 section 2; it replaces the row of bet chips). A
  minus control, the bet field, a plus control, and Min and Max beside them
  (hidden under 50rem, W-57's "The bar by width"), over the same options as
  before: the Snapshot's `suggestedBets` within `minBet` and `maxBet`, with
  `defaultBet` among them (first when not listed), preset to `defaultBet`, shown
  in ascending order of `value` as a `bigint`. It never invents a value between
  two options, and every comparison stays a `bigint` comparison of
  `Amount.value` (W-34). An option above the balance is shown on the rail but
  cannot be chosen: plus and Max stop at the highest affordable option (RFC-005
  Q8, decided 2026-11-30). Minus and Min are disabled at the lowest option, plus
  and Max at the highest one it may reach (a bound of a control the state
  offers, not W-57's placeholder). A rail of small marks under the value shows
  where the bet sits in the list. The field is a `spinbutton`: the arrow keys,
  Page Up and Page Down (three options), Home, End, and the mouse wheel step it;
  its `aria-valuenow` is the option's index in the list, never the amount as a
  number (W-34), `aria-valuemax` the highest index it may reach, and
  `aria-valuetext` the option's `formatted`. A change of option rolls the value:
  the new `formatted` slides in; it never shows an interpolated amount between
  two (W-34, W-48), and with reduced motion it does not move. The choice is kept
  across reads of the same options (unless it is no longer affordable). While a
  start is in flight, and through a run of autoplay (W-61), the stepper is
  disabled. With no affordable option the lowest shows, disabled, and the start
  control cannot be pressed.

  **The payout heading** (changed by the human, 2026-12-09, from the result
  words of 2026-11-13). For a current `won` or `lost` round, show the validated
  `payout.formatted`, including zero, as the visible result, led by "+" when it
  is above 0 (`+€1.20`, `+€0.70`, `€0.00`). It is the server's credit, not
  profit: never subtract the stake or derive money from a multiplier. Without a
  payout, show “Round over” with the neutral information icon, whatever the
  status.

  The amount's colour, and its icon's, give the outcome: green for a win, yellow
  for part of the bet returned, red for a loss, and the neutral text colour for
  the bet returned or an unknown stake. The amount slides in briefly, and does
  not move when reduced motion is requested. Keep a non-colour icon and an
  accessible outcome (the heading's words, read by assistive technology only),
  never a visible verdict beside the amount. For a known paid stake compare base
  units as `bigint` in the same unit: a zero payout is a loss, a positive payout
  below the stake is a partial return, an equal payout returns the bet, and a
  larger payout wins. Without a comparable stake (a round the shell does not
  hold, or units that differ) the result is neutral on `won` and `lost` alike,
  unless the payout is 0, which is a loss. On a free bet identified by the held
  round's `grantId`, the payout already excludes the stake: positive credit wins
  and zero loses. Without a comparable stake do not infer a win or a loss from
  positive credit.

  **The cash-out value.** The Snapshot schema's `cashOutValue` field, in
  `se.snapshot/2`, is an `Amount` the server computes that says what
  `rounds:cashOut` would credit if the player cashed out now (on a free bet, the
  winnings only). The schema allows it on an `active` round of the `steps`
  presentation after its first step only, and forbids it at step 0, on every
  other status, and on `playback`; it is optional. Its vectors are
  `valid/cashorcrash-active-cash-out-value`, `-row2`, and `-free-bet`, and
  `invalid/cash-out-value-*`
  ([How the kit gets its contracts](../client-kit/how-the-kit-gets-its-contracts.md),
  rule 4). The Wrapper shows it on the bar's cash-out control, as "Cash out"
  followed by its `formatted`, when the control is offered (W-24) and the
  Snapshot carries it; a value of 0 (a free bet whose winnings are 0 so far) is
  shown as served, "Cash out" with the `formatted` of 0, with no inference
  (W-34). Without the field the control reads "Cash out" with the multiplier as
  a display value, as before; that is so at step 0, and also when an `active`
  Snapshot at step 1 or more carries none (it is optional). The Wrapper reads
  nothing into the absence (W-29). The round line's multiplier is the same
  either way. The value is a quote, not money held: a losing pick takes it away,
  and on `won` the round's `payout` is what the cash-out then credited. The
  Wrapper never computes it and never checks it against `currentMultiplier`
  (W-34); the shell does not forward it to the game (W-38: the game's copy is
  built from an allow-list).

  How the Wrapper reads the shell's checks for this table (the round the shell
  holds, W-84 to W-88), with every row placed by
  [W-57](./the-single-screen.md)'s table (RFC-004, decided 2026-10-30): the game
  frame is shown in every row, inert outside a playable round (W-58), the status
  is the bar's status line, and the next bet stays beside the result, in the
  bar. An `active` round is shown as "preparing the round", under the stage's
  scrim with the note that it is being checked, until the shell's verdict is
  `ready`; then it is shown ready, with the game playable. A failed verdict
  shows "this round failed verification" (W-88), and an out-of-sync round its
  state (W-44), on the stage's cover until the round is over. A round the shell
  does not hold (one resumed from `ROUND_ACTIVE`, W-42) is shown with the cover
  "This round can't be played here" and no control. The start control reads
  "Place bet" at `idle` and "Play again" on a result ("Play" on a result when
  bets overlap, W-100: the rounds run side by side), with the bet stepper preset
  to `defaultBet`. The cash-out control is shown only when the shell offers it
  (W-24: `active`, `ready`, at least one step survived and one left, nothing in
  flight), and reads "Cash out" with the Snapshot's `cashOutValue.formatted`
  beside it when the Snapshot carries one, else with the multiplier as a display
  value; never an amount the Wrapper computed (W-34). A move or cash-out whose
  one W-16 resend was lost too, with the round still `active` and the action
  neither applied nor refused, is the session's `RoundState.unconfirmed` (`move`
  or `cash-out`): the Wrapper shows its own state in the bar's status line, the
  heading announced politely and taking the focus only after the player's own
  action (W-46), until a read settles the round. Beside it, the session gives
  the UI `RoundState.pending` (`move` or `cash-out`), derived and read only: the
  round signer's pending move or cash-out while the signer's phase is `open` or
  `adopted`, and absent otherwise (absent once a final answer has held signing,
  `stale`, once the round is out of sync, failed, or over, and once the session
  has ended); it stays set beside `unconfirmed` after the lost resend. The
  Wrapper reads it only to show "Waiting for your move to be confirmed." while a
  connection problem, a typed error, or the generic error is shown
  ([A pick during an error or offline](./the-single-screen.md#a-pick-during-an-error-or-offline)).

- **W-32.** `won` is final. The Wrapper MUST NOT show or wait for the operator
  credit. The balance it shows is the Snapshot's `bet.balance.formatted`. The
  Snapshot read gets the round and `bet.balance` separately (the Play API
  document since the contract's source), so a read's `bet.balance` may be newer
  than its round, and the next read shows both as they are; the Wrapper shows
  each read's balance as it comes and computes none. Every read carries a new
  `version`, never an earlier read's (the backend, 2026-10-19), so a read with a
  newer balance is never dropped as an equal `version` (W-29).
- **W-33.** `closeReason: "expired"` is shown next to the status and is not a
  status. A `canceled` Snapshot is final, with or without `closeReason`: it is
  the engine's own cancel, shown as the round's result with no error ("round
  canceled, your bet was returned", W-31; with `closeReason: "expired"` the time
  limit had closed the round first). The shell signs no cancel (W-25 is
  withdrawn), so the Wrapper has no cancel states: nothing is `in-flight`,
  `settling`, `check-later`, `ended`, `not-taken`, or `sent`, there is no "check
  again" for a cancel, and the copy those states had ("Still resolving, contact
  support", "Round ended", "This round failed verification and was canceled.",
  "This round failed verification; it closed before the cancel arrived.") is not
  used.

- **W-34.** Money: the Wrapper MUST read `Amount.value` as a string and use
  `BigInt` for any comparison (for example the bet against the balance), and
  MUST display `Amount.formatted`: its figure, with the currency sign or code
  around it taken off, then the amount's currency code, smaller and muted
  ("10.00 EUR", never "€10.00"; decided by the human, 2026-12-18). The code is
  `Amount.unit` up to its first "-", in capitals (a token's network is not
  shown: "USDT-TRON" is "USDT"). What stands beside the figure is taken off only
  when it is the amount's currency and nothing else: a currency symbol, or the
  `unit`, whole or as that code, with a sign before or after it. Any other
  `formatted` shows whole, as served, with no code after it: one with no digit,
  and one whose figure has other text beside it ("1.5K EUR" is never "1.5 EUR",
  "(1.00)" is never "1.00"). The one total it shows is the start control's for
  several rounds (W-104). It MUST NOT compute money from `normalized` or from a
  multiplier, and MUST NOT use a floating-point number for an amount. After a
  book start's answer (W-86) the Wrapper derives no balance: the balance line
  shows the latest figure read, the Snapshot's own `bet.balance.formatted`
  (W-32), and tells assistive technology it is updating (PROVISIONAL, OQ-20)
  until the Snapshot read lands, in text of its own ("updating"); the figure
  stays still, and the word "Updating…" is not shown in its place (decided by
  the human, 2026-12-15, replacing the decision of 2026-12-09 that showed the
  word and no figure). The figure beats only while a round is in play: the
  newest round the page shows has begun and has neither ended nor shown its
  result (beside a released result of an earlier round, W-100, it beats while a
  later round plays), or a run of autoplay goes on. It beats slowly, like a
  heartbeat, its colour alone moving (nothing grows or shifts), and a beating
  line is told as updating too. With no round in play it never beats: not at
  idle, and not beside a result, even while the shell still holds that round for
  its read (decided by the human, 2026-12-15). The figure is provisional: the
  Snapshot document does not promise that a read taken at `starting` is net of
  the stake, and the round and the balance are read separately, so it may lack
  the stake or the payout until the read lands. Under reduced motion the beat
  stops and the figure is plain (W-47).
- **W-35.** While the status is `starting` or `resolving`, the Wrapper MUST poll
  (but for a book round after W-86's early unlock, whose read the shell owns)
  the Snapshot read (no WebSocket in the first release) with bounded backoff
  (SHOULD: 500 ms rising to 2 s, Wrapper configuration) until the status
  changes, and MUST keep polling at the slow rate after a longer wait, with a
  "taking longer than expected" notice. It MUST stop polling when the status is
  terminal or the session ended. A book round is polled only while `starting`,
  the one status before its result ([W-54](./book-playback.md)). The Wrapper
  doubles the wait after each read (500 ms, 1 s, 2 s, then 2 s); the slow rate
  is that 2 s maximum, also used after a read with no response (W-43).
  PROVISIONAL: the "longer wait" before the notice is 15 s (W-43's request
  timeout) until this spec gives a number. A poll stops in every status but
  `starting` and `resolving`, on a typed error (until the player asks to try
  again), and in any blocking state (W-44). An `active` round whose move or
  cash-out is not confirmed is read in the background (below): that exception is
  to the status rule only, so a typed error stops that read too, until the
  player asks to try again or to check again. Whether a round is over is decided
  in one place, the shell's `isRoundOver`, which the Wrapper's polling and
  rendering read; the Wrapper keeps no status list of its own. A book round's
  start answer (W-86) is the one other source: the shell's own `over()` is true
  from it, and the Wrapper reads that, never a status. From a Snapshot alone,
  `canceled` is final, with or without a `closeReason`. A background read, once
  every 30 s with no notice, also after a read with no response, runs while an
  `active` round's move or cash-out is not confirmed (W-16,
  `RoundState.unconfirmed`), beside its "check again" (the session's
  `checkAgain`, which is then `read`); neither sends or signs anything, and it
  stops once a read clears the state, and, as every poll, on a typed error,
  until "try again" or "check again" (each first clears the typed error shown)
  reads the round again (Wrapper configuration; time comes from the Wrapper's
  injected timers, never the shell).

  **Re-read after a drop.** When the Wrapper drops a Snapshot because its
  `version` is lower than the one shown (W-29), from an action's answer, a read
  it made, or a poll, and no poll runs, it reads the Snapshot again through the
  session's `read`: up to 4 reads at the backoff above (500 ms, 1 s, 2 s, 2 s),
  then one every 30 s (the background rate), until a read is not dropped for a
  lower `version`. It stops on the first such read (taken, at an equal
  `version`, a typed error, a rejected answer, or the session's end), and as
  soon as a poll runs, a typed error or a blocking state shows, or the session
  ended. An equal `version` never starts it. A read with no response waits the
  slow rate (W-43) and counts. A re-read is a read only, never a send or a
  signature; its answer is applied as a poll's (it moves no focus, W-46), and it
  shows no notice. The game gets the read the Wrapper takes, as it gets every
  Snapshot the session shows.
  - **Amended 2026-12-08 (RFC-009, ADR-015).** A bet that gets no answer starts
    the poll at once, first after 0.5 s, until a round with the bet's seed hash
    appears or the engine says none was made (W-84). `starting` under
    `player-seed` ends when the receipt is accepted (W-86); its poll stops at
    the start deadline. The Wrapper validates an `se.snapshot/2` document
    against its own schema (W-28, W-82).

- **W-36.** Idempotency. Each player intent (start, a move, cash-out) gets one
  `idempotencyKey` (`crypto.randomUUID()`), reused for every retry of that
  intent and never for another.
