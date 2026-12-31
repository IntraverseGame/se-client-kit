# @intraverse/se-client-shell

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

### Patch Changes

- [#485](https://github.com/IntraverseGame/se-client-kit/pull/485) [`34ecd28`](https://github.com/IntraverseGame/se-client-kit/commit/34ecd281b2f6bd552dea3708a83eaad847e84e0c) Thanks [@mimshins](https://github.com/mimshins)! - `@noble/curves` 2.5.2 and `@noble/hashes` 2.5.1. Signatures and hashes are unchanged; hashing is faster and the Wrapper is about 7.6 KB larger (under 2 KB of it downloaded).

- [#471](https://github.com/IntraverseGame/se-client-kit/pull/471) [`7006134`](https://github.com/IntraverseGame/se-client-kit/commit/700613474724bd217097e16adf3c9fb6a1736e9e) Thanks [@mimshins](https://github.com/mimshins)! - Rebuilt with tsdown 0.23.10: the published files differ in how some numbers are written and in the order and chunk names of type imports. No behavior change.
- Updated dependencies [[`34ecd28`](https://github.com/IntraverseGame/se-client-kit/commit/34ecd281b2f6bd552dea3708a83eaad847e84e0c), [`3bc06b4`](https://github.com/IntraverseGame/se-client-kit/commit/3bc06b4e4c6979f137e5d6a3e816488aafdc754c), [`7006134`](https://github.com/IntraverseGame/se-client-kit/commit/700613474724bd217097e16adf3c9fb6a1736e9e), [`02f5426`](https://github.com/IntraverseGame/se-client-kit/commit/02f5426020cf1017539b96a1d757b970a7d31cd4), [`1c4c48b`](https://github.com/IntraverseGame/se-client-kit/commit/1c4c48b0e0a1796bf9e3f7edc810df5c6da271e9)]:
  - @intraverse/se-client-signing@0.2.0
  - @intraverse/se-client-contracts@0.5.0
  - @intraverse/se-client-play-client@0.3.0
  - @intraverse/se-client-snapshot@0.3.2

## 0.5.1

### Patch Changes

- [#468](https://github.com/IntraverseGame/se-client-kit/pull/468) [`b1af44e`](https://github.com/IntraverseGame/se-client-kit/commit/b1af44e05229053b7454ad7708ef06a8fa8f4188) Thanks [@mimshins](https://github.com/mimshins)! - The first published version with the changes listed under 0.5.0, which was versioned but never published.
- Updated dependencies [[`b1af44e`](https://github.com/IntraverseGame/se-client-kit/commit/b1af44e05229053b7454ad7708ef06a8fa8f4188)]:
  - @intraverse/se-client-signing@0.1.7
  - @intraverse/se-client-play-client@0.2.1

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

- [#444](https://github.com/IntraverseGame/se-client-kit/pull/444) [`2c9ffcb`](https://github.com/IntraverseGame/se-client-kit/commit/2c9ffcb49b6ab005aca19f6b8fd5a9833ac704f2) Thanks [@amirosein-union](https://github.com/amirosein-union)! - `PlaySession.places()` (new, additive) returns the places of the overlap depth still free: the depth less the rounds in flight, the ended rounds queued behind an earlier one, and the released results not yet shown. The Wrapper takes the rounds a press of several offers and starts from it, so a press never starts more rounds than the shell accepts.

- [#453](https://github.com/IntraverseGame/se-client-kit/pull/453) [`0fca4f1`](https://github.com/IntraverseGame/se-client-kit/commit/0fca4f12278ae01d1089955278542b9664b1cc72) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Several rounds from one press (the vertical controller's number of rounds): the chosen count is no longer lowered when the balance or the free places do not hold it; the start control waits instead. Each result of such a press shows what the press's rounds have paid in all so far, worded against what they staked. The shell's `start` takes an optional `batch` label, given back with the round's result as `RoundState.batch`.

- [#440](https://github.com/IntraverseGame/se-client-kit/pull/440) [`ff60753`](https://github.com/IntraverseGame/se-client-kit/commit/ff607538a0140a6e9e7fa9de68912bc274eb2d4c) Thanks [@amirosein-union](https://github.com/amirosein-union)! - A game can name the controller it is drawn for in the optional `controller` of its `hello` (`se.controller/1`): an open name, where one a Wrapper does not know means its default bar. For `vertical` the Wrapper's control bar stands in a column at the left of the game from 992 CSS pixels wide, and the game keeps the whole height. For `split`, from the same width, the menu, the balance, the receipt, and the round's status stand in a compact ledger at the left of the bottom, and the round's controls at the right: the start control as a ringed, see-through disc that shows a spin mark, Turbo and Autoplay as pills beside it, and the bet stepper below; over the game the ledger is the floating bar's glass and the round's controls a thinner one. In the vertical controller a Manual / Auto switch takes the autoplay segment's place, Max is offered without Min, and Turbo is a two-speed switch. In the vertical controller Max has no outline, only a hover fills it, and a short rule stands between the plus step and Max. The bar is hidden until the game's `hello` is answered, for 5 s at most. A popover of the bar now opens under its button where there is more room there. A game can also offer several rounds from one press in the optional `multiBet` of its `hello` (a unit name and its counts): with `overlap`, the vertical controller shows the counts the session can hold and one press starts that many rounds. The shell's `HelloMessage` has the optional `controller` and `multiBet`, and `onCapabilities` passes them as a second argument (`HelloAsks`). The default control bar is now a row of separate rounded pills (the menu, the balance, and the fairness receipt with the return to player; the bet with its step dots; Turbo, Place bet, and autoplay), in one row from 992 CSS pixels, two rows from 640, and one pill to a row under 640, in the kit's own colours and type. Floating pills leave the game's gaps between them undimmed (ADR-024), and the receipt shows its check state by its mark alone.

## 0.4.3

### Patch Changes

- [#421](https://github.com/IntraverseGame/se-client-kit/pull/421) [`883fa3d`](https://github.com/IntraverseGame/se-client-kit/commit/883fa3d67e7a0b9505b60cad843e4966742f1402) Thanks [@mimshins](https://github.com/mimshins)! - A demo round's actions are signed under the demo domain its commitment was checked under, so a demo config round (Coin Flip) can move and cash out.

## 0.4.2

### Patch Changes

- Updated dependencies [[`641e252`](https://github.com/IntraverseGame/se-client-kit/commit/641e252bd84bf80484e9b70cf0446022243b59d6)]:
  - @intraverse/se-client-signing@0.1.6

## 0.4.1

### Patch Changes

- Updated dependencies [[`4c95789`](https://github.com/IntraverseGame/se-client-kit/commit/4c957899d67b6af49284accf38a7c0f6ceac454a)]:
  - @intraverse/se-client-signing@0.1.5

## 0.4.0

### Minor Changes

- [#410](https://github.com/IntraverseGame/se-client-kit/pull/410) [`a9714b5`](https://github.com/IntraverseGame/se-client-kit/commit/a9714b5d6a9d27f483b0532108030c2b01b171c6) Thanks [@mimshins](https://github.com/mimshins)! - `PlaySession.close(leaving?)` ends the session the moment it is called, as `end`
  does (also while a token refresh is in flight), and sends its one close
  (W-103): a `keepalive` fetch with the latest play token, once per session (a
  second call gets the first one's answer, and a session that had already ended
  sends nothing). It answers `ended`, `unconfirmed` (resent once, never when
  `leaving`), or `failed`, and never rejects. Only the close keeps the token,
  until its answer is in; no other call can use it.

- [#409](https://github.com/IntraverseGame/se-client-kit/pull/409) [`c14e16a`](https://github.com/IntraverseGame/se-client-kit/commit/c14e16a42781d50ce50c14828038dd4f086d3e2b) Thanks [@mimshins](https://github.com/mimshins)! - Demo rounds (Fun Mode, ADR-021). `SessionConfig` gains the optional
  `demoSigner`, read by `validateSessionConfig` (`invalid-signer` at `demoSigner`
  when present and not a non-zero address). The commitment check chooses the
  signer and the registry domain by the Snapshot's `context.mode`: `"demo"` pins
  `demoSigner` and the domain derived from it (`chainId` `0x44454D4F`, the signer
  as `verifyingContract`); a demo round with no `demoSigner` is refused as
  `signer`, a demo round signed by the real key and a real round signed by the
  demo key as `signature`. `CheckedCommitment` gains `signer`, and the start
  receipt is checked against it. `resendKeptStarts` accepts a kept book commitment
  signed under either pin.

- [#406](https://github.com/IntraverseGame/se-client-kit/pull/406) [`282b0fb`](https://github.com/IntraverseGame/se-client-kit/commit/282b0fbf3ba8e4f5dd7cddf16368483f5cb5816c) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The controller protocol gains the `reveal` capability (ADR-019): a game's
  `hello` may declare `"reveal"` beside `"inset"`, `"turbo"`, and `"overlap"`, and
  such a game may send `{ schema: "se.controller/1", type: "revealed", roundId? }`
  once its reveal of a result is done. `roundId` is optional: with it, that
  round's hold ends; without it, every held round's does. The bridge begins a
  reveal when it sends a `reveal` game a `won`, `lost`, or `canceled` Snapshot
  (once per round, never for the Snapshot that answers the `hello`). Several
  rounds may be held at once (a game with `overlap`), each to its own 10 s
  deadline on the session's clock (`REVEAL_HOLD_CAP_MS`, on the main entry); a
  hold also ends at the bridge's close, and, for a game without `overlap`, on a
  Snapshot of another round. `ControllerBridgeOptions` gains `onRevealing` and
  `onRevealed`; `GameMountOptions` gains `onReveal`, told the held rounds (a list,
  empty when none) before the read that carries the result. A run of autoplay
  sends its next start only after the reveal of its own round ends, waiting for a
  reveal that has not begun yet (at most the deadline). New type
  `RevealedMessage` (also on the `./controller` entry); `GameMessage` gains it. A
  game without the capability is unaffected.

### Patch Changes

- Updated dependencies [[`a9714b5`](https://github.com/IntraverseGame/se-client-kit/commit/a9714b5d6a9d27f483b0532108030c2b01b171c6), [`c14e16a`](https://github.com/IntraverseGame/se-client-kit/commit/c14e16a42781d50ce50c14828038dd4f086d3e2b), [`a9714b5`](https://github.com/IntraverseGame/se-client-kit/commit/a9714b5d6a9d27f483b0532108030c2b01b171c6)]:
  - @intraverse/se-client-contracts@0.4.0
  - @intraverse/se-client-play-client@0.2.0
  - @intraverse/se-client-signing@0.1.4
  - @intraverse/se-client-snapshot@0.3.1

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

- Updated dependencies [[`f333b54`](https://github.com/IntraverseGame/se-client-kit/commit/f333b54aa4a8e013eceac110b605a2d90e6b2d4e)]:
  - @intraverse/se-client-signing@0.1.4

## 0.2.1

### Patch Changes

- Updated dependencies [[`de3fc7a`](https://github.com/IntraverseGame/se-client-kit/commit/de3fc7aa446000afe1cbbf15a08a986229deca73), [`de3fc7a`](https://github.com/IntraverseGame/se-client-kit/commit/de3fc7aa446000afe1cbbf15a08a986229deca73)]:
  - @intraverse/se-client-contracts@0.3.0
  - @intraverse/se-client-snapshot@0.3.0
  - @intraverse/se-client-play-client@0.1.4
  - @intraverse/se-client-signing@0.1.3

## 0.2.0

### Minor Changes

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

- [#373](https://github.com/IntraverseGame/se-client-kit/pull/373) [`3e2863f`](https://github.com/IntraverseGame/se-client-kit/commit/3e2863f36891e80c7104921051ac3627115d519a) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Autoplay run limits (W-61). `AutoplayRequest` takes the optional `lossLimit`
  and `winLimit`, base units of the bet's currency as decimal strings above 0.
  The run keeps its net (its rounds' payouts less their bets, as a `bigint`) and,
  before each next start, stops with the new `AutoplayStop` reasons `win-limit`
  (the net profit reached the win limit) and `loss-limit` (losing the next bet
  would take the net loss past the loss limit; reaching it exactly is allowed).
  A payout in another currency than the bet stops the run with `error`. A
  malformed limit is refused `invalid-request`, and a loss limit below the bet
  the new `AutoplayRefusal` `loss-limit`, with nothing sent.
  
  Autoplay's policy comes only from the latest validated Snapshot's
  `context.autoplay` (`se.snapshot/2`, book rounds, counts strictly ascending),
  read by the new `autoplayPolicyOf` (with the `AutoplayPolicy` and
  `AutoplayPolicySource` types). A run the policy does not allow (none, a count
  it does not offer, a shorter interval, or no loss limit where it requires one)
  is refused with the new `AutoplayRefusal` `policy`; a later Snapshot whose
  policy no longer allows the run stops it at once with the new `AutoplayStop`
  `policy`, the round in flight finishing.

- [#374](https://github.com/IntraverseGame/se-client-kit/pull/374) [`6057952`](https://github.com/IntraverseGame/se-client-kit/commit/6057952ee6c2770492ae7f8e8789a12eadfc7ee7) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The controller protocol gains the `turbo` capability (RFC-010, ADR-017): a
  game's `hello` may declare `capabilities` from the closed list `"inset"` and
  `"turbo"`, and the bridge then sends a game that declared `turbo` the player's
  turbo setting, `{ schema: "se.controller/1", type: "settings", turbo }` (a
  boolean), right after the `hello` (after the `snapshot` and the `layout` due
  then) and again only on a change. New types `PlaySettings` and
  `SettingsMessage` (also on the `./controller` entry); `WrapperMessage` gains the
  `settings` message. The main entry gains the runtime value
  `DEFAULT_PLAY_SETTINGS`, the frozen settings before the player changes any
  (`{ turbo: false }`; not on the `./controller` entry), which the bridge sends
  when `playSettings` is not given. `ControllerBridgeOptions` gains `playSettings`,
  `ControllerBridge` gains `settings(playSettings)`, and an accepted `mountGame`
  returns `settings`. A game without the capability is unaffected.

### Patch Changes

- Updated dependencies [[`3e2863f`](https://github.com/IntraverseGame/se-client-kit/commit/3e2863f36891e80c7104921051ac3627115d519a), [`a80636b`](https://github.com/IntraverseGame/se-client-kit/commit/a80636bc590d4e8308722564266db79ea264367c), [`a4e9769`](https://github.com/IntraverseGame/se-client-kit/commit/a4e9769c288cd841140e8d9de90d53c7a47e7fe3)]:
  - @intraverse/se-client-contracts@0.2.0
  - @intraverse/se-client-snapshot@0.2.0
  - @intraverse/se-client-play-client@0.1.3
  - @intraverse/se-client-signing@0.1.2

## 0.1.2

### Patch Changes

- [#367](https://github.com/IntraverseGame/se-client-kit/pull/367) [`02f5591`](https://github.com/IntraverseGame/se-client-kit/commit/02f55915a0dc448e699efa38ee348ea9c3a82bc1) Thanks [@mimshins](https://github.com/mimshins)! - The first published release. 0.1.1 was never published: the release stopped
  before npm, on the release dry run of the bump merge (no pending changeset) and
  on a workflow test that still forbade passing secrets to the production checks.
- Updated dependencies [[`02f5591`](https://github.com/IntraverseGame/se-client-kit/commit/02f55915a0dc448e699efa38ee348ea9c3a82bc1)]:
  - @intraverse/se-client-contracts@0.1.2
  - @intraverse/se-client-signing@0.1.2
  - @intraverse/se-client-snapshot@0.1.2
  - @intraverse/se-client-play-client@0.1.2

## 0.1.1

### Patch Changes

- [#365](https://github.com/IntraverseGame/se-client-kit/pull/365) [`f4ef2f7`](https://github.com/IntraverseGame/se-client-kit/commit/f4ef2f7b75b0621fa10d70c1407040d9e3fbbbd2) Thanks [@mimshins](https://github.com/mimshins)! - The first published release. 0.1.0 was never published: the release stopped
  before npm because its production checks could not read their settings.
- Updated dependencies [[`f4ef2f7`](https://github.com/IntraverseGame/se-client-kit/commit/f4ef2f7b75b0621fa10d70c1407040d9e3fbbbd2)]:
  - @intraverse/se-client-contracts@0.1.1
  - @intraverse/se-client-signing@0.1.1
  - @intraverse/se-client-snapshot@0.1.1
  - @intraverse/se-client-play-client@0.1.1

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

- [#161](https://github.com/IntraverseGame/se-client-kit/pull/161) [`75a5e3d`](https://github.com/IntraverseGame/se-client-kit/commit/75a5e3d4a1601b363de505f0c227415869bfd33f) Thanks [@mimshins](https://github.com/mimshins)! - Book playback ([#146](https://github.com/IntraverseGame/se-client-kit/issues/146), W-50 to W-56). The session starts a book round
  (`playback`) like any round, with the bet and the action key's address, and
  signs nothing: a pick or a cash-out of a book round is refused `not_legal` with
  no request sent. A Snapshot whose `presentation`, `model`,
  `config.kind`, or `config.model` differs from the session's first is a changed
  session (W-53): it is not read in, the game's bridge is closed, and every use
  case then answers the new `SessionRead` kind `session-changed`, reading,
  starting, and signing nothing until the page is reloaded.
  
  The game bridge forwards a book round as its `playback` copy (W-38, RFC-003):
  only to a game that declared `playback`, and a Snapshot in a presentation the
  game did not declare ends in "game not compatible"; a `hello` declares at least
  one presentation, not necessarily `steps`. An event's `data` is a deep copy with
  null-prototype objects, at most 32 levels and 10 000 values; a copy that fails
  is not forwarded, and the new optional bridge option `onCopy` tells the Wrapper.
  A pick while the latest Snapshot sent is a book round's is `not_legal` before
  the status check. The type-only `@intraverse/se-client-shell/controller` entry
  adds `GamePlaybackSnapshot`, `GameBookDraw`, `GameBookEvent`, `GameEventData`,
  and `GameJsonValue`; `SnapshotMessage.snapshot` is
  `GameSnapshot | GamePlaybackSnapshot`.

- [#217](https://github.com/IntraverseGame/se-client-kit/pull/217) [`aa5da64`](https://github.com/IntraverseGame/se-client-kit/commit/aa5da647de96b140f58808a53be2d5cb2a7e50b9) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The controller protocol gains the `inset` capability (RFC-005): a game's
  `hello` may carry `capabilities`, a non-empty list from a closed list (today
  `"inset"` only; an unknown capability fails the `hello`), and the bridge then
  sends it `layout` (`{ schema: "se.controller/1", type: "layout", insetBottom }`)
  right after the `hello` and on every change of the band the Wrapper's bar
  covers. New types `GameCapability` and `LayoutMessage`; `HelloMessage` gains
  the optional `capabilities`, `WrapperMessage` the `layout` message.
  `ControllerBridgeOptions` gains `onCapabilities` and `insetBottom`,
  `ControllerBridge` gains `layout(insetBottom)`, and an accepted `mountGame`
  returns `layout`. A game without the capability is unaffected.
  
  `PlaySession` gains autoplay of book rounds: `autoplay({ count, bet,
  minIntervalMs })`, `stopAutoplay`, `autoplayState`, and `onAutoplay`, with the
  types `AutoplayRequest`, `AutoplayState`, `AutoplayStop`,
  `AutoplayOutsideStop`, `AutoplayRefusal`, `AutoplayBegin`, and the bounds
  `AUTOPLAY_MAX_COUNT` and `AUTOPLAY_MAX_INTERVAL_MS`. Each start of a run is the
  session's own start; the run stops on every stop rule of W-61, and `start` is
  refused `busy` while it runs. Its starts' answers reach `onChange` marked
  with the new `ChangeSource` `"autoplay"` (a pick's answer is `"pick"`), so a
  UI moves no focus for them; a start that rejects is answered `refused` with the
  new `ShellErrorCode` `"use-case-failed"`. Nothing of it is stored or logged.

- [#45](https://github.com/IntraverseGame/se-client-kit/pull/45) [`bab05bd`](https://github.com/IntraverseGame/se-client-kit/commit/bab05bdf64d637f19a9439b4dc09bef5c12594bc) Thanks [@mimshins](https://github.com/mimshins)! - `createControllerBridge` mounts the `se.controller/1` boundary to the game
  iframe. It refuses a game origin that is not on the configuration's allow-list,
  equals the Wrapper's own origin, or is not a serialized origin; accepts a
  message only from the game frame's window and the game origin; parses it
  against a closed message set (`hello`, and `action` with the `pick` verb) and
  ignores anything else, a string or an extra field included; sends nothing
  before the game's `hello`; and posts only with the game origin as
  `targetOrigin`. The game receives an allow-listed copy of each validated
  Snapshot (no proofs, session id, links, or amounts) and closed `reject` reasons
  (`not_legal`, `not_active`, `busy`, `invalid`). A legal pick goes to an injected
  pick use case; the bridge never holds a key, a token, or a signed action. The
  message types (`HelloMessage`, `ActionMessage`, `SnapshotMessage`,
  `RejectMessage`, `GameSnapshot`, `GameStep`, `Pick`, `RejectReason`), the
  bridge's option, result, and state types, `CONTROLLER_SCHEMA`, and
  `ROUND_STATUSES` are public.

- [#57](https://github.com/IntraverseGame/se-client-kit/pull/57) [`21aaefc`](https://github.com/IntraverseGame/se-client-kit/commit/21aaefc15aa6cc0013ce86fd188a05bb31163b17) Thanks [@mimshins](https://github.com/mimshins)! - Add the type-only entry `@intraverse/se-client-shell/controller` for a game: the
  `se.controller/1` types (`HelloMessage`, `ActionMessage`, `SnapshotMessage`,
  `RejectMessage`, `GameMessage`, `WrapperMessage`, `GameSnapshot`, `GameStep`,
  `Pick`, `Presentation`, `RoundStatus`, and `RejectReason`) and no value. Its
  `exports` entry has a `types` condition only, so it is imported with
  `import type` and a runtime import of it does not resolve.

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

- [#32](https://github.com/IntraverseGame/se-client-kit/pull/32) [`c60ca84`](https://github.com/IntraverseGame/se-client-kit/commit/c60ca844f4ab7d925af31936b26b2a75653bae53) Thanks [@mimshins](https://github.com/mimshins)! - The first public API: `createLogger`, a redacting logger with `warn` and
  `error` only, whose lines carry a fixed event name and the request fields
  (method, path, status, `requestId`, code) and print anything else as
  `[redacted]`; `REDACTED`; and `ShellError` with its `ShellErrorCode`. Inside
  the package: key custody behind the session's Web Lock, and the transcript
  state that records a signed action with its idempotency key before it is sent,
  never signs two actions at one sequence, and never reads a `resolving`
  Snapshot as a move applied.

- [#92](https://github.com/IntraverseGame/se-client-kit/pull/92) [`51e45af`](https://github.com/IntraverseGame/se-client-kit/commit/51e45afb1ae429dfda07d161b9cb76ad7f5003a4) Thanks [@mimshins](https://github.com/mimshins)! - `createOperatorChannel` runs the `se.operator/1` handshake with the page that
  embeds the Wrapper. Before the configuration is validated it records the first
  well-formed `hello` from the parent window and answers nothing; `check` then
  accepts that `hello` at once when its origin is on `operatorOrigins` (and equal
  to `location.ancestorOrigins[0]` where that exists), refuses it finally
  (`operator-not-allowed`) when it is not, or else waits for one, for 10 s on the
  injected clock by default (`HANDSHAKE_TIMEOUT_MS`), before it refuses
  (`handshake-timeout`). The first valid `hello` fixes the operator origin: the
  channel posts `welcome` to it, answers a repeat from it with `welcome` again,
  and later sends `resize` heights to it only (an integer from 1 to
  `MAX_RESIZE_HEIGHT`, never the same value twice in a row). A message is read
  only from the parent window, through the own data properties of a plain object
  with exactly `schema` and `type`; anything else is ignored and never answered.
  No message carries a secret, an id, an amount, or a URL. `OPERATOR_SCHEMA` and
  the message, option, outcome, and state types are public.
  
  `createControllerBridge` also refuses a game origin whose host shares its last
  two labels with the Wrapper's (`same-site`, W-37's registrable-domain rule
  without a public suffix list). Its options take the configuration's
  `environment`: only in `local` are two loopback hosts exempt. The session gives
  the bridge the environment of the configuration it was opened with; the UI's
  mount cannot.

- [#207](https://github.com/IntraverseGame/se-client-kit/pull/207) [`a66cde6`](https://github.com/IntraverseGame/se-client-kit/commit/a66cde699e684a89ac43ec01d6214e2c48b3306d) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The operator channel's `check` no longer waits for a `hello` when
  `ancestorOrigins` holds exactly one entry on `operatorOrigins`: that entry, set
  by the browser, proves the parent's origin, so the channel opens to it at once,
  posts `welcome` to it once, and starts no timer (ADR-011). A `hello` recorded
  before `check` is still checked first, and one from another origin is still
  `operator-not-allowed`; a later valid `hello` from the fixed origin is still
  answered with `welcome`. With no list, an empty one, several entries, or an
  unlisted entry, `check` waits for a `hello` as before. The caller refuses a
  nested page before it calls `check`.

- [#58](https://github.com/IntraverseGame/se-client-kit/pull/58) [`a6a8ff6`](https://github.com/IntraverseGame/se-client-kit/commit/a6a8ff656d7a6b1fce56dc493479cbc3cbdab1fc) Thanks [@mimshins](https://github.com/mimshins)! - The session the Wrapper UI plays through. New public API: `takeLaunchCode`
  (the launch code is the whole URL fragment, 1 to 128 raw characters, removed
  with `history.replaceState` and returned sealed; `MAX_LAUNCH_CODE_LENGTH`),
  `discardLaunchCode` (forgets a code that will not be redeemed),
  `openPlaySession` (redeems the code once and never retries it, takes the
  `se:signer:<sessionId>` Web Lock, holds the play token in memory and refreshes
  it from `tokenExpiresAt` with the redeem's clock offset, retrying a retryable
  failure with backoff while the token is valid and ending the session on
  `SESSION_EXPIRED`, `SESSION_REVOKED`, `UNAUTHENTICATED`, or the deadline), and
  `isRoundOver`, the kit's one check of whether a round is over. The session
  (`PlaySession`) gives the UI use cases and read-only state only: `read`,
  `start`, `cashOut`, `round` (the W-26 verdict, out of sync, and whether a
  cash-out is offered), `gameOrigin` (D, the redeem answer's `gameOrigin`, fixed
  at open; no option gives it), `mountGame` (the controller bridge for D with the
  session's pick use case, and the `gameOrigins` allow-list and own origin the
  session was opened with; it refuses `session-ended` once the session ended),
  and change and end notices. One start or cash-out runs at a time: a second
  while one is in flight is refused `busy`, and a start while the held round is
  not over is refused `round-exists`, with nothing sent. The session prints
  `[redacted]`, and no type it returns holds a key, a token, a signature, or the
  transcript. New
  types: `PlaySessionOptions`, `SessionParts`, `SessionOpening`, `SessionRead`,
  `RoundState`, `GameMount`, `GameMountOptions`, `PlaySession`, `Bet`,
  `BindMode`, `FailReason`, `LaunchCode`, `LaunchHistory`, `LaunchLocation`,
  `RoundEnd`, and the platform types `Clock`, `FetchLike`, `RefreshConfig`, and
  `TimerHandle`. The round flows' test-only typedData encoder is no longer an
  option: production always uses `signing`'s canonical encoding. Provisional:
  the bind mode is an input.

- [#362](https://github.com/IntraverseGame/se-client-kit/pull/362) [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb) Thanks [@mimshins](https://github.com/mimshins)! - Add the player-seeded start. A round under the player-seed rule set checks the
  engine's commitment before anything is signed, signs one start, keeps its
  evidence, resends it until a receipt is held, and checks the revealed secret.
  New: the evidence store (`createEvidenceStore`, `createMemoryStorage`, the key
  and size constants, `evidenceOf`, `evidenceFragmentOf`) over a storage port the
  host injects, `resendKeptStarts` and `resendKeptStartsAt`, the `roundFailed`
  operator message and `OPERATOR_SCHEMA_V2`, the seeded session state and its
  types, and the `evidence` and `refuseOldRuleStarts` session options. The
  evidence (seed parts, commitment, signed start, receipt, round id) is the only
  thing written to storage, and never the key or the token.

- [#52](https://github.com/IntraverseGame/se-client-kit/pull/52) [`4b7e5de`](https://github.com/IntraverseGame/se-client-kit/commit/4b7e5deb565564d54022159696da8145ced2db45) Thanks [@mimshins](https://github.com/mimshins)! - The shell's round flows: start (the action key and the bet, nothing signed),
  move and cash-out checked against the shell's own latest validated Snapshot and
  signed once per step, the W-16 resend, and the W-19 resynchronization after a 400
  `INVALID_ARGUMENT` or a 409 `STALE_ACTION`. The transcript state is opened only
  with a settled `T_0`. Every signed action carries `signing`'s
  canonical `encodeTypedData` bytes as its `typedData` (base64, at most 4096
  characters), checked against the vendored `typed-data` vectors; the shell
  refuses to send one whose signed message differs from the encoded one. They
  and the pick use case are internal for
  now. New public API: `createSnapshotReader`, which gives the Wrapper UI
  validated Snapshots and typed Play API errors (`SnapshotRead`,
  `SnapshotReader`, `SnapshotReaderOptions`, and the re-exported `ValidSnapshot`
  and `ValidPlayProblem`), and the `snapshot-rejected` error code.
  
  `signing`: `provisionalGrammar` is replaced by `actionGrammar`, the published
  grammar. `pick(path, tile)` derives the row from the path (`r = len(path) - 1`),
  `cashOut(path)` takes the steps survived, and `cancel()` is added; each returns
  the action text and its path.

- [#79](https://github.com/IntraverseGame/se-client-kit/pull/79) [`0152c38`](https://github.com/IntraverseGame/se-client-kit/commit/0152c383d6255fd76b5952ff57c652d7e8c6bab9) Thanks [@mimshins](https://github.com/mimshins)! - A read that causes the W-16 resend of a lost move or cash-out now answers with
  the resend's answer, and the game is sent it too. Before, `read()` answered with
  the read's own older Snapshot (the round still `active`), so the Wrapper and the
  game kept showing the round in play after the resend's answer showed it settled.
  A read whose resend is lost too still answers with the read.
  
  `RoundState` adds `unconfirmed` (`"move"` or `"cash-out"`), set only while the
  pending move or cash-out had its one resend and that resend was lost too, with
  the round still `active` and the action neither applied nor refused. A read
  clears it; nothing more is sent or signed for the action, so `checkAgain` is a
  read only.

- [#182](https://github.com/IntraverseGame/se-client-kit/pull/182) [`5439d60`](https://github.com/IntraverseGame/se-client-kit/commit/5439d601474f79263851961d6decbdf5d5684f05) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The session now applies W-38's hold (RFC-004): the game is never sent an
  `active` Snapshot whose round the shell has not found `ready`. At both
  hand-offs to the game's bridge, every read and action answer (`show`) and the
  mount (`mountGame`), an `active` Snapshot is given only when its round is the
  session's current round, its verdict is `ready`, and it is not out of sync,
  evaluated after the round observed it. A round being checked, failed,
  or out of sync, a `ROUND_ACTIVE` resume, and a round an earlier page
  left open are held; every Snapshot that is not `active` is given as before, and
  a book round is unaffected. A game now sees a round go from `starting` to
  `active` once it is ready, and the `hello` is answered with the last copy given.
  `ControllerBridge`'s type and `se.controller/1` are unchanged.
  
  `RoundState` adds `pending` (`"move"` or `"cash-out"`), read only: the round's
  pending move or cash-out from its signature until a Snapshot shows it applied,
  while signing is open. It is absent after a 400 or a 409 holds signing, once
  the round is out of sync, failed, or over, and once the session has
  ended; it stays set beside `unconfirmed` after the lost
  resend. It carries no signature, key, or bytes.

- [#257](https://github.com/IntraverseGame/se-client-kit/pull/257) [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583) Thanks [@mimshins](https://github.com/mimshins)! - The session holds an opt-in wallet delegation (RFC-006): `delegationOffer` says
  whether a "Link a wallet" entry may be offered and with which notice (the last
  `approved` notice of the vendored `key-delegation/v1` list, or, with
  `acceptPendingNotices`, the last `pending` one; none without the new
  `signingPageOrigin` option); `beginDelegation` takes the signing window's handle
  and speaks `se.delegation/1` with it (a 10 s wait for `ready`, the window's
  `closed` read every 500 ms, one `request` posted to the signing page's origin
  only, messages taken only from that handle and origin); `receiveDelegation`,
  `dropDelegation`, `delegation`, and `onDelegation` give the rest. A wallet's
  answer is registered, in memory only, once the shell has recovered its signer
  itself; every start then carries it as `keyDelegation`, its resend included, and
  a start refused with a 422 `KEY_DELEGATION_*` code makes the state `refused`, in
  which, and during a "Sign again" attempt begun from it, `start` answers
  `delegation-refused` with nothing sent. A round's evidence is checked for the
  delegation the start sent (`RoundState.failure` `delegation`, with
  `delegationFailure`). The action key is now drawn when the session opens, once
  the page holds the signer lock, and `openPlaySession` resolves `key-generation`
  when it cannot be drawn. The package now depends on
  `@intraverse/se-client-contracts`' runtime entry, for the notices only. Nothing
  about the delegation is stored or logged.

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

- [#319](https://github.com/IntraverseGame/se-client-kit/pull/319) [`c1c3f1d`](https://github.com/IntraverseGame/se-client-kit/commit/c1c3f1d8e0710c97f6d94f37418d096bc85c250d) Thanks [@prhdm](https://github.com/prhdm)! - The Wrapper shows the player's earlier round after a relaunch. `play-client`'s
  `redeemLaunchCode` returns the redeem answer's optional `previousRound` (a round
  id, a status, and `closeReason` and `payout` when present) when it meets the Play
  API's design, and drops one that does not without failing the redeem; its answer
  type is `RedeemedSession`. The shell's session gives it as `previousRound()`,
  fixed at the open. At `idle` the Wrapper words it by its status as of the launch,
  led by "As of launch", with the round's id, a copy control, and the verify page's
  link, until a round of the page shows; nothing is stored.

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

### Patch Changes

- [#176](https://github.com/IntraverseGame/se-client-kit/pull/176) [`ee8ffe0`](https://github.com/IntraverseGame/se-client-kit/commit/ee8ffe07ed3c9ca7969ff442cc3f47f6029b0f9e) Thanks [@mimshins](https://github.com/mimshins)! - The session refuses a book Snapshot at `active`, `resolving`, or `canceled`
  through the `snapshot` validator, which takes the rule from the vendored schema
  (W-54); the shell has no rule of its own for it. Such a Snapshot, read, answered
  to an action, or embedded in a `ROUND_ACTIVE` typed error, fails validation
  (W-28).

- [#307](https://github.com/IntraverseGame/se-client-kit/pull/307) [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55) Thanks [@mimshins](https://github.com/mimshins)! - The shell accepts a Snapshot or a Play API error from the Play API only within
  the snapshot package's bounds (`checkSnapshotBounds`, `checkPlayProblemBounds`):
  one the schema allows but a bound refuses is a malformed response, rejected as a
  schema refusal is.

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

- [#76](https://github.com/IntraverseGame/se-client-kit/pull/76) [`36b4c99`](https://github.com/IntraverseGame/se-client-kit/commit/36b4c9973478e33440f793cd6f9c756daafa633d) Thanks [@mimshins](https://github.com/mimshins)! - A move or cash-out whose send was lost is now sent again once, with the same
  signed bytes and idempotency key, when a later read of the round (the newest by
  `version`; a late, older read decides nothing) shows it `active` at the step
  before the action, the action not applied (W-16, decided in human review,
  2026-10-18). The backend recognises the repeat by its signed action (sequence
  and bytes) in the round's action log. An action is sent at most twice.
  It is never re-signed; a read that shows the action applied,
  the step moved on, or the round no longer `active` sends nothing, a 409 or a 400
  to the resend is a refusal with no further send. If the resend fails too, the action stays pending and the round ends by
  a read that shows it applied or by its expiry rule.
  
  A lost send has one definition for every signed action: no answer, or a 503 not
  marked `retryable: false` (a 503 with no problem body included). A 503 marked
  `retryable: false` is never resent (W-42).

- [#161](https://github.com/IntraverseGame/se-client-kit/pull/161) [`75a5e3d`](https://github.com/IntraverseGame/se-client-kit/commit/75a5e3d4a1601b363de505f0c227415869bfd33f) Thanks [@mimshins](https://github.com/mimshins)! - A Snapshot of the round the shell holds whose `version` is lower than the
  round's latest is now ignored before the round's tracking, its checks, and its
  transcript state see it (W-29), for a config round as for a book round. A stale
  read, from requests that overlapped, could before move the round back: send its
  verdict back to `checking`, make a legal next move look illegal, reopen an ended
  round (`round-exists` on the next start), or reach the game's copy at the
  mount. An equal `version` is still read, and the W-16 resend keeps its own rule.
- Updated dependencies [[`ee8ffe0`](https://github.com/IntraverseGame/se-client-kit/commit/ee8ffe07ed3c9ca7969ff442cc3f47f6029b0f9e), [`fa524e6`](https://github.com/IntraverseGame/se-client-kit/commit/fa524e612bffb838f0c67fbbfee86241d0b3a5e1), [`9ee2895`](https://github.com/IntraverseGame/se-client-kit/commit/9ee2895f616e11769018d4dcc3d0209a88ac0da0), [`2b1a982`](https://github.com/IntraverseGame/se-client-kit/commit/2b1a982e8827bdbd88749d64340ef33ca934dfa0), [`4826f4a`](https://github.com/IntraverseGame/se-client-kit/commit/4826f4a61959f9f02511f9be339956f3e5259e0f), [`f2b3690`](https://github.com/IntraverseGame/se-client-kit/commit/f2b369010acc61ed932c2328ce5056dd356886b0), [`ce21e62`](https://github.com/IntraverseGame/se-client-kit/commit/ce21e62f8b508993fe5aa03081bd8082a17d7d3e), [`0d964fa`](https://github.com/IntraverseGame/se-client-kit/commit/0d964fad42c890611989e759f8ecff20bc9fcc42), [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583), [`5478f4c`](https://github.com/IntraverseGame/se-client-kit/commit/5478f4c6db5aca9ee8680454e6e591bbbba3c62a), [`c6162ca`](https://github.com/IntraverseGame/se-client-kit/commit/c6162ca4a4c771ae5de67c67d56b810e71ab0fd5), [`1a33fea`](https://github.com/IntraverseGame/se-client-kit/commit/1a33feaea15981a4db587150c7eaca46573f77db), [`c03c309`](https://github.com/IntraverseGame/se-client-kit/commit/c03c309c4f2b20b8b423a86708f5ed2f418ff106), [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb), [`52256a4`](https://github.com/IntraverseGame/se-client-kit/commit/52256a43040c763af242e4d297c0013463e09497), [`c915675`](https://github.com/IntraverseGame/se-client-kit/commit/c915675038470fc5d3519a945f1771d5c9020bb4), [`010c2ff`](https://github.com/IntraverseGame/se-client-kit/commit/010c2ffe69c2ea66c4a947ae9947dca8e6580467), [`da6b4b0`](https://github.com/IntraverseGame/se-client-kit/commit/da6b4b0bc3a88c547ab549376ccc778dd18c8f38), [`410d0be`](https://github.com/IntraverseGame/se-client-kit/commit/410d0bee7eaa92d450dc7bd37353b4a721fa4f3d), [`9933177`](https://github.com/IntraverseGame/se-client-kit/commit/993317707617228d50b85812267af43bf0a42c20), [`0cbc2e4`](https://github.com/IntraverseGame/se-client-kit/commit/0cbc2e4c852c1bfba2cb6719c1aee953af30476a), [`be31360`](https://github.com/IntraverseGame/se-client-kit/commit/be31360a3a2d861972e6dcc91da0782593bca499), [`794a3d3`](https://github.com/IntraverseGame/se-client-kit/commit/794a3d319f411c716a3e47cca0067830e7db995f), [`41ff781`](https://github.com/IntraverseGame/se-client-kit/commit/41ff78104af0d1bd12e7a95f473d2f7da00e1cc1), [`5d7ab1c`](https://github.com/IntraverseGame/se-client-kit/commit/5d7ab1ca75f4f3c1ffa6e728759f02628d901162), [`1b4fb2f`](https://github.com/IntraverseGame/se-client-kit/commit/1b4fb2f1544591b287b00214b7387c8a4cfe0a13), [`4669f80`](https://github.com/IntraverseGame/se-client-kit/commit/4669f806445934927bcf65fe151185ff4c7449bc), [`42e1487`](https://github.com/IntraverseGame/se-client-kit/commit/42e148786db96bffb575651710a99dcb048d0765), [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55), [`4d5031a`](https://github.com/IntraverseGame/se-client-kit/commit/4d5031ad817cb372c4548d9a198a95c04ad45b3b), [`1fc8e5f`](https://github.com/IntraverseGame/se-client-kit/commit/1fc8e5f1f26c9596b088227205f02c6a492c75e9), [`6d76dd2`](https://github.com/IntraverseGame/se-client-kit/commit/6d76dd21e07a307940110ee443d545a69ad9c802), [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583), [`b5e8e41`](https://github.com/IntraverseGame/se-client-kit/commit/b5e8e412f56d094222085c26a1142290e99f755d), [`aa0cc8d`](https://github.com/IntraverseGame/se-client-kit/commit/aa0cc8ded970e44502b38c339b2bb3ce4b0348a5), [`ee8ffe0`](https://github.com/IntraverseGame/se-client-kit/commit/ee8ffe07ed3c9ca7969ff442cc3f47f6029b0f9e), [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb), [`43970e6`](https://github.com/IntraverseGame/se-client-kit/commit/43970e62bc126804d19da478f40f333266d01a37), [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb), [`be31360`](https://github.com/IntraverseGame/se-client-kit/commit/be31360a3a2d861972e6dcc91da0782593bca499), [`a8c20ca`](https://github.com/IntraverseGame/se-client-kit/commit/a8c20ca78859da4e61cb0c3b00be5212ad74144d), [`8a3d2a3`](https://github.com/IntraverseGame/se-client-kit/commit/8a3d2a3f9cc892cd0f03645609eb3620f50e6843), [`4b7e5de`](https://github.com/IntraverseGame/se-client-kit/commit/4b7e5deb565564d54022159696da8145ced2db45), [`20a9e9d`](https://github.com/IntraverseGame/se-client-kit/commit/20a9e9da5bad42e1b521fbc3b29bf6c5e9185adc), [`bafb147`](https://github.com/IntraverseGame/se-client-kit/commit/bafb147f503a39e22cb8cacd59f59a25205b6ae7), [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583), [`5a276b4`](https://github.com/IntraverseGame/se-client-kit/commit/5a276b4b98f6644f41e80e9d8fc44cfb655722ae), [`237c797`](https://github.com/IntraverseGame/se-client-kit/commit/237c797172d5427e6a9d5728ff29c5b3a63157da), [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb), [`8a3d2a3`](https://github.com/IntraverseGame/se-client-kit/commit/8a3d2a3f9cc892cd0f03645609eb3620f50e6843), [`52256a4`](https://github.com/IntraverseGame/se-client-kit/commit/52256a43040c763af242e4d297c0013463e09497), [`02012a7`](https://github.com/IntraverseGame/se-client-kit/commit/02012a7f8a02e813d90ce1b6503f6575ed470da8), [`ee8ffe0`](https://github.com/IntraverseGame/se-client-kit/commit/ee8ffe07ed3c9ca7969ff442cc3f47f6029b0f9e), [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55), [`1744d94`](https://github.com/IntraverseGame/se-client-kit/commit/1744d946b040f43949812f2f945772768449c09b), [`f2b3690`](https://github.com/IntraverseGame/se-client-kit/commit/f2b369010acc61ed932c2328ce5056dd356886b0), [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583), [`5640638`](https://github.com/IntraverseGame/se-client-kit/commit/56406380eadf19b5067ec4889e6343010593a0ec), [`d0bf4b9`](https://github.com/IntraverseGame/se-client-kit/commit/d0bf4b90796c9e5d427165e407b5c73e37d4cefb), [`c610fb5`](https://github.com/IntraverseGame/se-client-kit/commit/c610fb5e00c19202e74c047da8624222773b51a2), [`c1c3f1d`](https://github.com/IntraverseGame/se-client-kit/commit/c1c3f1d8e0710c97f6d94f37418d096bc85c250d)]:
  - @intraverse/se-client-contracts@0.1.0
  - @intraverse/se-client-play-client@0.1.0
  - @intraverse/se-client-snapshot@0.1.0
  - @intraverse/se-client-signing@0.1.0
