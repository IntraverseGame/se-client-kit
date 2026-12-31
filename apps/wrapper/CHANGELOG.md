# @intraverse/se-client-wrapper

## 0.6.0

### Minor Changes

- [#483](https://github.com/IntraverseGame/se-client-kit/pull/483) [`9ec8dd1`](https://github.com/IntraverseGame/se-client-kit/commit/9ec8dd188d272d8e91984ebd40a2fd66ac78af9a) Thanks [@mimshins](https://github.com/mimshins)! - The player sees a round one request sooner: a book round's result, and a steps
  round's board, come from the start's answer, and the Snapshot is read in the
  background.
  
  What a game developer needs to know. No message changed, and no game needs a new
  build.
  
  - A steps game is no longer sent `starting` for the round it starts: its first
    copy of the round is `active`.
  - A book game's first copy of a round can be its result, with no `starting`
    before it.
  - For a game without `overlap`, a later copy that only repeats one already
    given (same round, status, and step) is not sent.
  - A book game that declares `reveal` without `overlap` behaves as before: the
    result comes with the Snapshot read.
  
  The bridge gains an optional `onSent` and `sendSnapshot`'s `unlessRepeated`, and
  the Wrapper records the local `se.play.press`, `se.play.game`, and
  `se.play.bar` performance marks. Nothing is sent or stored.

- [#455](https://github.com/IntraverseGame/se-client-kit/pull/455) [`6f192e6`](https://github.com/IntraverseGame/se-client-kit/commit/6f192e6497cb76ad57a05a24ded6664ec9ad613e) Thanks [@prhdm](https://github.com/prhdm)! - The verify page gains a verifier status page at `/verify/status`: what a process that SuperEngine runs, and that keeps recomputing settled rounds from public data, last reported, read from `GET /verify/v1/status` about every 30 seconds while the page is visible. It is SuperEngine's own report, shown as information and never with the round page's green "matches" look: to check a round without trusting it, open the round's page. A zero is a clean result only while that process reports `ok`; an error or an unreadable answer is "Status unavailable". The two pages link to each other. A host that rewrites `/verify/rounds/*` to `/verify/index.html` must rewrite `/verify/status` the same way, before this version is deployed: every round page links to it. Until the API serves the route, the page says "Status unavailable".

- [#464](https://github.com/IntraverseGame/se-client-kit/pull/464) [`02f5426`](https://github.com/IntraverseGame/se-client-kit/commit/02f5426020cf1017539b96a1d757b970a7d31cd4) Thanks [@prhdm](https://github.com/prhdm)! - The verify page checks a round whose record the engine wrote in a signed batch.
  Check 20 still reads the round from its registry first. When the registry holds
  none and the evidence says `batched`, the page checks the engine's signed
  statement of the record, its path to the batch's root, and the signed batch
  head, then reads the root from the `RecordRootRegistry` contract and, for a
  config round, the registered terms. A pass needs the root on chain; a served
  statement alone never passes. A declared delay is shown and changes no result.
  
  Check 20 no longer fails a config round that never started: such a round has no
  record. It fails a book round served as `canceled`: a book round has no cancel.
  
  The verify page's configuration gains the optional `recordRootRegistry`, the
  contract's address. Without it a batched record is "not checked". Set it only in
  the verifier's document: the Wrapper refuses it as an unknown field. The page
  and the status page accept the new fields `playerSeed.records`,
  `recordIncident`, and `incidents`.
  
  The deploy order of batched records: the server deploys first, with batched
  records off; then the kit; then batched records are turned on.
  
  `@intraverse/se-client-signing` gains `hashRecordStatement`, `hashBatchHead`,
  `recoverRecordStatement`, and `recoverBatchHead`, with the types
  `RecordStatement` and `BatchHead`.
  
  `@intraverse/se-client-contracts` has the verify API document with a batched
  round's `playerSeed.records`, `recordIncident`, and the verifier status route,
  and its types. `VERIFY_ROUTES` of
  `@intraverse/se-client-play-client` names that route, `getVerifierStatus`.

- [#474](https://github.com/IntraverseGame/se-client-kit/pull/474) [`1c4c48b`](https://github.com/IntraverseGame/se-client-kit/commit/1c4c48b0e0a1796bf9e3f7edc810df5c6da271e9) Thanks [@prhdm](https://github.com/prhdm)! - The verifier status page shows when the report was made, from the new field
  `asOf`. A report more than 15 minutes old by the reader's clock is "out of
  date", not a clean result.
  
  `@intraverse/se-client-contracts` has the verify API document that defines
  `asOf` and states the whole check of a `RecordProof`.

### Patch Changes

- [#485](https://github.com/IntraverseGame/se-client-kit/pull/485) [`34ecd28`](https://github.com/IntraverseGame/se-client-kit/commit/34ecd281b2f6bd552dea3708a83eaad847e84e0c) Thanks [@mimshins](https://github.com/mimshins)! - `@noble/curves` 2.5.2 and `@noble/hashes` 2.5.1. Signatures and hashes are unchanged; hashing is faster and the Wrapper is about 7.6 KB larger (under 2 KB of it downloaded).
- Updated dependencies [[`34ecd28`](https://github.com/IntraverseGame/se-client-kit/commit/34ecd281b2f6bd552dea3708a83eaad847e84e0c), [`9ec8dd1`](https://github.com/IntraverseGame/se-client-kit/commit/9ec8dd188d272d8e91984ebd40a2fd66ac78af9a), [`7006134`](https://github.com/IntraverseGame/se-client-kit/commit/700613474724bd217097e16adf3c9fb6a1736e9e)]:
  - @intraverse/se-client-shell@0.6.0

## 0.5.1

### Patch Changes

- [#468](https://github.com/IntraverseGame/se-client-kit/pull/468) [`b1af44e`](https://github.com/IntraverseGame/se-client-kit/commit/b1af44e05229053b7454ad7708ef06a8fa8f4188) Thanks [@mimshins](https://github.com/mimshins)! - The first published version with the changes listed under 0.5.0, which was versioned but never published.
- Updated dependencies [[`b1af44e`](https://github.com/IntraverseGame/se-client-kit/commit/b1af44e05229053b7454ad7708ef06a8fa8f4188)]:
  - @intraverse/se-client-shell@0.5.1

## 0.5.0

### Minor Changes

- [#449](https://github.com/IntraverseGame/se-client-kit/pull/449) [`4187f6b`](https://github.com/IntraverseGame/se-client-kit/commit/4187f6b36592e7501877a6a981a1c1aff98057fe) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The `sound` capability of `se.controller/1` (ADR-020): `{ type: "sound", on }`
  in both directions. The shell's bridge sends a game that declared it whether it
  may sound now (`soundEnabled`, `sound`), and hands the game's own button's
  request to the Wrapper (`onSoundRequest`), which answers it (`answerSound`).
  The Wrapper's menu gains a Sound switch right after "This session", on at every
  page load and kept in memory only; the game may sound while it is on and the
  page is visible, and the game frame gets `allow="autoplay"`. Games without the
  capability are unchanged.
  
  The Wrapper's page gzip budget rises by 1 KiB, to 110592 bytes.

- [#443](https://github.com/IntraverseGame/se-client-kit/pull/443) [`bb50279`](https://github.com/IntraverseGame/se-client-kit/commit/bb50279e82c60e1bfa34b20e30b847e33225372f) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Amounts show their figure without a currency sign, followed by the currency's code, smaller and muted ("10.00 EUR", "1.00 USDT"). The balance, the bet, and a result's payout are a little larger. With several rounds chosen, the start control shows what the press stakes in all ("Place bet 50.00 EUR").

- [#453](https://github.com/IntraverseGame/se-client-kit/pull/453) [`0fca4f1`](https://github.com/IntraverseGame/se-client-kit/commit/0fca4f12278ae01d1089955278542b9664b1cc72) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Several rounds from one press (the vertical controller's number of rounds): the chosen count is no longer lowered when the balance or the free places do not hold it; the start control waits instead. Each result of such a press shows what the press's rounds have paid in all so far, worded against what they staked. The shell's `start` takes an optional `batch` label, given back with the round's result as `RoundState.batch`.

- [#440](https://github.com/IntraverseGame/se-client-kit/pull/440) [`ff60753`](https://github.com/IntraverseGame/se-client-kit/commit/ff607538a0140a6e9e7fa9de68912bc274eb2d4c) Thanks [@amirosein-union](https://github.com/amirosein-union)! - A game can name the controller it is drawn for in the optional `controller` of its `hello` (`se.controller/1`): an open name, where one a Wrapper does not know means its default bar. For `vertical` the Wrapper's control bar stands in a column at the left of the game from 992 CSS pixels wide, and the game keeps the whole height. For `split`, from the same width, the menu, the balance, the receipt, and the round's status stand in a compact ledger at the left of the bottom, and the round's controls at the right: the start control as a ringed, see-through disc that shows a spin mark, Turbo and Autoplay as pills beside it, and the bet stepper below; over the game the ledger is the floating bar's glass and the round's controls a thinner one. In the vertical controller a Manual / Auto switch takes the autoplay segment's place, Max is offered without Min, and Turbo is a two-speed switch. In the vertical controller Max has no outline, only a hover fills it, and a short rule stands between the plus step and Max. The bar is hidden until the game's `hello` is answered, for 5 s at most. A popover of the bar now opens under its button where there is more room there. A game can also offer several rounds from one press in the optional `multiBet` of its `hello` (a unit name and its counts): with `overlap`, the vertical controller shows the counts the session can hold and one press starts that many rounds. The shell's `HelloMessage` has the optional `controller` and `multiBet`, and `onCapabilities` passes them as a second argument (`HelloAsks`). The default control bar is now a row of separate rounded pills (the menu, the balance, and the fairness receipt with the return to player; the bet with its step dots; Turbo, Place bet, and autoplay), in one row from 992 CSS pixels, two rows from 640, and one pill to a row under 640, in the kit's own colours and type. Floating pills leave the game's gaps between them undimmed (ADR-024), and the receipt shows its check state by its mark alone.

- [#454](https://github.com/IntraverseGame/se-client-kit/pull/454) [`09c96da`](https://github.com/IntraverseGame/se-client-kit/commit/09c96dad951eaac17bfb6aa628d1d384272173de) Thanks [@amirosein-union](https://github.com/amirosein-union)! - A game that declares `inset` can name the `vertical-overlay` controller in its `hello`: from 68rem, at an aspect ratio of 4:3 or wider, the vertical controller's column, with its number of rounds, floats on glass over a stage as wide as the page, at the left and centred vertically, when the column and its gaps fit the page's height. Otherwise, from 62rem, it stands beside the stage as `vertical` does. The game is told a band of 0 and no side inset, so it keeps its interactive content clear of the left column. Without `inset` the name means `vertical`.
  
  In the vertical controller a result shows its amount without the win or loss mark, and while the game reveals a result the status's "Revealing" and its progress icon stand alone: "The game is showing the result." is no longer shown there, as in the split controller.

- [#450](https://github.com/IntraverseGame/se-client-kit/pull/450) [`212cf90`](https://github.com/IntraverseGame/se-client-kit/commit/212cf9025d6c75b72a7304e39795d15cc781c005) Thanks [@amirosein-union](https://github.com/amirosein-union)! - In the default bar, the ledger becomes two pills, one over the other: the menu and the balance, then the fairness receipt and a "Win" field as large as the balance, showing the last result's payout in its colour ("–" before the first). The middle status pill is gone: no result, round state, or multiplier is drawn there; its heading stays for assistive technology. It still shows for a round line the player must read or reach: an earlier page's round, a move not yet confirmed, or a round a cover state names. Errors fold their detail behind a "Details" toggle. Controllers a game names keep their status line.

### Patch Changes

- [#444](https://github.com/IntraverseGame/se-client-kit/pull/444) [`2c9ffcb`](https://github.com/IntraverseGame/se-client-kit/commit/2c9ffcb49b6ab005aca19f6b8fd5a9833ac704f2) Thanks [@amirosein-union](https://github.com/amirosein-union)! - `PlaySession.places()` (new, additive) returns the places of the overlap depth still free: the depth less the rounds in flight, the ended rounds queued behind an earlier one, and the released results not yet shown. The Wrapper takes the rounds a press of several offers and starts from it, so a press never starts more rounds than the shell accepts.

- [#463](https://github.com/IntraverseGame/se-client-kit/pull/463) [`5c57afd`](https://github.com/IntraverseGame/se-client-kit/commit/5c57afd7e8e69442b3bfdcd52f5385708114632d) Thanks [@amirosein-union](https://github.com/amirosein-union)! - In the vertical controller's Auto mode, what stops a run is said in a tooltip behind an info button beside "Rounds", on hover or focus, instead of in a paragraph that could push the column past the page's height.

- [#461](https://github.com/IntraverseGame/se-client-kit/pull/461) [`596906f`](https://github.com/IntraverseGame/se-client-kit/commit/596906fed2074b36b9c97c95ae2ff25235c0728b) Thanks [@mimshins](https://github.com/mimshins)! - The controllers' rounded parts now sit evenly inside their pills and cards: every part is as far from its pill's end as from its top. The default bar's Turbo switch is one raised chip with centred marks, not a switch inside a pill, and it no longer collapses in the vertical controller between 992 and 1120 pixels. Notes and alerts are toasts of one look in every controller, at the bottom of the page and never on the bar's controls: centred on the page, or beside the vertical controller's column, where they stay in view when the iframe's bottom is out of the window; an alert's detail folds behind its toggle everywhere. In the vertical controller the "Demo Play" badge stands at the far end of the balance's row. While the page loads and once the session is over, a game's vertical or split controller gives way to the default bar, so no empty card shows. A control that is hidden while it holds the keyboard focus hands it to a heading. In the default bar the balance stands in one place in every state, the win ends its row, the "Make your pick" prompt fills its place, and the autoplay count of three digits fits its button at every width. An earlier round's pill is as wide as its line, its controls together at the end, and a menu that stands alone is one round button.

- [#460](https://github.com/IntraverseGame/se-client-kit/pull/460) [`6a4145d`](https://github.com/IntraverseGame/se-client-kit/commit/6a4145d16df7b308760a013d25364e2620877d19) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper's page gzip budget rises by 1 KiB, to 111616 bytes.

- [#452](https://github.com/IntraverseGame/se-client-kit/pull/452) [`974f1d8`](https://github.com/IntraverseGame/se-client-kit/commit/974f1d8da0134dc1f500ee8f111e45416dc87ded) Thanks [@amirosein-union](https://github.com/amirosein-union)! - In the split controller, alerts and notes now stand at the bottom of the bar, between the ledger and the disc, instead of over the middle of the game. While the game reveals a result, the ledger already reads "Revealing", so the "The game is showing the result." note is no longer shown there.

- [#442](https://github.com/IntraverseGame/se-client-kit/pull/442) [`c84f646`](https://github.com/IntraverseGame/se-client-kit/commit/c84f646f360ae6f3b1e155dddaedf682ad57482a) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The start control keeps a visible edge under forced colours.
- Updated dependencies [[`4187f6b`](https://github.com/IntraverseGame/se-client-kit/commit/4187f6b36592e7501877a6a981a1c1aff98057fe), [`2c9ffcb`](https://github.com/IntraverseGame/se-client-kit/commit/2c9ffcb49b6ab005aca19f6b8fd5a9833ac704f2), [`0fca4f1`](https://github.com/IntraverseGame/se-client-kit/commit/0fca4f12278ae01d1089955278542b9664b1cc72), [`ff60753`](https://github.com/IntraverseGame/se-client-kit/commit/ff607538a0140a6e9e7fa9de68912bc274eb2d4c)]:
  - @intraverse/se-client-shell@0.5.0

## 0.4.3

### Patch Changes

- Updated dependencies [[`883fa3d`](https://github.com/IntraverseGame/se-client-kit/commit/883fa3d67e7a0b9505b60cad843e4966742f1402)]:
  - @intraverse/se-client-shell@0.4.3

## 0.4.2

### Patch Changes

- Updated dependencies []:
  - @intraverse/se-client-shell@0.4.2

## 0.4.1

### Patch Changes

- Updated dependencies []:
  - @intraverse/se-client-shell@0.4.1

## 0.4.0

### Minor Changes

- [#410](https://github.com/IntraverseGame/se-client-kit/pull/410) [`a9714b5`](https://github.com/IntraverseGame/se-client-kit/commit/a9714b5d6a9d27f483b0532108030c2b01b171c6) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper closes the session when the player leaves (W-103, [#392](https://github.com/IntraverseGame/se-client-kit/issues/392)). The lobby
  control sends the close first and navigates by its own anchor when the close
  answers or after 500 ms, whatever the answer is; a `pagehide` sends it too.
  Every close is a `keepalive` fetch. A page restored from the back/forward cache
  after a close shows the session-ended state and calls nothing. One close per
  session. No error is shown for it, and a failed close is not retried when the
  page is left. The size budget of the release output was raised by the human on
  2026-12-16 from 316416 to 318464 bytes, and of the page gzip from 98304 to 99328 bytes, for
  the session close ([#392](https://github.com/IntraverseGame/se-client-kit/issues/392)).

- [#409](https://github.com/IntraverseGame/se-client-kit/pull/409) [`c14e16a`](https://github.com/IntraverseGame/se-client-kit/commit/c14e16a42781d50ce50c14828038dd4f086d3e2b) Thanks [@mimshins](https://github.com/mimshins)! - A demo session (a Snapshot whose `context.mode` is `"demo"`) shows a "Demo Play"
  badge in the control bar's balance slot, in every state, as text.
  `INSUFFICIENT_FUNDS` reads "Lower your bet." there, and no deposit control is
  offered in a demo session; the lobby is unchanged. The Wrapper reads the new
  optional `demoSigner` of the environment configuration for the signer and the
  demo domain of a demo round, set by the shell.

- [#406](https://github.com/IntraverseGame/se-client-kit/pull/406) [`282b0fb`](https://github.com/IntraverseGame/se-client-kit/commit/282b0fbf3ba8e4f5dd7cddf16368483f5cb5816c) Thanks [@amirosein-union](https://github.com/amirosein-union)! - While a game that declared the `reveal` capability plays a result's reveal, the
  control bar holds that result: it reads "Revealing", shows no result, payout, or
  balance, and keeps its next bet in place but busy (open for a game with
  `overlap`; a run's stop still works); a run of autoplay waits. The result shows
  when the game says `revealed` for its round (or with no round, for every held
  round), or after that round's 10 s deadline. Rounds in flight together are held
  at once, each released on its own, an overlapping round's released result
  included. For such a game the bar shows no book round's result from the start's
  answer: it waits for the Snapshot the game is sent. The focus the player's own
  action called for moves to the result heading when the reveal ends. A blocking
  state still shows at once, and no check or amount waits on the game.

### Patch Changes

- Updated dependencies [[`a9714b5`](https://github.com/IntraverseGame/se-client-kit/commit/a9714b5d6a9d27f483b0532108030c2b01b171c6), [`c14e16a`](https://github.com/IntraverseGame/se-client-kit/commit/c14e16a42781d50ce50c14828038dd4f086d3e2b), [`282b0fb`](https://github.com/IntraverseGame/se-client-kit/commit/282b0fbf3ba8e4f5dd7cddf16368483f5cb5816c)]:
  - @intraverse/se-client-shell@0.4.0

## 0.3.0

### Minor Changes

- [#398](https://github.com/IntraverseGame/se-client-kit/pull/398) [`3eb0473`](https://github.com/IntraverseGame/se-client-kit/commit/3eb04739db8d875b143927b367a6fdd3267f5aa0) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Overlapping book rounds (RFC-011, ADR-018, W-100). The controller protocol
  gains the `overlap` capability: a game's `hello` may declare it beside `inset`
  and `turbo`, and the bridge then sends one
  `{ schema: "se.controller/1", type: "rounds", depth }`, once the accepted
  `hello` came and the session has its first validated Snapshot, whether or not
  the game is given it: depth 8
  (`OVERLAP_MAX_DEPTH`) in a book session, 1 otherwise. Only the first valid
  `hello` counts. With depth above 1 a manual bet goes beside the rounds in flight,
  each round is held by its id, its result comes from its own start's answer, and
  results reach the UI and the game in bet order; the bridge compares `version`
  within one round for such a game. A start is refused `round-exists` when every
  place of the depth is taken or when a free bet would join a round in flight,
  and autoplay stays serial (`busy` with a round in flight). A round with no
  commitment that is both no longer the newest (the last in bet order the page
  holds) and past the 30 s wait, and every unsigned round after a failed check, is
  given up and never signed. A book round whose receipt comes with no result ends
  at its receipt once it is not the newest, and is released with no amount; no
  read reaches the UI as an ended Snapshot of a round whose result waits to be
  released. The evidence store
  never evicts the record of a round in flight, nor of a round whose result has
  not shown yet; `evidence-full` comes when the store cannot make room for the
  bet's record (its count or byte cap passed with no record that may leave, kept
  seeds of unknown fate and starts with no receipt counting too), or storage
  refuses the write. A result not shown yet holds its place of the depth (`round-exists`). An
  evidence store without `setOpenRounds` keeps overlap off (depth 1). Public API, every change additive:
  the type `RoundsMessage` (also on the `./controller` entry), the type
  `RoundResult`, the value `OVERLAP_MAX_DEPTH`; `PlaySession`'s `depth()`,
  `inFlight()`, `onRoundResult()`, `resultShown(roundId)`, `full(free?)` (the
  shell's own count of the places taken, for the Bet control), and
  `onDepth(listener)` (told once, when the game's `hello` fixed the depth); `GameCapability` gains `"overlap"`;
  `RoundState` gains the optional `givenUp` (a round given up, nothing signed)
  and the optional `endedAtReceipt` (a round ended at its receipt, no amount);
  `ControllerBridge` gains `presented()` and `ControllerBridgeOptions` the
  optional `presented` and `onRounds`, for the `rounds` message and the copies
  that follow it;
  and `EvidenceStore` gains the optional `setOpenRounds(ids)`, which keeps every
  round in flight and every result not shown yet. `EvidenceStore.setOpen(id)` is unchanged: an embedder's own
  store without `setOpenRounds` keeps working, and the shell then keeps only the
  latest round's record open. In the Wrapper, the bet control stays open while a book round
  plays, released results show one after another with their own round id and
  verify link (a round ended at its receipt keeps its real status and shows
  "Round over" with a note to open the verify link, no amount, and the balance
  updating; a round whose signed receipt refused it as late with W-86's line,
  and one past its start deadline with no receipt, not the newest, as "Round
  over", claiming no refund), a full engine's `ROUND_ACTIVE` is worded as the page's own
  earlier bets, and the menu lists recent rounds. A game without the capability
  plays exactly as before. The Wrapper's size budget is raised by the human for
  this change (2026-12-14): the page to 98304 bytes gzip (RFC-011 decision 11)
  and the output to 311296 bytes.
  
  A behaviour change for every page, with overlap and without (RFC-011 decision
  21, decided 2026-12-14): after a start deadline with no receipt, the round is
  still read before anything shows, but W-86's refund line ("the round is
  cancelled and your stake is returned") now shows only for a signed late receipt
  (`late`, or `not open` after the deadline) or when that read shows a config round `canceled`; for a book round only the receipt does (a read that shows the session `idle` counts as a failed read). When the read fails, or shows the round not over with no receipt,
  the round ends for the page with no result (`RoundState.endedAtReceipt`), and
  the Wrapper shows "Round over" with a note to open the verify link, the round id
  and verify link, no amount, and the balance updating; it claims no refund. A
  page without overlap used to show the refund line on any deadline with no
  receipt. W-84's recovery of a bet with no answer now stops at 15 s of elapsed
  time on the injected clock, a slow read included: its last read is aborted at
  that end.

### Patch Changes

- [#405](https://github.com/IntraverseGame/se-client-kit/pull/405) [`9a2c1b2`](https://github.com/IntraverseGame/se-client-kit/commit/9a2c1b2539ec542a4cea8c9e8e5cff4468451985) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The HUD's balance no longer reads "Updating…" while a result's balance is on its
  way (W-34): it shows the latest balance read, still, and assistive technology is
  told it is updating. The figure beats slowly, like a heartbeat, in colour alone,
  only while a round is in play; reduced motion stops the beat. The menu's "Recent
  rounds" (W-100) is an accordion, closed whenever the menu opens, with the count
  in its row and a list that scrolls within a bounded height when opened. For a
  game whose bets overlap, the start control reads "Play" beside a result, not
  "Play again", and a press of it within 80 ms of the last bet sent is dropped.
  Every button shows the pointer cursor and sinks a little while it is pressed.
- Updated dependencies [[`3eb0473`](https://github.com/IntraverseGame/se-client-kit/commit/3eb04739db8d875b143927b367a6fdd3267f5aa0)]:
  - @intraverse/se-client-shell@0.3.0

## 0.2.2

### Patch Changes

- [#401](https://github.com/IntraverseGame/se-client-kit/pull/401) [`de3fc7a`](https://github.com/IntraverseGame/se-client-kit/commit/de3fc7aa446000afe1cbbf15a08a986229deca73) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The Wrapper accepts a Snapshot whose played steps carry `losingIndices`, every
  loser of the step. A Wrapper without this release refuses such a Snapshot, so
  it must reach an environment before the backend serves the member. The game's
  copy of the Snapshot does not carry the member yet.
- Updated dependencies []:
  - @intraverse/se-client-shell@0.2.1

## 0.2.1

### Patch Changes

- [#396](https://github.com/IntraverseGame/se-client-kit/pull/396) [`1d88953`](https://github.com/IntraverseGame/se-client-kit/commit/1d8895364a28d9596983b1dae908b49b4af8228f) Thanks [@mimshins](https://github.com/mimshins)! - Released again with no code change. The release of 0.2.0 stopped before npm:
  `@intraverse/se-client-signing` 0.1.2 packed with other bytes than the
  registry's, since its manifest names the contracts' new version as a
  development dependency. Signing is 0.1.3 now ([#395](https://github.com/IntraverseGame/se-client-kit/issues/395)), and this release
  publishes it with contracts 0.2.0, snapshot 0.2.0, play-client 0.1.3 and shell
  0.2.0, which 0.2.0's release did not publish.

## 0.2.0

### Minor Changes

- [#373](https://github.com/IntraverseGame/se-client-kit/pull/373) [`3e2863f`](https://github.com/IntraverseGame/se-client-kit/commit/3e2863f36891e80c7104921051ac3627115d519a) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Autoplay per operator and run limits (W-61). Autoplay's policy now comes only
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

- [#374](https://github.com/IntraverseGame/se-client-kit/pull/374) [`6057952`](https://github.com/IntraverseGame/se-client-kit/commit/6057952ee6c2770492ae7f8e8789a12eadfc7ee7) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The control bar offers a Turbo toggle button (`aria-pressed`) to a game that
  declared the `turbo` capability (RFC-010), and sends each change to the game as
  `settings`. It is a bolt in the bar's neutral colours, deep green with a filled
  bolt when pressed, with the word "Turbo" (and "on" while pressed) from 66rem.
  The setting is kept in memory only, starts off on every page, is
  hidden once the game is found incompatible, and never changes a round, a check,
  or autoplay's interval.

### Patch Changes

- [#376](https://github.com/IntraverseGame/se-client-kit/pull/376) [`a4e9769`](https://github.com/IntraverseGame/se-client-kit/commit/a4e9769c288cd841140e8d9de90d53c7a47e7fe3) Thanks [@amirosein-union](https://github.com/amirosein-union)! - A book round's next bet unlocks as soon as the start's answer arrives (W-86),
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
  waits for the read as before. Autoplay goes on from the shell's own `over()`,
  and sees the shell's own reads. A result that comes after a late commitment
  is told to the UI at once. Once the next bet made another round current, the
  earlier round's read is not repeated, a read in flight no longer lets a second
  start through, and a failed agreement check still shows the failed-round state
  for that round.

- [#391](https://github.com/IntraverseGame/se-client-kit/pull/391) [`a80636b`](https://github.com/IntraverseGame/se-client-kit/commit/a80636bc590d4e8308722564266db79ea264367c) Thanks [@mimshins](https://github.com/mimshins)! - Give the control bar more room and clearer controls. The bet stepper is taller,
  so its "Bet" label, amount, and rail no longer touch its edges, and Min and Max
  are real buttons of the same height with the control colours and a hover state.
  The Turbo control is now a switch (`role="switch"`, `aria-checked`) that uses the
  free-bet switch's track: on, the thumb moves along a filled track; off, the
  track is ringed so it stays visible. The word "on" is gone. The fairness chip's
  label is centred, with even padding.
  
  The start control and the receipt's "Verify this round" are paper-white with
  dark text, and mint now means only a checked proof or a win: the switches, the
  bet rail, and the focus ring no longer use it. Labels are in sentence case
  without letter-spacing, and text uses two weights only, so the bar looks the
  same on macOS and Windows. A win's amount is the bar's one large figure.
  
  The menu is a list of sections divided by lines, its links and wallet entry
  borderless rows. A book round's return to player stays in the bar, as small
  secondary text under the status row, at idle and after a result; only a book game with a
  return to player has that row, so other games keep the slimmer bar.
  The round receipt shows its checks with a tick or a ring, the seed parts as
  labelled values, and its actions with glyphs: "Verify this round" first, then
  Copy round ID, which says "Round ID copied" or "Round ID not copied" after a
  click and announces it. The receipt is never cut off: it takes the room above
  its button, and its actions stay in view while its checks scroll. An alert now
  sits above the bar as a compact box, its words in one column and its controls
  beside them, instead of scrolling inside the status slot; the bar keeps its
  height. A low balance reads "Balance too low" and offers the deposit.
  
  The bar keeps one composition in every state: while a round is in play the bet
  stepper stays in place, locked on the round's stake, and Place bet stays,
  disabled and busy, so nothing moves or leaves a hole. The status line is the
  heading with the multiplier or payout beside it, one row on narrow screens, and
  at idle it no longer says "Place your bet" beside Place bet. No text in the bar
  is cut short: what the status says more of ("Your bet was returned.", a time
  limit, a wait, a slow answer) shows in full on a note line above the bar, and
  the lines that only repeated the bar are gone. "Resolving" now reads "Settling
  the result", and screen readers read the "Make your pick" prompt. The round
  receipt has a slot of its own, so it never moves with the text. The bar is one
  line from 992 pixels wide, so a 1024-pixel frame gets it too; Min and Max show
  where that line has room. The coloured line along the bar's top edge and the
  alert's thick left stripe are gone. A session that ended shows its message and
  the way back to the lobby on one card, and the bar keeps only the menu. In
  Windows' high-contrast mode the switches now show whether they are on.
  
  The verify page in the release artifact leads with its verdict: a larger mark
  and an outlined card, and a round where an applicable check did not run says so
  in its headline, with a warning mark instead of the tick. Checks that do not
  apply to a round say so, each check opens with one plain sentence before its
  fields, and an openable row has a clear chevron. Each comparison's badge sits
  at the end of its row, Copy says "Copied" or "Not copied" after a click, and the
  header's "open source" links to the kit's public repository in a new tab,
  without a referrer.
  
  The Wrapper, the verify page, and the signing page share one set of design
  tokens (a type, space, and radius scale and one palette), so their controls,
  badges, and cards have the same measures.

- [#393](https://github.com/IntraverseGame/se-client-kit/pull/393) [`42bc1d9`](https://github.com/IntraverseGame/se-client-kit/commit/42bc1d9ef4d31d5fe9f3b876b26e69f6f35d9762) Thanks [@mimshins](https://github.com/mimshins)! - Fix places where the bar overflowed, and polish a few of its controls:
  
  - The round line (an earlier round, or a round on a cover) no longer scrolls
    inside the bar. Where the bar is narrow, its copy and download controls show
    their icon alone, the verify link reads "Verify", and the return to player
    "RTP"; what assistive technology reads is unchanged. Its controls share the
    round id's row at every width, with the return to player on the row under
    them.
  - After a session ends, the rounds kept in this browser are listed on the
    session-ended card, not in the bar, so neither the bar nor the page scrolls.
    On a narrow card each round's controls stack, full width; on a wider one
    they share one compact row.
  - On small screens the alert and note above the bar take the bar's full width.
  - A busy start control keeps its label clear of its spinner beside the Turbo
    switch too.
  - The receipt's "Verify this round" button draws its arrow in its own colour.
  - From 50rem to 62rem the row of controls fits beside a 15 px scroll bar: next
    to the Turbo switch the autoplay segment narrows to the 2.75rem target.
  - The autoplay popover has a heading, the two limits side by side with the
    currency inside the field and "No limit" as the placeholder, every count in
    one row under "Rounds", and the stop conditions last.
  - The autoplay segment wears the start control's fill and a loop icon.
  - Under reduced motion the busy spinners keep turning, so a wait no longer
    looks frozen; other motion stays off.
  - At 320 px wide, the page no longer scrolls sideways where the scroll bar
    takes space (Windows, Linux).

- [#393](https://github.com/IntraverseGame/se-client-kit/pull/393) [`42bc1d9`](https://github.com/IntraverseGame/se-client-kit/commit/42bc1d9ef4d31d5fe9f3b876b26e69f6f35d9762) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper page no longer ships Vite's modulepreload polyfill, which never
  acted on the page.

- [#379](https://github.com/IntraverseGame/se-client-kit/pull/379) [`452af65`](https://github.com/IntraverseGame/se-client-kit/commit/452af65ae01bf66d199deb3bc163879f6415b8cf) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Show a finished round's result as its served payout alone, coloured by outcome:
  "+" and green for a win, yellow for part of the bet returned, red at zero, and
  neutral when the bet or the payout is not known, with no visible win/loss words
  (the outcome keeps its icon and accessible text; reduced motion disables the
  result animation). The reference game shows its multiplier, not a money amount.
  Make book RTP quieter, keep the round ID inside the receipt and its accessible
  name rather than on the button, and group the seed editor's actions with
  readable guidance and errors in the menu.

- [#388](https://github.com/IntraverseGame/se-client-kit/pull/388) [`d3f3f40`](https://github.com/IntraverseGame/se-client-kit/commit/d3f3f4071db55821a8580550f2a82d2696d528ec) Thanks [@amirosein-union](https://github.com/amirosein-union)! - From 40rem to 50rem, where the start slot stays 11rem with the autoplay segment,
  a Turbo button in the same slot no longer pushes the segment out of the bar:
  beside it the segment narrows to 2.75rem and the start control's label is set at
  0.75rem. In that band a busy start control keeps 1.5rem for its spinner, set
  0.5rem from its end, so the label fits at rest and clear of the spinner while a
  run goes.

- [#360](https://github.com/IntraverseGame/se-client-kit/pull/360) [`0f2fec6`](https://github.com/IntraverseGame/se-client-kit/commit/0f2fec6d72a1edb45aa95bf983b6f168201a861b) Thanks [@prhdm](https://github.com/prhdm)! - The verify page in the release artifact has its designed look: a header and a
  footer, a verdict card, a summary with a fingerprint of the round id, and the
  checks as rows that open to show what was compared (a failing or unverified
  check starts open, and print shows every one). What a check did not check, read, or
  establish is shown even while its row is closed. It is light by default and dark on a
  screen that asks for it, and always light on paper. It uses installed fonts and
  text glyphs only, and keeps its policy and subresource integrity. The checks
  and the verdicts are unchanged.

- [#359](https://github.com/IntraverseGame/se-client-kit/pull/359) [`c141bc7`](https://github.com/IntraverseGame/se-client-kit/commit/c141bc7d699444797de861bd3863c23ef219e1bd) Thanks [@prhdm](https://github.com/prhdm)! - The wallet's consent flow has its designed look ([#256](https://github.com/IntraverseGame/se-client-kit/issues/256)). The signing page has a
  header naming it as a SuperEngine page, a spinner or glyph for each state,
  wallet rows that mark the picked wallet, and a short fade between states. The
  consent dialog is restyled with a short arrival, "Not now" now comes before
  "Open the signing window", and the menu's wallet entry is restyled. Under
  reduced motion only the busy spinners turn. No protocol, state, or notice
  changes.
- Updated dependencies [[`a4e9769`](https://github.com/IntraverseGame/se-client-kit/commit/a4e9769c288cd841140e8d9de90d53c7a47e7fe3), [`3e2863f`](https://github.com/IntraverseGame/se-client-kit/commit/3e2863f36891e80c7104921051ac3627115d519a), [`6057952`](https://github.com/IntraverseGame/se-client-kit/commit/6057952ee6c2770492ae7f8e8789a12eadfc7ee7)]:
  - @intraverse/se-client-shell@0.2.0

## 0.1.2

### Patch Changes

- [#367](https://github.com/IntraverseGame/se-client-kit/pull/367) [`02f5591`](https://github.com/IntraverseGame/se-client-kit/commit/02f55915a0dc448e699efa38ee348ea9c3a82bc1) Thanks [@mimshins](https://github.com/mimshins)! - The first published release. 0.1.1 was never published: the release stopped
  before npm, on the release dry run of the bump merge (no pending changeset) and
  on a workflow test that still forbade passing secrets to the production checks.
- Updated dependencies [[`02f5591`](https://github.com/IntraverseGame/se-client-kit/commit/02f55915a0dc448e699efa38ee348ea9c3a82bc1)]:
  - @intraverse/se-client-shell@0.1.2

## 0.1.1

### Patch Changes

- [#365](https://github.com/IntraverseGame/se-client-kit/pull/365) [`f4ef2f7`](https://github.com/IntraverseGame/se-client-kit/commit/f4ef2f7b75b0621fa10d70c1407040d9e3fbbbd2) Thanks [@mimshins](https://github.com/mimshins)! - The first published release. 0.1.0 was never published: the release stopped
  before npm because its production checks could not read their settings.
- Updated dependencies [[`f4ef2f7`](https://github.com/IntraverseGame/se-client-kit/commit/f4ef2f7b75b0621fa10d70c1407040d9e3fbbbd2)]:
  - @intraverse/se-client-shell@0.1.1

## 0.1.0

### Minor Changes

- [#164](https://github.com/IntraverseGame/se-client-kit/pull/164) [`4d5031a`](https://github.com/IntraverseGame/se-client-kit/commit/4d5031ad817cb372c4548d9a198a95c04ad45b3b) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Frame a game at the path of its page on its origin, so several games can share
  one origin. `redeemLaunchCode` returns the redeem answer's optional `gamePath`
  when it has one, and throws a `ProtocolError` for one that breaks the Play API
  document's rule (1 to 255 characters, starting and ending with `/`, segments of
  unreserved characters, never `.` or `..`). A `PlaySession`'s accepted
  `mountGame` result adds `gamePath` (`/` when the answer has none), and the
  Wrapper frames `gameOrigin` + `gamePath` with its `parentOrigin`. Origin checks
  are unchanged: messages are still matched by the game origin only.

- [#363](https://github.com/IntraverseGame/se-client-kit/pull/363) [`8a3d2a3`](https://github.com/IntraverseGame/se-client-kit/commit/8a3d2a3f9cc892cd0f03645609eb3620f50e6843) Thanks [@mimshins](https://github.com/mimshins)! - Remove the `block` start path and every chain read. The shell no longer starts
  a round under `se.snapshot/1`, signs `CreateRoundAuth` checks, signs a required
  cancel, signs a book round's `block` start, resends a lost start, or reads a
  chain: `validateChainConfig`, `RpcTransport`, the tip check
  and the delegation check are replaced by `validateSessionConfig`. The
  environment configuration refuses `rpcEndpoints`, `entropyChainKind`,
  `entropyChainId`, `minRpcQuorum`, `tipLagMargin`, and `refuseOldRuleStarts`. The
  verify page checks an old round from the block value stored with it, says it did
  not check that value against the chain, and links to a public explorer. The
  vendored `entropy/v1/solana` vector sets are retired from `contracts` (ADR-015,
  decision 6); the Snapshot vectors of old rounds stay.
  
  The shell no longer signs or re-issues a cancel, and `RoundActions` loses
  `resend` (a lost move or cash-out is sent again once, by a read of the round).
  A book Snapshot answering a config round's move is now reported as a changed
  session, as it is for a start. The refusal line of a `SIGNED_START_FAILED`
  alert is replaced by the engine's last start problem in the round's details.
  
  `play-client` drops `submitStart` (`POST /play/v1/rounds:submitStart`) and
  `SubmitStartRequest`: the Play API document no longer has the operation. A
  player-seeded round's start goes through `submitPlayerStart`.

- [#109](https://github.com/IntraverseGame/se-client-kit/pull/109) [`5ee010a`](https://github.com/IntraverseGame/se-client-kit/commit/5ee010a3b7345bdbc5aa1e4b015f95c7de4ba8ac) Thanks [@mimshins](https://github.com/mimshins)! - When the page becomes visible again at `idle` or on a round's
  result, the Wrapper reads the Snapshot once (after a 1 s debounce), so a deposit
  made in another tab shows before the next start. It is not a poll: one read per
  return, none in a state that polls or shows a problem, and a failed read shows
  nothing. A Snapshot whose `version` is not higher than the shown one is still
  ignored (W-29).

- [#161](https://github.com/IntraverseGame/se-client-kit/pull/161) [`75a5e3d`](https://github.com/IntraverseGame/se-client-kit/commit/75a5e3d4a1601b363de505f0c227415869bfd33f) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper plays a book round ([#146](https://github.com/IntraverseGame/se-client-kit/issues/146), W-54 to W-56): `idle`, `starting`
  ("preparing the round", polled), and `won` or `lost` with the result, the
  payout as the Snapshot's `formatted` (on `lost` only when `payout.value` is
  above 0, and never computed from the draw's multiplier), the round id, the
  verify link, and the next bet. Beside the bet selector it shows the mode's
  "Return to player: <p>%" from `config.rtp.decimal` by string operations only,
  and nothing when `rtp` is absent. The game frame is shown as on any round
  (W-57), inert: the game plays the draw back with no input beside the result,
  and stays in place through the next round's start (W-55). A changed round
  covers the frame, and a result whose `playback` copy failed closed covers it
  with "The game can't show this round." until a Snapshot whose copy succeeds. A
  changed round that is over shows its result with "This round failed
  verification." beside it, and the result heading takes focus when a poll brings
  the result of the book round the player just started. A changed session (W-53)
  shows "this round failed verification" with the detail "The game changed during
  this session. Reload to continue.", final until a reload, with the lobby control
  only (W-49f).

- [#48](https://github.com/IntraverseGame/se-client-kit/pull/48) [`f7661b4`](https://github.com/IntraverseGame/se-client-kit/commit/f7661b49856cb8b6822cf95fea6d2e7930fe66e4) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper boots from its environment configuration document and renders from
  validated Snapshots. At boot it reads the document (no credentials, no cache),
  validates it against the Wrapper's schema with the shell's session rules, and
  refuses to start on an invalid one: an unknown field, or a malformed URL or
  origin list. It renders all seven statuses, the typed errors,
  and the degraded states; polls while `starting` or `resolving` with backoff and
  a "taking longer" notice; shows the connection-problem state without losing
  the round; and keeps the round id, a copy control, and the verify link after a
  round ends until the player starts another. Status changes go to a polite live
  region and errors to `role="alert"`; a poll moves focus only in W-46's named
  cases. The release build adds Subresource Integrity to the page's script and
  stylesheet, a `<meta>` Content Security Policy, a `headers.json` with the
  recommended headers, and an `integrity-manifest.json` of every file, then reads
  the written output back and fails unless it holds only regular files (no
  symbolic link), exactly the manifest's files with their hashes, and only allowed
  types: scripts and stylesheets a page loads with integrity, the manifest and
  headers JSON, and `index.html` and `verify/index.html` as the only HTML (there
  is no public directory, and a dynamic `import()` chunk, another HTML spelling,
  or an SVG is refused).

- [#217](https://github.com/IntraverseGame/se-client-kit/pull/217) [`aa5da64`](https://github.com/IntraverseGame/se-client-kit/commit/aa5da647de96b140f58808a53be2d5cb2a7e50b9) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The control bar, version 2 (RFC-005, decided 2026-11-30): one dark line of
  2.75rem controls, the menu (the lobby and the deposit, and this session's time
  and rounds, no amount), the balance, a bet stepper over the same options the
  chips offered (a `spinbutton` whose value is the option's index; plus and MAX
  stop at the highest affordable option), the status slot with a fairness chip
  that says what the browser checked ("How it's checked", "Checking", "Checked
  before play", "Checked (dev)", "Not verified", or "Recorded" on a book round;
  never "Verified"), and one start control of one width, with a state edge along
  the bar's top. Space starts a round while the focus is on the bar itself. The
  light theme is gone.
  
  On a wide screen the bar floats over the stage: a game that declares the
  `inset` capability gets the whole stage and the band the bar covers; any other
  game keeps its frame above a neutral apron. The bar docks under the stage on a
  narrower screen or when less than the stage's minimum of the game would show.
  For operators: the lobby and the deposit moved into the bar's menu (the lobby
  stays visible when the session ended), and `resize` now depends on the game's
  capability, so it may change once after the game's `hello`.
  
  The environment configuration gains the optional `autoplay` field
  (`{ counts, minIntervalMs }`): with it, book rounds offer autoplay, which the
  shell runs and stops; a malformed field refuses the document
  (`invalid-autoplay`). Without it there is no autoplay.

- [#321](https://github.com/IntraverseGame/se-client-kit/pull/321) [`410d0be`](https://github.com/IntraverseGame/se-client-kit/commit/410d0bee7eaa92d450dc7bd37353b4a721fa4f3d) Thanks [@mimshins](https://github.com/mimshins)! - The environment configuration document has a new optional field,
  `drawRegistryDomain`: the draw registry's EIP-712 domain (`chainId`,
  `verifyingContract`) under which a book round's signed start will be checked and
  signed (RFC-008, W-75). It follows `registryDomain`'s rule: a chain id from 1 to
  2^53 - 1 and a non-zero contract address; a malformed one makes the Wrapper and
  the verify page refuse the document. A document without it stays valid, and
  nothing uses the field yet. The Pages configuration tool takes it in
  `PAGES_CHAIN_PINS` and writes it into both sites' documents right after
  `registryDomain`, and an `earlierPins` entry may carry one; an entry that equals
  the current pair, its draw domain included, is still refused.

- [#319](https://github.com/IntraverseGame/se-client-kit/pull/319) [`c1c3f1d`](https://github.com/IntraverseGame/se-client-kit/commit/c1c3f1d8e0710c97f6d94f37418d096bc85c250d) Thanks [@prhdm](https://github.com/prhdm)! - The Wrapper shows the player's earlier round after a relaunch. `play-client`'s
  `redeemLaunchCode` returns the redeem answer's optional `previousRound` (a round
  id, a status, and `closeReason` and `payout` when present) when it meets the Play
  API's design, and drops one that does not without failing the redeem; its answer
  type is `RedeemedSession`. The shell's session gives it as `previousRound()`,
  fixed at the open. At `idle` the Wrapper words it by its status as of the launch,
  led by "As of launch", with the round's id, a copy control, and the verify page's
  link, until a round of the page shows; nothing is stored.

- [#92](https://github.com/IntraverseGame/se-client-kit/pull/92) [`51e45af`](https://github.com/IntraverseGame/se-client-kit/commit/51e45afb1ae429dfda07d161b9cb76ad7f5003a4) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper runs the operator launch contract (`se.operator/1`). A framed
  Wrapper opens no session, redeems nothing, signs nothing, mounts no game, and
  offers no control until the operator page's `hello` is accepted; with no valid
  `hello` within 10 s of the configuration's validation it shows the
  configuration-error state, finally. Only direct embedding is supported: a page
  framed through another page is refused, and where `location.ancestorOrigins`
  exists it must hold exactly one origin on `operatorOrigins`. Each refusal logs
  `embedding.refused` with its reason only (`nested`, `operator-not-allowed`, and
  `handshake-timeout` are new). Once accepted, the Wrapper tells the operator page
  its content's height (`resize`).
  
  The lobby and deposit are the player's own links to the Snapshot's
  `context.links`, offered only in the states that allow them: the lobby (on an
  `operatorOrigins` origin) navigates the operator's page, and the deposit opens a
  new page with no opener and no referrer. Neither is offered while a round is in
  play or while a start or cash-out call is in flight. A configuration whose
  `operatorOrigins` holds a game origin or the Wrapper's own origin, or whose
  `gameOrigins` holds the Wrapper's own origin, is refused.

- [#207](https://github.com/IntraverseGame/se-client-kit/pull/207) [`a66cde6`](https://github.com/IntraverseGame/se-client-kit/commit/a66cde699e684a89ac43ec01d6214e2c48b3306d) Thanks [@amirosein-union](https://github.com/amirosein-union)! - A framed Wrapper no longer needs the operator page's `se.operator/1` `hello`
  where the browser proves who embeds it: when the page is not nested and
  `location.ancestorOrigins` holds exactly one origin on `operatorOrigins`, the
  session opens without waiting, the Wrapper posts `welcome` once to that origin,
  then `resize` (ADR-011). Where `location.ancestorOrigins` is missing, `hello` is
  still required within 10 s (`handshake-timeout`). A masked or empty list, more
  than one entry, an unlisted entry, and nesting are refused as before, and a
  `hello` that arrives is still checked and answered. Operator pages that already
  send `hello` need no change.

- [#362](https://github.com/IntraverseGame/se-client-kit/pull/362) [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb) Thanks [@mimshins](https://github.com/mimshins)! - Play a round under the player's seed: the optional seed before the bet, the
  round shown only after the engine's commitment checks, the failed-round and
  session-ended states, the resend on a new launch, and the verify link carrying
  the player's evidence in its fragment. The evidence is kept in the tab's
  `sessionStorage` under `se.evidence.v1.*` and `se.evidence.index.v1` only. The
  configuration gains the optional `refuseOldRuleStarts` (W-97), off unless a
  build sets it from `PAGES_REFUSE_OLD_RULE_STARTS`, and the verifier's document
  the optional `recordEndpoint`; both leave an existing secret valid.

- [#58](https://github.com/IntraverseGame/se-client-kit/pull/58) [`a6a8ff6`](https://github.com/IntraverseGame/se-client-kit/commit/a6a8ff656d7a6b1fce56dc493479cbc3cbdab1fc) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper opens a session. Its entry takes the launch code out of the URL
  fragment before any request (the configuration document included), and once
  the configuration is accepted it opens the session through the shell: no code
  or a refused or lost redeem shows the session-ended state, another tab holding
  the session and a browser without Web Locks each show their own state, and none
  of them sends anything more. The bet selector starts a round with the Snapshot's
  own `Amount` fields; an `active` round is shown as being checked until the
  shell's checks pass, and as "this round failed verification" or out of sync
  when they do not; the cash-out control is
  offered only when the shell offers it, and a second start or cash-out click
  while one is in flight does nothing (the shell refuses it too). Polling follows
  the shell's `isRoundOver`. The game iframe is mounted, sandboxed and titled, on
  the session's game origin D (the redeem answer's `gameOrigin`) with
  `?parentOrigin=<the Wrapper's origin>` only once the shell's bridge accepted D.
  Operator embedding (W-49a, W-49c):
  a framed Wrapper opens no session unless it is framed directly, any
  `location.ancestorOrigins` holds exactly one origin, on `operatorOrigins` (a
  masked entry or an empty list refuses), and the operator handshake completes. A
  refusal shows the configuration-error state and logs `embedding.refused` with
  its reason code; the launch code is then discarded, as it is when the
  configuration is refused. The reduced-motion rule also stops the progress icon's
  animation.

- [#257](https://github.com/IntraverseGame/se-client-kit/pull/257) [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583) Thanks [@mimshins](https://github.com/mimshins)! - The wallet signing page ships inside the Wrapper's release, under `signer/`,
  for the wallet delegation (RFC-006, ADR-012). It is the only page of the kit
  that talks to a wallet, and each environment serves it on its own origin, on
  another registrable domain than the Wrapper's; the Wrapper's own site never
  serves it. Opened by the Wrapper as a popup, it answers only its opener, reads
  its own configuration document (`environment`, `wrapperOrigins`, and the
  optional `acceptPendingNotices`, refused in production), takes one request,
  and signs only a notice its own copy of the `key-delegation/v1` notices holds.
  It finds wallets through EIP-6963 only, lists them by name, and asks the one
  the player picks for `eth_requestAccounts` and `eth_signTypedData_v4` over
  the `KeyDelegation` typed data, then asks it to forget the connection, and
  posts the signature (or the reason there is none) to the Wrapper. A wallet
  port allows those calls and `wallet_revokePermissions` with exactly their
  expected parameters, and nothing else. The page keeps and logs nothing, its
  policy has no image source and no frame ancestor, and the release build
  refuses a `Cross-Origin-Opener-Policy` header in any rule of `headers.json`,
  which would cut the signing window's opener. The release adds the page's files
  to its integrity manifest, puts SRI on its script and stylesheet, allows
  `signer/index.html` as a third HTML file, and holds the page to a size budget
  of its own.

- [#184](https://github.com/IntraverseGame/se-client-kit/pull/184) [`d09f163`](https://github.com/IntraverseGame/se-client-kit/commit/d09f163c7c393f8adb081d9a508379908a6d362e) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The Wrapper is one screen (W-57, W-58, RFC-004). The game frame shows from its
  mount, in one place at one size for the whole session, over one control bar
  that changes in place, two rows high from 52rem: the status line (an error
  shows after its heading, as one line, in the place of its detail), the primary controls,
  and the lobby and deposit on the first row, the round line on the second. The
  round line shows the round id shortened to "…" and its last eight characters; its
  title and its text for screen readers are the full id, and "Copy round ID"
  copies the full id. The frame takes input only in a
  playable round (`active`, held by the shell, verdict `ready`); in every other
  state it is `inert`, under a translucent scrim while the round is checked, or
  an opaque cover in a state that stops the round. The final states (the
  session ended, another tab, a changed session) hide it behind the cover. The
  start control reads "Place bet" at `idle` and "Play again" beside a result;
  "Cash out" shows the multiplier beside it, or the amount the Snapshot carries
  when it has one, never an amount the Wrapper computes. "Waiting for
  your move to be confirmed." shows while a move or cash-out is pending and an error
  shows. The focus follows W-46's single-screen rules: it moves into the game
  once when the round the player started is ready, never stays on an inert
  frame, and stays in the frame when an error answers a pick.
  
  The game is sent an `active` Snapshot only once its round is ready (W-38's
  hold, in the shell): a game now sees a round go from `starting` to `active`
  later than before, and a `ROUND_ACTIVE` resume or a round an earlier page left
  open is no longer sent as `active`. A game must render an `idle` state, since
  it now shows at `idle`.
  
  For operators: `resize` now reports the least height the Wrapper needs at its
  width and text size (`H_min`, ADR-010), not its content's box, and does not
  change with the round's state. Use it as the iframe's `min-height`, never as
  its height: a page that set the iframe's height from `resize` would shrink it
  to the minimum. The Wrapper fills the box it is given.

- [#94](https://github.com/IntraverseGame/se-client-kit/pull/94) [`151f845`](https://github.com/IntraverseGame/se-client-kit/commit/151f845f741aefa43a25a4f4d82920deef5478d3) Thanks [@mimshins](https://github.com/mimshins)! - The environment configuration document has a new required field,
  `verifyApiBaseUrl`: the verify API base, an absolute URL (`https:`, or `http:`
  on a loopback host, with no credentials, query, or fragment) whose path ends
  with `/verify/v1`, with no trailing slash. The Wrapper validates it and does
  not use it; the verify page reads the same document. It is never derived or
  defaulted: a document without it, or with another form, is refused with the
  configuration-error state. Update every environment's configuration document
  in the same release as this one.

- [#157](https://github.com/IntraverseGame/se-client-kit/pull/157) [`ace4a16`](https://github.com/IntraverseGame/se-client-kit/commit/ace4a160b98c428515d9121cc40a57fdcd5d2e55) Thanks [@mimshins](https://github.com/mimshins)! - The environment configuration's `verifyApiBaseUrl` must now be on the page's
  own origin: the verify API sends no CORS headers, so it is read same-origin
  only. The Wrapper refuses a document whose `verifyApiBaseUrl` has another
  scheme, host, or port than the Wrapper's own origin, with the
  configuration-error state (`invalid-verify-api-base`), and the verify page
  applies the same rule against its own origin. Set the field to the page's own
  origin plus `/verify/v1` in every environment's document before taking this
  release.

- [#297](https://github.com/IntraverseGame/se-client-kit/pull/297) [`c4c99d9`](https://github.com/IntraverseGame/se-client-kit/commit/c4c99d964d3e8411c241d737767ab0c23291e992) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact recomputes a book round's draw (check
  8, [#156](https://github.com/IntraverseGame/se-client-kit/issues/156)). When the verify API's answer lists the mode's table (`book.table`, at
  most 250,000 rows, each row's position being its index), the page recomputes
  the table's Merkle root, entry count, and total weight from the rows, redraws
  the row from the revealed seed with the fairness kernel's weighted draw, and
  compares both with the answer; a difference is a mismatch, and so is a
  multiplier that is not a whole number of hundredths of the bet. A table over
  250,000 rows leaves check 8 not checked. The page does not recompute a book
  round's payout or its won or lost label ([#291](https://github.com/IntraverseGame/se-client-kit/issues/291)), so an ended book round still
  does not read "matches": its not-recomputable reason is now "This round's payout
  and result were not recomputed", with the result and the payout labelled as the
  verify API reports them.

- [#179](https://github.com/IntraverseGame/se-client-kit/pull/179) [`9ab566f`](https://github.com/IntraverseGame/se-client-kit/commit/9ab566fc5fd6957eb9ebb7e470840ba076379556) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact reads book rounds ([#156](https://github.com/IntraverseGame/se-client-kit/issues/156), V-18 to
  V-21). A verify API body with `book` is a book round, and one with `book` and a
  signed creation authorization, ready evidence, or signed actions is refused as
  an API error. For a book round the page recomputes the round secret's
  commitment (check 5, replayed against the kernel's `round-secret-hash`
  vectors), the block value stored with the round, said not to be checked
  against the chain (check 6), and the seed (check 7); checks 2 to 4 do not apply; the
  payout is shown as not checked. An ended `won` or `lost` book round reaches a new
  not-recomputable reason, with its result and payout labelled as the verify API
  reports them; a `canceled` one is read under the `canceled` rules. Check 8 (the
  draw) now recomputes the row and the table's commitment, and the reason reads
  "This round's payout and result were not recomputed"; see
  wrapper-verify-book-draw.

- [#180](https://github.com/IntraverseGame/se-client-kit/pull/180) [`0d964fa`](https://github.com/IntraverseGame/se-client-kit/commit/0d964fad42c890611989e759f8ecff20bc9fcc42) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact recomputes a Coin Flip round's payout
  (check 7). For a `won` or `lost` round, the payout follows from the recomputed
  outcome: 0 for a loss, and for a win Coin Flip's payout from the round's
  `game.terms` (house edge and multiplier cap) and its bet, in whole base units,
  as the SuperEngine fairness kernel's `coin-flip-payout` vectors pin it. A
  payout that differs from the round's fails check 7, and terms or a bet the
  kernel refuses make check 7 a mismatch naming the field. The summary of a
  matching `won` or `lost` round no longer labels its payout "not checked". The
  signed `payoutTermsHash` is still taken as signed and not tied to `game.terms`.

- [#194](https://github.com/IntraverseGame/se-client-kit/pull/194) [`2938af4`](https://github.com/IntraverseGame/se-client-kit/commit/2938af4e0bd4da45b8f988ae0bc43f8ae80321a2) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact accepts a round signed under an earlier
  registry domain and signer (V-3b), when its site's configuration lists that pair
  in the new optional `earlierPins`. A round's domain and signer must together
  equal the current pair or exactly one listed pair; a mix of two pairs fails check
  3, and a pair not listed fails it as before. A round under an earlier pair gets
  the same verdict, and check 3 says so and names the pair. The list comes only
  from the configuration, never from the round's answer. The Pages configuration
  tool writes it to the verifier's document only. The Wrapper's own behavior does
  not change: it binds and checks only under the current pins, and refuses a
  document with the field as an unknown field.

- [#100](https://github.com/IntraverseGame/se-client-kit/pull/100) [`bcbf5df`](https://github.com/IntraverseGame/se-client-kit/commit/bcbf5dfa1d7c6c545b1423ff9dea4e85ab83aa72) Thanks [@mimshins](https://github.com/mimshins)! - The release artifact now carries the verify page under `verify/`, with its own
  `<meta>` policy, SRI on its scripts and stylesheets, and its files in
  `integrity-manifest.json`; `verify/index.html` is the second allowed HTML file.
  `headers.json` now holds the headers by path pattern: `/*` for the Wrapper's
  (as before) and `/verify/*` for the verify page's, whose policy has one
  placeholder, `{{verifyConnectOrigins}}` (the origin of `verifyApiBaseUrl`). The deploy side reads the Wrapper's headers from `/*`
  and applies the `/verify/*` entry to that path. The size budget measures the
  verify page apart from the Wrapper's.

- [#327](https://github.com/IntraverseGame/se-client-kit/pull/327) [`ce21e62`](https://github.com/IntraverseGame/se-client-kit/commit/ce21e62f8b508993fe5aa03081bd8082a17d7d3e) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now checks a signed-start book round:
  checks 5 to 7 read its signed start (the signed `secretHash` against the
  round's commitment, the signed slot's stored `blockhash`, said not to be
  checked against the chain, and the seed recomputed from the
  client seed), and a new check 11, "Signed start", compares the signed round,
  currency, and stake with the round and its signature with the round's action
  key under the configured draw registry domain. The labels are
  provisional; the on-chain draw record is still pending, and the session is
  not verified.

- [#294](https://github.com/IntraverseGame/se-client-kit/pull/294) [`d189924`](https://github.com/IntraverseGame/se-client-kit/commit/d1899244b007eaf1315c163f3c068412ce838860) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now recomputes check 5 (commitment and
  reveal) and check 7's seed and each played step's losing options for a config
  round of any shape, such as Cash or Crash, not only one step of two options.
  The losers come from StepsDerive over the game's terms and the path the round
  played, and are compared with the verify API's replay. The payout and the won,
  lost, or cashed-out status of such a round are not recomputed by this change
  ([#290](https://github.com/IntraverseGame/se-client-kit/issues/290); the steps payout entry of the same release builds it), so on its own
  the page would not say such a round "matches": it shows "This round's payout and
  status were not recomputed" with the result and the payout labelled as the
  verify API's. This replaces the page's earlier "cannot be recomputed" state for
  another shape. A one-step, two-option round is checked and shown as before.

- [#257](https://github.com/IntraverseGame/se-client-kit/pull/257) [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583) Thanks [@mimshins](https://github.com/mimshins)! - The opt-in wallet delegation (RFC-006). The environment configuration gains
  two optional fields: `signingPageOrigin`, the signing page's origin (refused
  with `invalid-signing-page-origin` when it is not one serialized `https:`
  origin, `http:` on a loopback host in `local` only; `signing-page-same-site`
  on the Wrapper's registrable domain; `overlapping-origins` when it is the
  verify page's origin, an operator's, or a game's), and `acceptPendingNotices`
  (refused with `invalid-accept-pending-notices` when not a boolean, and
  `pending-notices-in-production` when `true` in production); the verify page
  judges them by the same rules and does not use them. Without a signing
  page nothing is offered, so production, whose only notice is still pending,
  plays as before. With one, the bar's menu offers "Link a wallet" on a desktop
  browser when no round is open and the game is not a book game; it opens a
  consent dialog (a modal dialog, staging texts) that shows the exact English
  notice the wallet signs, and its confirm opens the signing window under the
  player's click. The menu then reads "Signing window open", and "Wallet linked
  for this session" with the wallet shortened once the link is registered
  ("Wallet linked." is announced). A failed attempt is told in the alert line,
  and play goes on without a wallet. A start refused with
  `KEY_DELEGATION_INVALID`, `KEY_DELEGATION_EXPIRED`, or
  `KEY_DELEGATION_NOTICE_UNKNOWN` shows "Your wallet link was refused, and the
  round did not start." with the code's own label, "Sign again", and "Continue
  without", and the start control stays disabled until the player chooses; any
  other refusal of a delegated start offers "Continue without a wallet". A round
  whose evidence does not carry the wallet link the start sent fails
  verification with the label "The wallet link in this round's evidence does not
  match."; the action key is drawn when the session opens rather than at the
  first start, and a key that cannot be drawn shows the session-ended state; and
  the page's one `message` listener routes the signing window's messages to the
  shell only. Nothing about the delegation is stored or logged.

### Patch Changes

- [#307](https://github.com/IntraverseGame/se-client-kit/pull/307) [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact checks a Coin Flip round's payout
  against the bet the backend signed in `newRound` (its amount and currency), not
  the bet the verify API reports: a body whose bet differs, or a round with no
  signed authorization, now fails check 7 and reads as a mismatch. A round that
  matches now says in its heading when the player's pick (a won or lost round) or
  cancellation (a canceled round with no signed cancel the round's key made) is
  not authenticated by a signed action, since the page does not yet derive the
  path from the signed actions. Check 6 sends each EVM call as the Solana read
  does (no redirect, no referrer, only HTTP 200) and reads at most 1 MiB of an
  answer. The configuration refuses two endpoints of one source on the same
  origin. Text from the verify API (a notice, a signed action's text, a mode, a
  check's detail) is shown with control and bidirectional characters written as
  `[U+XXXX]`.
  
  `play-client` reads the Play API base and each request path as the URL parser
  writes them: the transport refuses a base with a backslash, a dot segment
  (encoded or not), an encoded host, or an encoded `/` or `\`, and a path with a
  backslash, an encoded dot segment, or an encoded `/` or `\`, instead of passing
  it to `fetch`.

- [#295](https://github.com/IntraverseGame/se-client-kit/pull/295) [`c02d375`](https://github.com/IntraverseGame/se-client-kit/commit/c02d375b33658021620bb0f0fc13d86f71f7c9d4) Thanks [@mimshins](https://github.com/mimshins)! - The shell starts a free bet: `start(bet, grantId?)` sends the grant's id as the
  start's `grantId` (the bet is then the grant's stake), and the one resend
  repeats it. `RoundState` adds `grantId`, beside `bet`, for a round whose start
  carried one, for a config and a book round alike; it is absent on a round paid
  from the balance.
  
  The Wrapper words a free-bet round's result from its credit alone, as the
  Snapshot's `payout` is the winnings only there: "You won" above 0 (never "Bet
  returned" or "Part of your bet returned", whatever the stake) and "You lost" at
  0, with the same icons and the state edge's flash on a win only. A round the
  shell does not hold is worded from its status, as before.

- [#314](https://github.com/IntraverseGame/se-client-kit/pull/314) [`6d76dd2`](https://github.com/IntraverseGame/se-client-kit/commit/6d76dd21e07a307940110ee443d545a69ad9c802) Thanks [@mimshins](https://github.com/mimshins)! - `PlaySession.grants()` reads every page of the player's usable free-bet grants,
  not the first only: it asks for 100 grants a page and follows `nextPageToken`,
  up to 10 pages (1000 grants, the soonest to expire first), so a player with more
  than a page of grants is offered all of them in the Wrapper's picker. A grant id
  seen on two pages is kept once. A first page that fails (no response, a Play API
  problem, a body that is not a valid grant list) still gives `[]`; a later page
  that fails the same way ends the read and keeps the pages already read. A
  session that ends or changes during the read gives `[]` from
  `PlaySession.grants()` and sends no further page (`createSnapshotReader` takes
  an optional `stop` predicate for it). The
  page token is opaque, passed on as the server gave it, and never logged.

- [#299](https://github.com/IntraverseGame/se-client-kit/pull/299) [`b5e8e41`](https://github.com/IntraverseGame/se-client-kit/commit/b5e8e412f56d094222085c26a1142290e99f755d) Thanks [@mimshins](https://github.com/mimshins)! - The shell gives `PlaySession.grants()`: the player's usable free-bet grants, the
  Play API's `listGrants` (every page, see the paging entry of the same release),
  validated strictly (the document's
  fields exactly; a grant that is not valid refuses the whole list) and returned
  as `FreeBetGrant[]` in the server's order, with the stake as strings (its
  display-only `normalized` is dropped). A read that fails, an invalid answer, and
  a session that ended or changed give `[]`; anything else rejects, and the
  Wrapper treats a rejection as no grants.
  
  The Wrapper offers a free bet: a "Free bet" switch in the control bar, beside
  the bet, appears only while the player has a usable grant. On, the bet is fixed
  to the grant's stake and the bar reads "Free bet · n left"; the start carries
  the grant's id. With two or more grants the first listed is chosen and a small
  select follows the switch. The grants are read when the session is wired, once
  after each round ends, and after a refused free-bet start (never polled), which
  shows "This free bet can no longer be used." Turning the switch on disables the
  autoplay segment: autoplay stays paid from the balance. A failed read shows
  nothing.

- [#87](https://github.com/IntraverseGame/se-client-kit/pull/87) [`24c1702`](https://github.com/IntraverseGame/se-client-kit/commit/24c170216ffaee26607bba99f75f6feaabfb5d2d) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper's build is now only ever one production build. It refuses any mode
  but `production` (Vite's build default; `--mode test` was already refused), a
  `NODE_ENV` other than unset or `production` (an empty value counts as unset),
  and a `VITE_USER_NODE_ENV` set to any non-empty value, beside its refusal of
  `VITEST`. It also reads no env files, so a `NODE_ENV=development` in an `.env`
  file cannot make a development build.

- [#185](https://github.com/IntraverseGame/se-client-kit/pull/185) [`1744d94`](https://github.com/IntraverseGame/se-client-kit/commit/1744d946b040f43949812f2f945772768449c09b) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The Wrapper's "Cash out" control shows what cashing out now credits: when an
  `active` round's Snapshot carries `cashOutValue`, the control reads "Cash out"
  followed by its `formatted` in place of the multiplier. Without the field the
  control reads "Cash out" with the multiplier as a display value, as before. The
  round line's multiplier is the same with or without the field, and no amount is
  ever computed from `currentMultiplier` or anything else.

- [#307](https://github.com/IntraverseGame/se-client-kit/pull/307) [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55) Thanks [@mimshins](https://github.com/mimshins)! - The environment configuration document refuses a URL with a lone trailing `?` or
  `#` in `playApiBaseUrl`, `verifyBaseUrl`, `verifyApiBaseUrl`, and the origins,.

- [#267](https://github.com/IntraverseGame/se-client-kit/pull/267) [`c01f7f2`](https://github.com/IntraverseGame/se-client-kit/commit/c01f7f2bcc91193a894d22c45b21d2faa7fbed9f) Thanks [@mimshins](https://github.com/mimshins)! - The release's `headers.json` now recommends `Cross-Origin-Opener-Policy` for the
  Wrapper (`/*`: `same-origin-allow-popups`, so a top-level Wrapper is isolated
  from other windows yet keeps the signing window it opens) and the verify page
  (`/verify/*`: `same-origin`), and the Pages deploy sends them. The signing page
  (`/signer/*`) still sends none, since its own would cut its opener. The build
  and the deploy refuse any other opener policy.

- [#218](https://github.com/IntraverseGame/se-client-kit/pull/218) [`0f890ae`](https://github.com/IntraverseGame/se-client-kit/commit/0f890ae1ff7285b5e9a28ec573b84cb8566f221a) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The control bar floats on glass from 40rem over a game that draws under it
  (`inset`), not only from 66rem: a frame narrower than 1056 CSS pixels, common
  at a 125 % display scale, kept a docked, solid bar. Over any other game the bar
  still docks under 66rem, since its apron is sized for the one-line bar.

- [#74](https://github.com/IntraverseGame/se-client-kit/pull/74) [`1d9db05`](https://github.com/IntraverseGame/se-client-kit/commit/1d9db056553a8e0272de6dbf1bb0cf11d8989163) Thanks [@mimshins](https://github.com/mimshins)! - After a move in the game, the Wrapper's result or error heading now takes the
  focus even in engines that do not move the focus out of a focused iframe on
  `focus()` alone (Firefox with its frames in the parent's process, as in
  Playwright's Firefox build): when the game's iframe element has the focus, the
  Wrapper blurs it before focusing the heading (W-46). Nothing else in the focus
  behaviour changes.

- [#266](https://github.com/IntraverseGame/se-client-kit/pull/266) [`0faee64`](https://github.com/IntraverseGame/se-client-kit/commit/0faee64b65d3110d5f90687c918569a2bdeb6526) Thanks [@mimshins](https://github.com/mimshins)! - The release's `headers.json` now recommends `Strict-Transport-Security:
  max-age=31536000` for the Wrapper (`/*`), the verify page (`/verify/*`), and the
  signing page (`/signer/*`), and the Pages deploy sends it, so a browser that has
  visited once never makes a plain-HTTP first hop to them again. There is no
  `includeSubDomains` and no preload: the zone is shared with the operator team,
  so each SuperEngine origin sends its own header.

- [#307](https://github.com/IntraverseGame/se-client-kit/pull/307) [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55) Thanks [@mimshins](https://github.com/mimshins)! - The environment configuration document accepts `http:` on a loopback host in
  `playApiBaseUrl`, `verifyBaseUrl`, `verifyApiBaseUrl`, `gameOrigins`, and
  `operatorOrigins` only when its `environment` is `local`, as `signingPageOrigin`
  already did; a `preview` or `production` document must
  use `https:` in each of them.

- [#79](https://github.com/IntraverseGame/se-client-kit/pull/79) [`0152c38`](https://github.com/IntraverseGame/se-client-kit/commit/0152c383d6255fd76b5952ff57c652d7e8c6bab9) Thanks [@mimshins](https://github.com/mimshins)! - A move or cash-out whose one resend was lost too is no longer shown as a plain
  round in play (W-16). While the round is still `active` with the action neither
  applied nor refused, the Wrapper shows "Your move hasn't been confirmed" (or
  "Your cash-out hasn't been confirmed"), "If it never arrives, the round ends by
  its time limit.", the round id, and "Check again", with the game still waiting.
  "Check again" reads the round once, and the Wrapper reads it once every 30 s in
  the background; neither sends or signs anything. A typed error stops the
  background read until the player tries again or checks again; "Check again",
  like "Try again", now first clears the typed error shown. Any read that settles
  the round replaces the state. The heading is announced politely and takes the
  focus only after the player's own action (W-46).

- [#81](https://github.com/IntraverseGame/se-client-kit/pull/81) [`5478f4c`](https://github.com/IntraverseGame/se-client-kit/commit/5478f4c6db5aca9ee8680454e6e591bbbba3c62a) Thanks [@mimshins](https://github.com/mimshins)! - A round that ended (`won`, `lost`, or `canceled`)
  now shows its result with the next bet beside it: the bet selector and the
  start button, drawn from that Snapshot's own `bet`. The separate "New round"
  control is gone. The Play API's Snapshot read keeps answering the ended round
  until the next start, so a second round in one session no longer waits for an
  `idle` read that never comes. The round id and the verify link stay until the
  round the player started from them is shown; a refused start keeps them.

- [#307](https://github.com/IntraverseGame/se-client-kit/pull/307) [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55) Thanks [@mimshins](https://github.com/mimshins)! - The release's `headers.json` now recommends `X-Content-Type-Options: nosniff`
  for the Wrapper (`/*`) and the verify page (`/verify/*`), as it already did for
  the signing page, and the Pages deploy sends it, so a browser never guesses the
  type of a script or stylesheet the host serves.

- [#85](https://github.com/IntraverseGame/se-client-kit/pull/85) [`5640638`](https://github.com/IntraverseGame/se-client-kit/commit/56406380eadf19b5067ec4889e6343010593a0ec) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper shows a finished round's payout: beside a `won` result, "Payout"
  with the Snapshot's `payout.formatted`, and beside a `lost` result only when
  `payout.value` is above 0 (compared as a `bigint`). An absent
  `payout` shows nothing, with no error, and no amount is ever computed from
  `currentMultiplier` or anything else.

- [#329](https://github.com/IntraverseGame/se-client-kit/pull/329) [`229fc4b`](https://github.com/IntraverseGame/se-client-kit/commit/229fc4b124500df6829d3d328d33e3883c06fe4a) Thanks [@mimshins](https://github.com/mimshins)! - The round's details show the engine's last problem answering a player-seeded
  start (W-81's rule): "The engine answered this start:" with its status and code
  as text in monospace, never as a claim about fairness.

- [#82](https://github.com/IntraverseGame/se-client-kit/pull/82) [`53b74ae`](https://github.com/IntraverseGame/se-client-kit/commit/53b74aeb3c0ff694e4cfb1ddbde7b3c21de437e2) Thanks [@mimshins](https://github.com/mimshins)! - A later read can carry a lower Snapshot `version` than the one shown, which the
  Wrapper drops (W-29). Where no poll would read the round again, such as a
  move's or cash-out's result, or the start's answer from an ended round, the
  Wrapper now reads the Snapshot again: up to four reads at the polling backoff
  (500 ms, 1 s, 2 s, 2 s), then one every 30 s, until a read is taken. The
  re-reads only read, show no notice, move no focus, and stop on a typed error, a
  blocking state, or the session's end; they leave the background reads of a move
  or cash-out not confirmed alone. A lower `version` is still never shown.

- [#277](https://github.com/IntraverseGame/se-client-kit/pull/277) [`e233373`](https://github.com/IntraverseGame/se-client-kit/commit/e233373127a39614aa847c547478e1376ff7a216) Thanks [@prhdm](https://github.com/prhdm)! - The Wrapper words a finished round's result from its net outcome: its payout
  against the bet the round staked, both compared as `bigint` base units. It reads
  "You lost" when the payout is 0, whatever the stake (a zero bet included);
  otherwise "You won" only when the payout is above the stake, "Bet returned" when
  it equals it, and "Part of your bet returned" when it is below it, each with its
  icon and text alternative; the state edge flashes on a win
  only. Before, a book round that paid ×0.5 on a €0.20 stake read "You won €0.10".
  When the stake is not known (a round the shell does not hold) or the Snapshot
  carries no payout, a `lost` round reads "You lost" and a `won` one "Round over",
  with the payout and no verdict, as a ×0.5 round cannot be told from a win.
  A zero payout shows no "Payout" row on a `won` Snapshot either, as it did not on
  a `lost` one, so "You lost" never carries "€0.00".
  
  `RoundState` adds `bet`: the bet the round's start sent (`value` in base units
  and `unit`), for a config and a book round alike.

- [#301](https://github.com/IntraverseGame/se-client-kit/pull/301) [`fb90dc8`](https://github.com/IntraverseGame/se-client-kit/commit/fb90dc85cdb0f1cc50e74b4cd255acf7ce26ad21) Thanks [@mimshins](https://github.com/mimshins)! - The session-ended screen of a session that was open now says that a round still in play ends by its rules
  and that its result reaches the player's balance. It names no round and shows
  no id or link; the Wrapper still keeps nothing across a reload.
  
  It does not cover a reload: a reload is a launch with no code and shows the
  relaunch line without it; the later view of the earlier session's round covers
  that.

- [#175](https://github.com/IntraverseGame/se-client-kit/pull/175) [`17908c2`](https://github.com/IntraverseGame/se-client-kit/commit/17908c2b9a29abd1a3433d1a92b5e12992af013b) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Restyle the Wrapper's own UI: dark and light palettes, monospace uppercase
  headings and controls, pill buttons and bet options, a status panel, and a game
  frame that fills the column (taller at phone width). No behavior, protocol, or
  DOM change; the accessibility rules (contrast, 44 px targets, visible focus,
  reduced motion, rem sizing) hold.

- [#187](https://github.com/IntraverseGame/se-client-kit/pull/187) [`794a3d3`](https://github.com/IntraverseGame/se-client-kit/commit/794a3d319f411c716a3e47cca0067830e7db995f) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact reads a book round without `game.terms`
  (V-18, V-21), as the verify API document now has it. A body with both `book` and
  `game.terms`, or with neither, is refused as an API error. A config round's
  `game.terms` keeps its bounds, `maxMultiplierMilli` of at least 1 included.

- [#308](https://github.com/IntraverseGame/se-client-kit/pull/308) [`78eed32`](https://github.com/IntraverseGame/se-client-kit/commit/78eed321cec8779f633659ecc788243d6c81aa17) Thanks [@mimshins](https://github.com/mimshins)! - The verify page recomputes a book round's payout and its won or lost label in
  check 8, from the row it redraws: the payout is the floor of the base bet (the
  bet over the mode's cost, a whole number) times the row's multiplier over 1000,
  and the round is won when that multiplier is above 0 and lost only at 0. A
  `won` or `lost` book round whose checks all match now reads "matches"; one whose
  body carries no table still reads "not recomputed". The payout is shown as the
  game's full payout, not the credit.

- [#226](https://github.com/IntraverseGame/se-client-kit/pull/226) [`41ff781`](https://github.com/IntraverseGame/se-client-kit/commit/41ff78104af0d1bd12e7a95f473d2f7da00e1cc1) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact reads the verify API's `book.table`
  (V-21): a list of at most 250,000 rows, each with `id`, `weight`, and
  `multiplierMilli` as base-10 strings of at most 78 digits. A malformed table, or
  a longer one, is refused as an API error; a well-formed one is accepted. Check
  8 now recomputes the draw and the table's commitment from it; see
  wrapper-verify-book-draw.

- [#313](https://github.com/IntraverseGame/se-client-kit/pull/313) [`d74f8b8`](https://github.com/IntraverseGame/se-client-kit/commit/d74f8b8c5dc1cc734376c8b5db28f16ef6db0db5) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now checks the engine's signed close
  statement of a config round (the verify API's `closeAuthorization`; item 10 of
  check 10, [#292](https://github.com/IntraverseGame/se-client-kit/issues/292)). The page recomputes its digest, recovers the signature to the
  pinned runtime signer under the registry pair the round's signature check
  selected, and compares the statement's last action with the last signed action
  it recomputed (32 zero bytes when the round ended with no action), its payout
  with the payout it recomputed, and its time-limit flag with the round's
  `closeReason`. When these match, the round reads "matches" and says that the
  engine's close statement names the last signed action, so no later action was
  dropped; the statement's result hash is shown as not checked, since the
  document does not say what it is computed from, and its expiry is never
  compared. A statement that does not fit, or that names an action the list does
  not hold, makes check 10 and the verdict a mismatch. A round with no close
  authorization (a canceled round, an older answer) is unchanged: the page still
  says it did not check that the list of signed actions is complete.

- [#305](https://github.com/IntraverseGame/se-client-kit/pull/305) [`5d7ab1c`](https://github.com/IntraverseGame/se-client-kit/commit/5d7ab1ca75f4f3c1ffa6e728759f02628d901162) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact reads the verify API's new optional
  fields: a round's `closeAuthorization` (validated and kept; check 10 checks it,
  see the close authorization entry of the same release), the fields of a
  signed-start book round, and the `received_starts` check name. A body that
  carries them is no longer refused as malformed.

- [#309](https://github.com/IntraverseGame/se-client-kit/pull/309) [`5eb08bf`](https://github.com/IntraverseGame/se-client-kit/commit/5eb08bfe853d2648819c307c27165e4919db8a49) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now checks the closing rules that the
  verify API document states, as item 8 of check 10 ([#292](https://github.com/IntraverseGame/se-client-kit/issues/292)): no signed action
  follows a losing pick, a last pick, or a cash-out, and a cancel is the only
  action of its round. Which pick lost is read from the losing options the page
  recomputed (check 7) over the signed path, so item 8 is "not checked" when the
  earlier items do not match or no losing options were derived; a violation makes
  check 10, and the round, a mismatch that names the action. Item 8 replaces the
  earlier line "this page does not check the closing rules yet". The page still
  says that it did not check that the list of signed actions is complete, or any
  other closing rule.
  A round of more than one step whose check 10 matches reads "not recomputable"
  for its payout and status until [#290](https://github.com/IntraverseGame/se-client-kit/issues/290), which the steps payout entry of the same
  release builds.

- [#304](https://github.com/IntraverseGame/se-client-kit/pull/304) [`4171aa7`](https://github.com/IntraverseGame/se-client-kit/commit/4171aa7be2ad57870f51fc13dc332bc0e2979e8d) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now authenticates a config round's
  signed actions (check 10, items 1 to 4; [#292](https://github.com/IntraverseGame/se-client-kit/issues/292)): the actions' order, their chain
  from the ready hash the page recomputes, each signature recovering to the
  round's action key under the registry the signature check selected, and
  `transcriptHash` equal to the last action's hash. It lists up to 100 actions and
  authenticates up to 1000. A failure of one of these makes the round a mismatch
  naming check 10.

- [#306](https://github.com/IntraverseGame/se-client-kit/pull/306) [`14570be`](https://github.com/IntraverseGame/se-client-kit/commit/14570befec96919d7a3b65444c2aeea777f00ea0) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now reads the signed actions of a config
  round for the path they play (check 10, items 5 to 7 and 9; [#292](https://github.com/IntraverseGame/se-client-kit/issues/292)), as well as
  authenticating them. Each action's text must be the canonical `pick row <r> tile
  <o>`, `cash out`, or `cancel` for its kind and path (a text outside that
  grammar leaves the check "not checked", never a mismatch); the path is the node
  ids survived and then the node picked; each pick is a node of the game's terms
  reachable from the one before, with a tile below its options; and the verify
  API's replay must play the same steps. Check 7 now derives the losing options
  over the signed path when these match, and a Coin Flip's pick is the signed
  move's tile, not the replay's.
  
  A round now reads "matches" only when check 10 matches too, and says that the
  round's key signed the actions (never that the player did) and that the
  list's completeness and the closing rules were not checked (the closing rules
  wait for the backend's published text). An ended round whose signed actions
  were not checked in full (no signed action, a text outside the grammar, no
  replay in the answer, more than 1000 actions) is no longer shown as matching: it
  reads "not recomputable", with its own reason, before the payout reason. A
  round of another shape whose check 10 matches reads "not recomputable" for its
  payout and status until [#290](https://github.com/IntraverseGame/se-client-kit/issues/290) (the steps payout entry of the same release builds
  it), and now says its played path is the round's signed path.
  The actions are listed with the path they play (up to 100 rows each).

- [#312](https://github.com/IntraverseGame/se-client-kit/pull/312) [`2fbb58d`](https://github.com/IntraverseGame/se-client-kit/commit/2fbb58dd56099aa9722a191370ff595065769a3b) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now recomputes the status and the
  payout of a round of more than one step (such as Cash or Crash) in check 7, from
  the game's terms, the signed path, the closing action, and the bet the backend
  signed, as the kernel's published steps payout vectors and the verify API
  document state them: a losing pick is lost and pays 0, a cash-out or a
  surviving last pick is won and pays the schedule's payout, a time limit after a
  surviving pick pays the schedule's payout, won at or above the bet and lost
  below it, and a cancel is canceled. A round whose check 10 matched and whose
  status and payout match now reads "matches"; a mismatch names check 7. An end
  the sources do not cover (a cash-out with no survived pick, a time limit beside
  a closing action, a list that stops at a surviving pick with no time limit)
  still reads "This round's payout and status were not recomputed", and check 7
  says why. The payout is shown as the game's full payout, never the credit, for
  every round the page recomputes.

- [#108](https://github.com/IntraverseGame/se-client-kit/pull/108) [`7ef26c1`](https://github.com/IntraverseGame/se-client-kit/commit/7ef26c1520e66110d08696a466787e6ae252950f) Thanks [@mimshins](https://github.com/mimshins)! - A start voided or refused before any money moved (`FUNDING_UNCONFIRMED`,
  `ENTROPY_UNAVAILABLE`, `PREPARATION_TIMEOUT`, `ROUND_VOIDED`) now shows "Back to
  start" instead of "Try again". The control reads the Snapshot again, as before,
  and the player starts a new round with the start control; it never repeats the
  start.
- Updated dependencies [[`4d5031a`](https://github.com/IntraverseGame/se-client-kit/commit/4d5031ad817cb372c4548d9a198a95c04ad45b3b), [`8a3d2a3`](https://github.com/IntraverseGame/se-client-kit/commit/8a3d2a3f9cc892cd0f03645609eb3620f50e6843), [`75a5e3d`](https://github.com/IntraverseGame/se-client-kit/commit/75a5e3d4a1601b363de505f0c227415869bfd33f), [`ee8ffe0`](https://github.com/IntraverseGame/se-client-kit/commit/ee8ffe07ed3c9ca7969ff442cc3f47f6029b0f9e), [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55), [`aa5da64`](https://github.com/IntraverseGame/se-client-kit/commit/aa5da647de96b140f58808a53be2d5cb2a7e50b9), [`bab05bd`](https://github.com/IntraverseGame/se-client-kit/commit/bab05bdf64d637f19a9439b4dc09bef5c12594bc), [`21aaefc`](https://github.com/IntraverseGame/se-client-kit/commit/21aaefc15aa6cc0013ce86fd188a05bb31163b17), [`c02d375`](https://github.com/IntraverseGame/se-client-kit/commit/c02d375b33658021620bb0f0fc13d86f71f7c9d4), [`6d76dd2`](https://github.com/IntraverseGame/se-client-kit/commit/6d76dd21e07a307940110ee443d545a69ad9c802), [`c60ca84`](https://github.com/IntraverseGame/se-client-kit/commit/c60ca844f4ab7d925af31936b26b2a75653bae53), [`51e45af`](https://github.com/IntraverseGame/se-client-kit/commit/51e45afb1ae429dfda07d161b9cb76ad7f5003a4), [`a66cde6`](https://github.com/IntraverseGame/se-client-kit/commit/a66cde699e684a89ac43ec01d6214e2c48b3306d), [`a6a8ff6`](https://github.com/IntraverseGame/se-client-kit/commit/a6a8ff656d7a6b1fce56dc493479cbc3cbdab1fc), [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb), [`36b4c99`](https://github.com/IntraverseGame/se-client-kit/commit/36b4c9973478e33440f793cd6f9c756daafa633d), [`4b7e5de`](https://github.com/IntraverseGame/se-client-kit/commit/4b7e5deb565564d54022159696da8145ced2db45), [`0152c38`](https://github.com/IntraverseGame/se-client-kit/commit/0152c383d6255fd76b5952ff57c652d7e8c6bab9), [`5439d60`](https://github.com/IntraverseGame/se-client-kit/commit/5439d601474f79263851961d6decbdf5d5684f05), [`75a5e3d`](https://github.com/IntraverseGame/se-client-kit/commit/75a5e3d4a1601b363de505f0c227415869bfd33f), [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583), [`b5e8e41`](https://github.com/IntraverseGame/se-client-kit/commit/b5e8e412f56d094222085c26a1142290e99f755d), [`c1c3f1d`](https://github.com/IntraverseGame/se-client-kit/commit/c1c3f1d8e0710c97f6d94f37418d096bc85c250d), [`e233373`](https://github.com/IntraverseGame/se-client-kit/commit/e233373127a39614aa847c547478e1376ff7a216)]:
  - @intraverse/se-client-shell@0.1.0
