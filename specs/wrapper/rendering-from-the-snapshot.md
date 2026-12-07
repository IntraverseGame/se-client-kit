# Rendering from the Snapshot

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

- **W-28.** The Wrapper MUST render only from a Snapshot that passed the
  `snapshot` package's validation against `se.snapshot/1` (the schema's keyword
  profile, with the golden vectors). A response that fails validation MUST NOT
  be rendered or forwarded to the game: the Wrapper shows the generic error
  state and logs the schema path of the first failure, never the document.
- **W-29.** The Snapshot is the only source of round state. The Wrapper MUST NOT
  infer hidden state from an absent field, and MUST ignore a Snapshot whose
  `version` is lower than the last one it accepted for the session (a stale
  response). A Snapshot whose presentation, model, `config.kind`, or
  `config.model` differs from the session's first is W-53's changed session
  ([Book playback](./book-playback.md)), final until a reload. It is a tolerant
  reader only within what the schema allows: an optional field the schema lists
  may be absent, and a field the schema leaves open (`context.view`,
  `theme.colorPalette`, `theme.tileStyles`, a book event's `data`) may hold
  members the Wrapper does not read, which it ignores. A field, `status`, or
  value the schema does not allow fails validation (W-28): every object of
  `se.snapshot/1` is closed (the allow-list), so a new field or status reaches
  the Wrapper only with a kit that has synced the new schema. The Wrapper also
  ignores a Snapshot whose `version` equals the last accepted one (it carries
  nothing new). `version` is the per-session counter the Play API document and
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
  (W-26 for a config round, W-52 for a book round), and its transcript state see
  it, so a stale read never moves the round back, fails it, or changes what is
  signed; an equal `version` is read. The comparison is the shell's `isStale`
  (`snapshot-reading.ts`), in the config round's flow (`round-flow.ts`) and in
  the book round (`book-round.ts`); W-16's resend keeps its own rule (only the
  newest read of the round decides it). A stale read the required cancel's own
  reads take (W-25) never reaches the round's tracking, checks, or transcript
  state either, and the cancel's own decision compares versions with the same
  `isStale` (`round-cancel.ts`, #163; the stale answer decided by the human,
  2026-10-29): an answer or a read of the round lower in `version` than the
  round's latest Snapshot or than any of the cancel's own answers and reads
  decides nothing. A stale answer is taken like an answer for another round (it
  tells nothing, so the Snapshot is read, W-25), and a stale read is as if no
  Snapshot was read; neither settles the cancel's state, allows its one resend,
  or is read into the round. An equal `version` is read. An action whose own
  answer was such a stale read hands the UI that answer, which it drops and
  reads again as above; the round itself never read it in.
- **W-30.** The Wrapper MUST declare its capabilities when the session starts:
  presentations `["steps"]` and every `RoundStatus` it handles (all seven: the
  six of R3 and `canceled`, which the cancel path needs). Decided (issue #146,
  2026-10-28; [Book playback](./book-playback.md)): `["steps", "playback"]`, as
  the Wrapper renders a book round; the declaration is still not sent (below).
  - **The carrier** (decided 2026-10-18, RFC-001 Q9, agreed by the backend's
    TPO; specified in the backend's documentation). The declaration is the
    backend's Snapshot negotiation, never the operator handshake
    (`se.operator/1` carries no capability): an optional `capabilities` object
    on the `sessions:redeem` request body, beside `launchCode`, declared once
    per session. It is specified, not built. The redeem request body is a closed
    object today, and the vendored Play API document (`play/v1`) does not list
    the field, so a client that sent it would be refused. The kit sends nothing
    until the vendored Play API document defines the field. The backend adds it
    with the first Snapshot variant (a new `RoundStatus`, or `se.snapshot/2`),
    with no date.
  - **The statuses `se.snapshot/1` defines need no declaration**: a session that
    declares nothing gets `/1` with all of them. Only a status added later waits
    for a declaration.
  - **Until then the Wrapper fails closed.** A status outside the schema fails
    validation (W-28), and a presentation the Wrapper does not render
    (`playback`) is valid but never forwarded to the game. Decided (#146,
    2026-10-28): a `playback` Snapshot is rendered and forwarded by W-50 to W-56
    and RFC-003.
  <!-- TODO(Play API, #69): deferred to #69 (owner: backend; the issue is closed as deferred and reopened when the field ships). Vendor the Play API document once it carries the optional `capabilities` object of the `sessions:redeem` request (specified at the backend's documentation, not built), then send W-30's declaration in it. Reason: the field is specified but not built and not scheduled. -->
- **W-31.** Statuses. The Wrapper MUST handle each as follows:

  | `status`                                   | The Wrapper shows                                                                                                                                                                                                                                                                                                           | Input                                                                      |
  | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
  | `idle`                                     | the bet stepper (`bet.suggestedBets`, defaulting to `bet.defaultBet`, within `minBet` and `maxBet`) and the start control, the balance. A typed error from the call that led here (a void) shows beside it                                                                                                                  | start enabled                                                              |
  | `starting`                                 | "preparing the round"; the game is not shown as ready; the shell is verifying (W-26)                                                                                                                                                                                                                                        | none; cancel is not offered                                                |
  | `active`                                   | the game, ready, only after W-26 passed; the multiplier; cash-out when allowed, its control showing the Snapshot's `cashOutValue` as `formatted` when it carries one (below), else the multiplier                                                                                                                           | game picks, cash-out, cancel (if the game offers it, W-25)                 |
  | `active`, a move or cash-out not confirmed | "your move hasn't been confirmed" (or "your cash-out hasn't been confirmed"), "if it never arrives, the round ends by its time limit", the round id, and "check again" in place of the round; the game stays shown, waiting (W-16)                                                                                          | "check again" (a read only); no pick, no cash-out                          |
  | `resolving`                                | the game with inputs disabled, "resolving"                                                                                                                                                                                                                                                                                  | none                                                                       |
  | `won`                                      | the result, in its words (below), the payout as `formatted` when `payout.value` is above 0, the round id and verify link (W-39)                                                                                                                                                                                             | the next bet: the bet stepper and start, from this Snapshot's `bet` (W-40) |
  | `lost`                                     | the result, in its words (below), the payout as `formatted` when `payout.value` is above 0, the round id and verify link                                                                                                                                                                                                    | the next bet: the bet stepper and start, from this Snapshot's `bet` (W-40) |
  | `canceled`                                 | "round canceled, your bet was returned", the round id and verify link, and with `closeReason: "expired"` the words "the time limit ended this round". `canceled` is final, also after the shell's own cancel; until the cancel is answered the round is `resolving` and the cancel `settling` or `check-later` (W-25, W-33) | the next bet: the bet stepper and start, from this Snapshot's `bet` (W-40) |
  | typed error                                | per [error and degraded states](../wrapper.md#error-and-degraded-states)                                                                                                                                                                                                                                                    | per code                                                                   |

  A round that is over (`won`, `lost`, `canceled`, and the shell's cancel
  `ended`, W-33) shows its result, the round id, and the verify link with the
  next bet beside them: the bet stepper and the start control of the `idle` row,
  drawn from that Snapshot's own `bet` (`suggestedBets`, `defaultBet`, `minBet`,
  `maxBet`, the balance). There is no separate "new round" step: since the
  contract's source the Snapshot read keeps answering the ended round until the
  next `rounds:start`, so the next bet is offered from it, never from an `idle`
  read the Wrapper waits for and never from a mode of the UI's own. The result
  stays until the player starts (W-40). Focus follows W-46: the result heading
  takes it when the player's own action ended the round, and the bet stepper and
  the start control follow it in the tab order.

  **The bet stepper** (RFC-005 section 2; it replaces the row of bet chips). A
  minus control, the bet field, a plus control, and MIN and MAX beside them
  (hidden under 35rem), over the same options as before: the Snapshot's
  `suggestedBets` within `minBet` and `maxBet`, with `defaultBet` among them
  (first when not listed), preset to `defaultBet`, shown in ascending order of
  `value` as a `bigint`. It never invents a value between two options, and every
  comparison stays a `bigint` comparison of `Amount.value` (W-34). An option
  above the balance is shown on the rail but cannot be chosen: plus and MAX stop
  at the highest affordable option (RFC-005 Q8, decided 2026-11-30). Minus and
  MIN are disabled at the lowest option, plus and MAX at the highest one it may
  reach (a bound of a control the state offers, not W-57's placeholder). A rail
  of small marks under the value shows where the bet sits in the list. The field
  is a `spinbutton`: the arrow keys, Page Up and Page Down (three options),
  Home, End, and the mouse wheel step it; its `aria-valuenow` is the option's
  index in the list, never the amount as a number (W-34), `aria-valuemax` the
  highest index it may reach, and `aria-valuetext` the option's `formatted`. A
  change of option rolls the value: the new `formatted` slides in; it never
  shows an interpolated amount between two (W-34, W-48), and with reduced motion
  it does not move. The choice is kept across reads of the same options (unless
  it is no longer affordable). While a start is in flight, and through a run of
  autoplay (W-61), the stepper is disabled. With no affordable option the lowest
  shows, disabled, and the start control cannot be pressed.

  **The payout.** Since the contract's source, `se.snapshot/1` carries `payout`,
  an `Amount` the server computes that says what the finished round credits the
  player: the schema allows it on `won` and `lost` only, `0` included, and
  forbids it on every other status. The Wrapper shows it beside the result as
  "Payout" with its `formatted`, before the balance: on `won` and on `lost`
  alike, only when `payout.value` is above 0, compared as a `bigint` (W-34), so
  a zero payout never shows beside "You lost" (`valid/steps-lost-expired-payout`
  has one, `valid/coinflip-lost-payout-zero` none). It shows the same after the
  shell's own cancel, beside that closure's note (W-33). An absent `payout`
  shows nothing, with no error. The Wrapper never computes an amount from
  `currentMultiplier` or anything else (W-34). `bankedAmount` is reserved for
  partial cash-out, is not served, and is not used.

  **The result's words** (#246). A `won` or `lost` result is worded from the
  round's net outcome, its `payout` against what the round staked, never from a
  multiplier: the stake is the bet the shell sent in the round's start (the
  shell's `RoundState.bet`), and the two are compared as `bigint` base units of
  the same unit (W-34). The status heading reads "You lost" when the payout is
  0, whatever the stake (a zero bet included); otherwise "You won" only when the
  payout is above the stake; "Bet returned" when it equals it, neither a win nor
  a loss; and "Part of your bet returned" when it is below the stake (a book row
  whose multiplier is below 1, an expiry cash-out below the bet). So a book
  round that pays ×0.5 on a €0.20 stake reads "Part of your bet returned" with
  "€0.10", never "You won", although its `status` is `won`. The status words the
  result only when the stake or the payout is not known: a round the shell does
  not hold (a `ROUND_ACTIVE` resume, or the ended round a new page reads), an
  absent `payout`, or a stake in another unit. Then a `lost` status reads "You
  lost", and a `won` one reads "Round over" with the information icon: without
  the stake a payout below it (×0.5 of €0.20, €0.10) cannot be told from a win,
  so no verdict is worded (a payout of 0 still reads "You lost", whatever the
  stake). The payout shows by the rule above, so "Bet returned", "Part of your
  bet returned", and "Round over" show it too. Each wording has its icon with
  its text alternative (W-47): "You won" the win icon; "Part of your bet
  returned" and "You lost" the loss icon, as the round lost money; "Bet
  returned" and "Round over" the information icon. The state edge flashes only
  on "You won" (W-60). The copy of the two returns was decided by the human on
  2026-11-28 (#246).

  **A free bet's result** (#278, #280). The comparison with the stake applies to
  a round paid from the balance only, whose `payout` includes the stake
  returned. On a free bet the round's `payout` is its credit, the winnings only:
  the payout less the stake, never below 0 (the Play API document's
  `rounds:start`; the same as `cashOutValue` below). Compared with the stake, a
  ×2 free-bet win would read "Bet returned" and a ×1.45 one "Part of your bet
  returned". A free-bet round is therefore worded from its credit alone: "You
  won" when the `payout` is above 0 and "You lost" at 0, whatever the stake and
  whatever the `status` (a `won` round whose credit is 0 reads "You lost"),
  never "Bet returned" or "Part of your bet returned", with the same icons and
  the flash on a win only. The payout shows by the rule above. What makes a
  round a free bet is the `grantId` its start sends; the Snapshot carries no
  free-bet marker (`valid/cashorcrash-active-cash-out-value-free-bet`), so the
  Wrapper tells a free bet only from the start the shell sent: the shell's start
  takes a `grantId` (a free-bet grant's, whose stake is the bet; W-22) and its
  `RoundState` records it as `grantId` beside `bet`, which the Wrapper reads as
  the round's marker (`RoundCheck.grantId`). A round the shell does not hold (a
  `ROUND_ACTIVE` resume, the ended round a new page reads, a free bet started by
  another client) is worded from its status, free or paid alike ("You lost" when
  it lost or its payout is 0, "Round over" without a verdict when it won), until
  the Snapshot marks a free bet and carries the stake. The Wrapper offers a free
  bet from the grants the shell reads (W-74: the "Free bet" switch, the grant's
  stake as the bet), and the shell's start is the entry the Wrapper's wording is
  built for. The reference game's book and steps screens word their results for
  themselves (#279, #281); the controller protocol carries neither the stake nor
  a free-bet marker, and this change does not alter it.

  **The cash-out value.** The Snapshot schema's `cashOutValue` field, in
  `se.snapshot/1`, is an `Amount` the server computes that says what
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
  holds, W-26), with every row placed by [W-57](./the-single-screen.md)'s table
  (RFC-004, decided 2026-10-30): the game frame is shown in every row, inert
  outside a playable round (W-58), the status is the bar's status line, and the
  next bet stays beside the result, in the bar. An `active` round is shown as
  "preparing the round", under the stage's scrim with the note that it is being
  checked, until the shell's verdict is `ready`; then it is shown ready, with
  the game playable. A failed verdict shows "this round failed verification" or
  "could not verify the chain" (W-26a), and an out-of-sync round its state
  (W-44), on the stage's cover until the round is over. A round the shell does
  not hold (one resumed from `ROUND_ACTIVE`, W-42) is shown with the cover "This
  round can't be played here" and no control. The start control reads "Place
  bet" at `idle` and "Play again" on a result, with the bet stepper preset to
  `defaultBet`. The cash-out control is shown only when the shell offers it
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
  `stale`, once the round is out of sync, re-issued, failed, or over, and once
  the session has ended); it stays set beside `unconfirmed` after the lost
  resend. The Wrapper reads it only to show "Waiting for your move to be
  confirmed." while a connection problem, a typed error, or the generic error is
  shown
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
  status. A `canceled` Snapshot is final, with or without `closeReason`, also
  when it answers the shell's own cancel or settles it (W-25, the Snapshot
  contract `se.snapshot/1` as vendored); with `closeReason: "expired"` the time
  limit had closed the round first, and it is shown as the round's result with
  no error. After the shell's own cancel, the Wrapper shows the cancel state
  (W-25), which the session gives with every read of the round
  (`RoundState.cancel`); a read from elsewhere never reaches the UI while the
  cancel is `in-flight`, `settling`, or `check-later` (the session gives the
  round's own latest Snapshot instead):
  - `in-flight` and `settling`: the round as it was before the cancel (for the
    required cancel, "this round failed verification", W-26), with inputs
    disabled while a `resolving` read shows it, and no result, no "your bet was
    returned", and no bet stepper;
  - `check-later`: "still resolving — contact support" (the status heading,
    announced politely), with the round id and the verify link (W-39) and a
    "check again" control, beside the round's "this round failed verification"
    (the stage's cover, W-26), and still no result, no "your bet was returned",
    and no bet stepper;
  - `ended`: a neutral "round ended" (the status heading) with the round id and
    the verify link, no win, loss, refund, or bet-returned amount, and no result
    claim; the next bet is offered beside it (W-31), and the round's failed
    verification lifts, as it does once a round is over. The read that settled
    the cancel `ended` is not read into the round (W-25), so the Wrapper then
    reads the Snapshot once (W-35) and shows that read's balance (W-32), still
    under "round ended" while it shows `idle`, until the player starts the next
    round; the read also gives the game the current Snapshot, so it no longer
    shows the round as live. If that read gets no response, a typed error, or a
    rejected answer, it is dropped: the balance of the round's last Snapshot
    stays, with no error state (decided by human review, 2026-10-18). Since the
    synced version a read after the cancel shows the round's real result
    (`canceled`, `won`, or `lost`, the cancel `sent`), so `ended` comes only
    from an `idle` read, which never follows `active` (W-25): a defensive
    fallback;
  - `not-taken`: "this round failed verification" (W-26), the round open until
    its expiry rule closes it, whether the answer or a read showed `active`;
  - `sent` with `canceled`: "round canceled" with "this round failed
    verification and was canceled" (W-26) in place of "your bet was returned".
    When the time limit had closed the round before the cancel arrived
    (`closeReason: "expired"`, the cancel never honored; the contract's source),
    it reads "this round failed verification" instead, followed by "the time
    limit ended this round", never "and was canceled";
  - `sent` with `won` or `lost` (a round that closed by play although the shell
    had sent the required cancel, which was never honored; the contract's
    source): the result, with "this round failed verification; it closed before
    the cancel arrived", the round id and the verify link (W-39), and the next
    bet beside it (W-31). A result with no cancel of the shell's gets no such
    line. (Both decided in human review, 2026-10-19.)

  The cancel states are placed by [W-57](./the-single-screen.md)'s table
  (RFC-004, decided 2026-10-30): "this round failed verification" is the stage's
  cover, with the frame inert, and the cancel's own status ("Resolving", "Still
  resolving — contact support", "Round ended") is the bar's status line.

  The copy (English): "Still resolving — contact support", "Check again", "Round
  ended", "This round failed verification and was canceled.", "This round failed
  verification.", and "This round failed verification; it closed before the
  cancel arrived."

- **W-34.** Money: the Wrapper MUST read `Amount.value` as a string and use
  `BigInt` for any comparison (for example the bet against the balance), and
  MUST display `Amount.formatted`. It MUST NOT compute money from `normalized`
  or from a multiplier, and MUST NOT use a floating-point number for an amount.
- **W-35.** While the status is `starting` or `resolving`, the Wrapper MUST poll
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
  again), and in any blocking state (W-44), except while the shell's cancel is
  `settling` or `check-later` (below). An `active` round whose move or cash-out
  is not confirmed is read in the background (below): that exception is to the
  status rule only, so a typed error stops that read too, until the player asks
  to try again or to check again. Whether a round is over is decided in one
  place, the shell's `isRoundOver`, which the Wrapper's polling and rendering
  read; the Wrapper keeps no status list of its own. From a Snapshot alone,
  `canceled` is final, with or without a `closeReason` (W-25); while the shell's
  own cancel is not settled, the round flow's cancel state decides instead
  (below). While the shell's cancel is `settling` (W-25), the Wrapper also
  polls, through the round flow's `refresh` (the session's `read` is then one of
  the cancel's counted reads), with the same backoff and slow rate, whatever the
  status of the round's last Snapshot; a read with no response, another round's
  Snapshot, `resolving`, a typed error, or a rejected read does not stop it, and
  neither does the round's failed verification (W-26), which the required cancel
  always comes with and which the player could not retry; only a final state
  (W-44: the session ended, another tab, the configuration error) stops it. A
  final read (`canceled`, `won`, `lost`), `active`, or `idle` settles the
  cancel. The shell counts these reads; after 30 it reports `check-later`, and
  the Wrapper stops the fast poll and shows "still resolving — contact support"
  (W-33). In `check-later` the Wrapper reads once when the player asks to check
  again (the session's `checkAgain`, the flow's `checkAgain`), and once every 30
  s in the background (the session's `read`, which is then the same read) until
  the session ends, with no "taking longer" notice, also after a read with no
  response (Wrapper configuration; time comes from the Wrapper's injected
  timers, never the shell). Either read may settle the cancel. The same
  background read, once every 30 s with no notice, also after a read with no
  response, runs while an `active` round's move or cash-out is not confirmed
  (W-16, `RoundState.unconfirmed`), beside its "check again" (the session's
  `checkAgain`, which is then `read`); neither sends or signs anything, and it
  stops once a read clears the state, and, as every poll outside the cancel's
  states, on a typed error, until "try again" or "check again" (each first
  clears the typed error shown) reads the round again. After a read settles the
  cancel, polling follows the round's status as usual: it stops once the cancel
  is `ended`, `not-taken`, or `sent`, whatever the status of the round's last
  Snapshot. Once the cancel is `ended`, the Wrapper reads the Snapshot exactly
  once more, through the session's `read` (the normal read, which passes `idle`
  on to the UI and the game), for the current balance (W-33); it is never
  repeated for the round and restarts no poll beyond what its answer calls for
  (an `idle` one calls for none). A final state (W-44: the session ended,
  another tab) is kept: that read's answer never replaces one, and the session's
  end that answers it is shown.

  **Re-read after a drop.** When the Wrapper drops a Snapshot because its
  `version` is lower than the one shown (W-29), from an action's answer, a read
  it made, or a poll, and no poll runs, it reads the Snapshot again through the
  session's `read`: up to 4 reads at the backoff above (500 ms, 1 s, 2 s, 2 s),
  then one every 30 s (the background rate), until a read is not dropped for a
  lower `version`. It stops on the first such read (taken, at an equal
  `version`, a typed error, a rejected answer, or the session's end), and as
  soon as a poll runs, a typed error or a blocking state shows, or the session
  ended. An equal `version` never starts it. It leaves alone the reads of the
  shell's cancel (`settling`, `check-later`) and the one read after `ended`. A
  read with no response waits the slow rate (W-43) and counts. A re-read is a
  read only, never a send or a signature; its answer is applied as a poll's (it
  moves no focus, W-46), and it shows no notice. The game gets the read the
  Wrapper takes, as it gets every Snapshot the session shows.
  - **Amended 2026-12-08 (RFC-009, ADR-015).** A bet that gets no answer starts
    the poll at once, first after 0.5 s, until a round with the bet's seed hash
    appears or the engine says none was made (W-84). `starting` under
    `player-seed` ends when the receipt is accepted (W-86); its poll stops at
    the start deadline. The Wrapper validates an `se.snapshot/2` document
    against its own schema (W-28, W-82).

- **W-36.** Idempotency. Each player intent (start, a move, cash-out, cancel)
  gets one `idempotencyKey` (`crypto.randomUUID()`), reused for every retry of
  that intent and never for another.
