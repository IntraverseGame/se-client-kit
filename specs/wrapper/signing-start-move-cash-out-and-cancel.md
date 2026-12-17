# Signing start, move, cash-out, and cancel

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

- **W-20.** Every signature MUST be built by the kit's `signing` package from
  the signed-action spec and checked against its vectors. The shell MUST build
  the canonical action text and path itself from the game's request and MUST
  never sign any other spelling
  ([What this spec does not own](../wrapper.md#what-this-spec-does-not-own)).
  The signed-action specification publishes the grammar
  (`pick row <r> tile <o>`, 0-based, with `r = len(path) − 1`; `cash out`). A
  `path` entry is the step's `config.steps[].index` in the Snapshot, never the
  tile: the steps survived, then the step played. Coin Flip's only move is
  `pick row 0 tile <o>` with path `[0]`; it has one step, so no cash-out
  ([OQ-3](../wrapper.md#decided-questions)). The `PlayerCashOut` vector from an
  independent signer (`signed-action/cashorcrash-cash-out`, the cash-out of a
  vendored Cash or Crash round after its first pick) is replayed the same way,
  and the shell's round signs that cash-out to its struct hash, digest, and
  typedData. A vendored Cash or Crash round won on its last row
  (`typed-data/cashorcrash-last-row-pick-row0` to `-row2`) pins a move's chain
  to the end of a round: `signing` replays its three picks and their links, and
  the shell signs them and nothing after the last, since the round ends `won`
  (W-24). `signing` still replays the `PlayerCancel` vectors
  (`signed-action/coinflip-cancel` and the contracts repository's
  `player-cancel` round) for the verify page's old rounds; the shell signs no
  cancel (W-25).
- **W-21.** Every signature MUST be canonical: 65 bytes `r ‖ s ‖ v`, `v` in
  `{27, 28}`, low `s`, deterministic (RFC 6979). The shell MUST reject any other
  length, `v`, or high `s`, and a recovered zero address, when it checks a
  signature it received (the engine's commitment and receipt). This is the
  backend verifier's rule, stated for the browser
  ([ADR-001](../../decisions/ADR-001-toolchain-and-signing.md)).
- **W-22.** **Start.** The shell starts a round with the Play API's `start`
  verb, a fresh `idempotencyKey` (within the Play API's length limits), the bet
  as an `AmountRequest` (`value`, `unit`, copied from the Snapshot's own
  `Amount` fields, or, for a free bet, from the grant's own `stake` that the
  shell's `grants` use case gave (W-74), never typed or computed from a float),
  the action key's address, a `grantId` only when the caller starts a free bet
  (a free-bet grant's id, whose `stake` is then the bet; absent otherwise, never
  `null`; #280), and, while a wallet's delegation is registered for the session,
  its `keyDelegation` (`wallet`, `expiry`, `noticeHash`, `signature`; W-70). The
  `start` call itself is never signed. The bet presents the action key's address
  in the `start` call (its `actionKey` field) and the hash of the seed made
  before it ([OQ-5](../wrapper.md#decided-questions)). Every round then gets
  exactly one player-signed start, after the engine's commitment is checked
  (W-84) and sent without a session (W-86,
  [The signed start](./the-signed-start.md)), never in the `start` call. The
  `start` response is the round's Snapshot. **A start whose round may exist is
  never sent again** (RFC-009, ADR-015; this replaces the single resend decided
  in human review, 2026-10-19, which belonged to the `block` start): when the
  `start`, after the transport's own repeats (`start` is a call it repeats with
  the same bytes), got no response, a 503 `UNAVAILABLE` (whatever its
  `retryable`), a 503 with no problem body, a 500 `INTERNAL`, or a 200 that is
  not a round's Snapshot, the shell does not bet again with that seed: it polls
  the Snapshot and continues from the round whose commitment carries this bet's
  seed hash (W-83, W-84). The signer lock is checked before the bet, and a
  session that ended sends nothing more. Any other failure (a 500 with another
  code, a 400, a 409 including `ROUND_ACTIVE` and `CONFLICT`, a 422, or a start
  voided before any money moved, a 503 of another code such as
  `FUNDING_UNCONFIRMED` or `ENTROPY_UNAVAILABLE`) is thrown with one send, and
  the player's next start has a new `idempotencyKey` and a new seed. A
  `ROUND_ACTIVE` answer shows that round, which the shell does not hold (W-42).

  With overlapping book rounds (W-100), the session holds more than one round:
  each manual bet is its own start, sent beside the rounds in flight up to the
  depth, and a free bet waits for none to be in flight.

- **W-23.** **Move.** The game sends a validated pick request (W-38); the shell
  checks it is legal in the Snapshot it holds (the step exists, the option is in
  range, the status is `active`), builds the canonical action, signs
  `PlayerAction` at the next sequence, and sends `continue` with the signed
  bytes and a fresh `idempotencyKey`. `continue` carries only a `PlayerAction`,
  and `cashOut` (W-24) only a `PlayerCashOut`; no `PlayerCancel` is signed or
  sent (W-25 is withdrawn). A request that fails the check is rejected to the
  game with a `reject` message and nothing is signed.
- **W-24.** **Cash-out.** The shell signs `PlayerCashOut` when the player asks
  for it (the cash-out button, offered when the status is `active` and at least
  one step was survived), and only then. It never signs a cash-out on its own:
  the backend pays out on the move that survives the last step, so after that
  move the round is `won` and nothing is signed
  ([OQ-8](../wrapper.md#decided-questions)). **Amended 2026-12-17 (RFC-010
  section D, ADR-027):** inside a run of config rounds the player started, the
  shell signs the cash-out at the strategy's cash-out step, which the player
  chose for the run ([W-61](./the-single-screen.md#autoplay), "Config rounds");
  outside a run nothing changes.
- **W-25. Withdrawn** with the `block` rule set (RFC-009 step 4, ADR-015
  decision 7): the shell signed `PlayerCancel` only for the required cancel of a
  failed tip check or delegation check, and the player never cancelled on their
  own from the shell. Under the player-seed rule a failed check signs nothing
  (W-84, W-88), so the shell signs no `PlayerCancel`, sends no `rounds:cancel`,
  and has no cancel states (`in-flight`, `settling`, `check-later`, `ended`,
  `not-taken`, `refused`, `sent`); a round the engine cancels is read as the
  Snapshot shows it (`canceled`, W-31). `signing` keeps `PlayerCancel` for the
  verify page's old rounds. The id is not reused.

- **W-26.** **Withdrawn** (RFC-009 step 4, ADR-015 decision 7): the checks of a
  `CreateRoundAuth` (present, pinned values, cross-field, signature, ready
  evidence), the re-issue rule, and the tip check belonged to the `block` rule
  set, which the kit no longer starts. The shell shows the game as ready, and
  signs the first action, only after the commitment check of W-84 (the pinned
  signer and registry domain, the round, stake, currency, game, version, the
  session's key, the seed hash, `H(s)` against the commitment, the deadline),
  and a failed check signs nothing and shows the failed-round state (W-88;
  [The signed start](./the-signed-start.md)). A `CreateRoundAuth` is not part of
  a Snapshot the kit accepts (W-28). The id is not reused.

- **W-26a. Withdrawn** with the tip check: no quorum of endpoints, no
  `minRpcQuorum`, no "chain check not independent" indicator, and no boot rule
  on `environment`. The kit reads no chain. The id is not reused.

- **W-26b. Withdrawn** with the tip check: no endpoints are asked, and no
  `tipLagMargin`, entropy source, or Solana slot is configured or read. The id
  is not reused.

- **W-27.** The shell keeps each round's evidence, the closed list of W-85 (the
  seed, the commitment, the signed start, the receipt, and every signed action),
  and offers it as a JSON download after the round ends, started by the player
  (the only write out of the page, W-12). The evidence is kept in the tab's
  `sessionStorage`, and the player's verify link carries it in the URL fragment
  (W-98). The JSON download holds the same content as the fragment (W-98). The
  post-round check against the public record is the verify page's (V-39), run
  from that link; the shell does not run it.
