# The `shell` package

`shell` is built in slices: the redacting types and logger, key custody, the
signer lock, and the transcript state (W-4, W-9 to W-19, W-41 as far as the
shell is concerned); the session configuration (W-84); the `se.controller/1`
game bridge (W-37, W-38, and W-23's pre-check) and the `se.operator/1` operator
channel (W-49b to W-49d); the round of the player-seed rule set (the commitment
check, the one signed start, the receipt check, and the reveal check, W-82 to
W-90), with the moves, the cash-out, the W-16 resend, and the W-19
resynchronization of a config round, the pick use case, and the UI's Snapshot
reader; the session (the launch code, the redeem, the play token and its
refresh, and the UI's use cases over the round); and the wallet delegation (the
use case, the Wrapper's side of `se.delegation/1`, and the delegation's
registration; slice S5 of #220). Every round runs under the player-seed rule
set: the shell reads no chain and starts no round under `se.snapshot/1` (see
[The player-seed rule set](#the-player-seed-rule-set), below). The Wrapper
requirements each rule serves are in brackets.

- **Public API.** The redacting logger (`createLogger` and its types),
  `REDACTED`, `ShellError` with its `ShellErrorCode`, the session
  configuration's validation (`validateSessionConfig`, and the types
  `SessionConfig`, `SessionConfigResult`, `SessionConfigIssue`,
  `SessionConfigIssueCode`, and `Environment`), and the game bridge
  (`createControllerBridge` with its option, result, and state types) with the
  `se.controller/1` message types (`CONTROLLER_SCHEMA`, `ROUND_STATUSES`,
  `HelloMessage`, `ActionMessage`, `SnapshotMessage`, `RejectMessage`,
  `GameSnapshot`, `GameStep`, `GamePlaybackSnapshot`, `GameBookDraw`,
  `GameBookEvent`, `GameEventData`, `GameJsonValue`, `Pick`, `RejectReason`,
  `GameCapability`, `LayoutMessage`, and the unions; RFC-005), the operator
  channel (`createOperatorChannel`, `HANDSHAKE_TIMEOUT_MS`, and the types
  `OperatorChannel`, `OperatorChannelState`, `OperatorCheck`,
  `OperatorMessageEvent`, `OperatorWindow`, `HandshakeOutcome`, and
  `HandshakeRefusal`) with the operator message types (`OPERATOR_SCHEMA`,
  `OPERATOR_SCHEMA_V2`, `MAX_RESIZE_HEIGHT`, `ROUND_FAILED`, `OperatorHello`,
  `WelcomeMessage`, `ResizeMessage`, `RoundFailedMessage`, and
  `OperatorBoundMessage`), and the UI's Snapshot reader (`createSnapshotReader`
  with `SnapshotReader`, `SnapshotReaderOptions`, and `SnapshotRead`, and the
  re-exported `ValidSnapshotV2` and `ValidPlayProblemV2` of the `snapshot`
  package), and the session: `takeLaunchCode` and `discardLaunchCode` with
  `MAX_LAUNCH_CODE_LENGTH` and the types `LaunchCode`, `LaunchLocation`, and
  `LaunchHistory`; `openPlaySession` with `PlaySessionOptions`, `SessionParts`,
  `SessionOpening`, `PlaySession`, `SessionRead`, `ChangeSource`, `RoundState`,
  `GameMount`, `GameMountOptions`, `Bet`, `FreeBetGrant`, and `ModeCost`; the
  player-seed round's types (W-82 to W-88: `SeededState`, `SeededStage`,
  `SeededFailure`, `SeededRefusal`, `CommitmentFailure`, `RevealFailure`,
  `StartProblem`, `GameKind`, and `RoundFailedEvent`); the evidence store (W-85:
  `createEvidenceStore`, `createMemoryStorage`, `evidenceOf`,
  `evidenceFragmentOf`, `resendKeptStarts`, and `resendKeptStartsAt`, with their
  constants and types); autoplay's types (RFC-005, W-61): `AutoplayRequest`,
  `AutoplayState`, `AutoplayStop`, `AutoplayOutsideStop`, `AutoplayRefusal`,
  `AutoplayBegin`, with `AUTOPLAY_MAX_COUNT` (1000) and
  `AUTOPLAY_MAX_INTERVAL_MS` (600 000); autoplay's policy (W-61):
  `autoplayPolicyOf` with the types `AutoplayPolicy` and `AutoplayPolicySource`;
  a config run's strategy types `AutoplayStrategy` and `AutoplayOption` (RFC-010
  section D); the wallet delegation's use case types (W-62 to W-71, slice S5):
  `DelegationState`, `DelegationFailureReason`, `DelegationRefusalCode` (W-71's
  three codes), `DelegationWindow`, `DelegationEvent` (the parts of a `message`
  event it reads), `DelegationNotice`, `DelegationOffer`, and `DelegationBegin`,
  and the `se.delegation/1` message types (`DELEGATION_SCHEMA`,
  `DelegationReady`, `DelegationRequest`, `DelegationResult`,
  `DelegationFailed`), with `DELEGATION_READY_TIMEOUT_MS` (10 000) and
  `DELEGATION_CLOSED_POLL_MS` (500); `isRoundOver` with `RoundEnd`; and the
  re-exported platform types of `play-client` the session takes (`Clock`,
  `FetchLike`, `RefreshConfig`, `TimerHandle`), since the Wrapper imports only
  `shell`. The validation is public because the Wrapper applies it before it
  starts; the bridge because the Wrapper mounts the game iframe and owns the
  window it talks through; the operator channel because the Wrapper routes the
  parent window's messages to it and awaits its handshake before it opens the
  session; the reader because the Wrapper UI renders only what the shell
  validated (decided in human review, 2026-10-17); the evidence store because
  the Wrapper makes it over the tab's storage. The protocol types are also
  exported, as types only, at the subpath
  `@intraverse/se-client-shell/controller` (`src/controller.ts`, a `types`
  condition only, no value): the message types, `GameSnapshot`, `GameStep`,
  `GamePlaybackSnapshot`, `GameBookDraw`, `GameBookEvent`, `GameEventData`,
  `GameJsonValue`, `Pick`, `Presentation`, `RoundStatus`, and `RejectReason`,
  for the `reference-game` app ([The reference game](./the-reference-game.md)).
  **Amended by RFC-013 (accepted 2026-12-17):** the types move to the game SDK,
  `@intraverse/se-client-game-sdk-ts`, which `shell` takes as a devDependency
  for types only; the subpath is removed with no re-export shim, in a minor
  changeset for `shell`, a breaking change before 1.0 (RFC-013 decision 134;
  [Packages](./packages.md)). The bridge gains the `controls` and `sound`
  capabilities and the messages of W-38, the rate bound, and the SDK version
  gate's check at `hello`, with the compiled protocol floor
  ([the game-owned HUD](../wrapper/the-game-owned-hud.md)); it still knows no
  round, and the Wrapper decides what needs the UI's state (the frame's `inert`,
  W-106's activation check). Key custody, the signer lock, the transcript state,
  the round, the pick use case, and the token keeper are internal: the UI gets
  use cases and read-only state, never a signing capability
  ([Packages](./packages.md)). The round is reached only through the session's
  use cases (decided with the session, 2026-10-17).
- **The launch code (W-1, W-1a).** `takeLaunchCode(location, history)` reads
  `location.hash` and `location.href` once, removes the fragment with
  `history.replaceState(null, "", <href without the fragment>)` whenever the URL
  has one, and returns the code sealed as a `LaunchCode`, or `undefined` when
  there is none: no fragment, an empty one, or more than 128 characters of the
  raw hash without its `#`, not decoded. The prefix is not checked, and the
  query string is never read. A `replaceState` that throws returns `undefined`,
  so a code still in the URL is never redeemed. The Wrapper calls it first,
  before any request. `discardLaunchCode(code)` forgets a code that will not be
  redeemed (the Wrapper refused its configuration or its framing, so no session
  opens): its text can no longer be read, and `undefined` is a no-op.
- **The session (W-1 to W-14, W-22 to W-24, W-37).** `openPlaySession(options)`
  builds the Play API transport from `playApiBaseUrl` and the Wrapper's `fetch`
  (play-client's `createTransport`, W-3, W-43) and resolves with a
  `SessionOpening`. Its options also carry the configuration's `gameOrigins` and
  the Wrapper's own origin (`ownOrigin`), copied at open: the session's
  `mountGame` checks D against these, never against a list the UI gives (W-37).
  D itself is the redeem answer's `gameOrigin`, fixed at open: no option can
  give it, and a redeem answer without one is `redeem-failed` (play-client
  refuses it), so no session opens without D:
  - `no-launch-code` when the code is `undefined` (nothing is sent);
    `redeem-failed` after a refused, lost, or unreadable redeem, which is sent
    once and never repeated (W-2); the code is forgotten after the redeem;
  - `other-tab` or `unsupported` when the page does not get the signer lock
    (W-14): the token is forgotten and nothing is read, refreshed, or signed;
  - `key-generation` when the action key, drawn at the open (W-9), cannot be
    drawn (Key custody, below): the Wrapper shows the session-ended state, which
    asks for a relaunch, and a relaunch draws again;
  - `open` with the `PlaySession`. A round's actions are signed under the domain
    its commitment was checked under (W-84): the configuration's
    `registryDomain` for a real round, the demo domain for a demo round. The
    token keeper holds the play token sealed and gives the transport its
    `Authorization` per attempt; it refreshes it at play-client's `refreshAtMs`
    over `tokenExpiresAt` and the redeem's `Date` offset, one refresh at a time,
    replacing the token only once the answer arrived; after a retryable failure
    (no answer, or a problem with `retryable: true`) it tries again after
    play-client's backoff while the old token is valid; a refusal that does not
    end the session leaves the old token in use until its deadline. The session
    ends (the key is destroyed, the token forgotten, and the end listeners are
    called once) on the deadline, on `SESSION_EXPIRED`, `SESSION_REVOKED`, or
    `UNAUTHENTICATED` to the refresh or to any other call, or on `end()`. No
    call is made only to keep the session alive (W-8). The `PlaySession`
    (frozen, `[redacted]`) gives:
  - `read()`: the Snapshot read (`SnapshotRead`), whose validated Snapshot, or
    the one a `ROUND_ACTIVE` problem embeds, is first observed by the current
    round (its checks) and sent to the game's bridge. When observing the read
    led to a newer Snapshot of the round (by `version`: the answer to the W-16
    resend the read caused), the answer is that Snapshot, and the game is sent
    it, never the read's older one. The read side lives in `session-reads.ts`;
  - `checkAgain()`: "check again" (W-35): the same as `read()`, for a move or
    cash-out not confirmed; it only reads and sends nothing;
  - `setPlayerSeed(text)`: the player's typed seed for the next bet (W-83): 1 to
    64 UTF-8 bytes of text, or `undefined` to clear it; `true` when set or
    cleared, `false` with nothing changed for any other value. Memory only,
    until the bet stores it with the round's evidence (W-85); never read back;
  - `onRoundFailed(listener)`: each time a round of this page enters the
    failed-round state (W-88), with a `RoundFailedEvent` that names the check as
    data and carries no secret; the Wrapper tells the operator channel and shows
    the round's verify link. A round is reported once, and a refused evidence
    write (`evidence`) is reported to no one;
  - `start(bet, grantId?)`: the round flow's start (with a `grantId`, a free-bet
    grant's id, the round is a free bet: `bet` must be the grant's stake and the
    body carries `grantId`, which the one resend repeats, W-22, W-36; without
    one the body has no such field and the round is paid from the balance; a
    `grantId` that is empty or only whitespace is `refused` with
    `invalid-input`, nothing sent, and any other value is the server's to judge:
    a grant that cannot be used is `FAILED_PRECONDITION`); the answer is the
    round's Snapshot, a typed error (a `ROUND_ACTIVE` round is shown but not
    held: nothing is signed in it), `rejected`, `network`, or `refused` with a
    `ShellErrorCode`. The bet carries the hash of the player's seed (W-83). One
    start or cash-out runs at a time: a `start` while another start or a
    cash-out is in flight is `refused` with `busy`; a `start` while the round
    the session holds is not over (the round's `over()`) and the latest Snapshot
    the session saw is of that round is `refused` with `round-exists`; a `start`
    after a round of the page entered the failed-round state (W-88) is `refused`
    with `round-failed`; a `start` that the evidence store cannot hold is
    `refused` with `evidence-full`, before anything is sent (W-85); and a bet
    answered with a Snapshot of the old rule set (`se.snapshot/1`) is `refused`
    with `old-rule-refused`, its seed dropped (W-82). Neither signs or sends a
    start it should not, so a late answer never replaces the held round. Once
    the game declared `overlap` and the bridge acknowledged a depth above 1
    (W-100), a manual `start` goes beside the rounds in flight instead, and
    beside another start still in flight (the one-start-at-a-time `busy` rule
    above is not applied to it): it is `refused` with `round-exists` only when
    the rounds in flight hold every place of the depth, or when it carries a
    `grantId` while any round is in flight, and with `busy` while a run of
    autoplay plays; a run of autoplay is refused `busy` while any round is in
    flight. The newest round is the last in bet order the page holds (a later
    bet not yet answered does not count; a later round that ended does), and a
    round that stopped being the newest never is again. Until the depth is fixed
    the page takes one place (at most one bet goes); fixed at 8, that bet's
    round is adopted as the first held round unless it already ended, and fixed
    at 1 the session goes on as today. A round with no commitment is given up
    and never signed as soon as it is both no longer the newest and past W-84's
    30 s wait, whichever comes later, and, after a failed check (W-88), so is
    every round in flight not yet signed. A book round whose receipt is accepted
    while its start's answer gives no result ends for the page at its receipt
    when it is not the newest, or once a newer bet's round is held, since no
    read can show it; it is released in bet order with no amount
    (`RoundState.endedAtReceipt`). With overlap, no read reaches the UI as an
    ended Snapshot of a held round before its result is released: `read()` and
    `checkAgain()` answer that round's latest copy that had not ended, and
    W-86's background read hands it to no listener. Each round is held by its
    id, and `depth()`, `inFlight()`, and `onRoundResult()` give the depth, the
    rounds in flight, and each round's result in bet order;
    `resultShown(roundId)` (additive) is the UI saying it showed a released
    result (or will show none): until then the record of a round whose result
    has not shown is kept open with the records of the rounds in flight (RFC-011
    section H), and the result holds its place of the depth (a bet past it is
    refused `round-exists`). The seed of a bet whose fate is unknown and a
    signed start with no receipt are never evicted either and count toward the
    store's caps: a bet is refused `evidence-full` when the store cannot make
    room for its record, the count cap or the byte cap passed with no record
    that may leave, or storage refuses the write. A read that shows the first
    held round over releases it whether or not a bridge is mounted; only the
    game's copy needs one. The depth is 1 (overlap off, failing safe) when the
    evidence store has no `setOpenRounds`, and after a failed check nothing is
    signed, also for a bet whose answer comes later. `full(free?)` (additive) is
    the shell's own count: `true` when a bet would be refused `round-exists` now
    (the rounds in flight, the ended rounds queued behind an earlier one, and
    the results not yet shown hold every place; with `free`, any round in
    flight), always `false` without overlap; the Bet control reads it and never
    counts on its own. `onDepth(listener)` (additive) tells the UI once, when
    the game's `hello` fixed the depth, so a bet sent before it finds the Bet
    control's rule read again with no read. A UI listener of `onDepth` or
    `onRoundResult` that throws is caught: it never stops the `rounds` message,
    a release, or another listener. A read that shows the round over, `idle`, or
    another round lets the next `start` through;
  - `grants()`: the player's usable free-bet grants (W-74), as
    `readonly FreeBetGrant[]`, in the order read (the server's: soonest
    `expiresAt`, then `grantId`). It reads the pages of `listGrants` through the
    session's transport and token (`play-client`'s `listGrants`, a read repeated
    as `getSnapshot` is) in turn, with `pageSize` 100 and each next page's
    `pageToken` the previous page's `nextPageToken`, until a page carries none
    or 10 pages are read (`MAX_GRANT_PAGES`, so at most 1000 grants; the shell
    then offers the grants it has and says nothing,
    [OQ-11](../wrapper.md#decided-questions)). The token is opaque: it is passed
    on unread, never logged, and kept only for the next request of the read. A
    grant id already read is kept once, at its first place. A page whose
    `nextPageToken` repeats the token just sent, or that adds no grant not
    already read, is a loop, not a page: the read ends with what it has. Each
    body is validated strictly (`grant-list.ts`): the document's `GrantList` and
    `PlayGrant` fields exactly, `grantId` a lowercase UUIDv7, `stake.value` base
    units (`parseBaseUnits`), `decimals` an integer from 0 to 77, `unit` the
    document's pattern, `formatted` 1 to 64 characters, `usesRemaining` and
    `usesTotal` integers from 1, `expiresAt` an RFC 3339 time with a zone, and
    `nextPageToken`, when present, 1 to 512 characters of well-formed text (a
    lone surrogate could not be sent); any other body is refused whole. A
    `FreeBetGrant` is
    `{ grantId, stake: { value, decimals, unit, formatted }, usesRemaining, usesTotal, expiresAt }`:
    the stake's `normalized` is dropped and no amount is a `number`. A read
    whose first page fails (no response, a typed error, an invalid body) and an
    ended or changed session (closed before the read, or during it, whichever
    page it was on: the session is asked before each page, and a closed one
    sends no further request) answer `[]` and send nothing when the session is
    closed (a failure that is not the Play API's rejects, and the Wrapper treats
    a rejection as no grants); a failure of a later page while the session
    stands (no response, a typed error, an invalid body) ends the read and
    answers the pages already read, the session's end being the first rule's and
    answering `[]`; it is not a start or a cash-out, so it is never refused
    `busy`, and it does not touch the round, the transcript, or the game. It
    signs nothing, logs nothing, and the list is advice: a start with one of its
    grants may still be refused `FAILED_PRECONDITION`;
  - `cashOut()`: the round's cash-out, on the player's request only; its answer
    is the round's latest Snapshot, or the call's new failure. A `cashOut` while
    a start or a cash-out is in flight is `refused` with `busy`, and nothing
    more is signed or sent. The answer of an action (a start, a read, a pick, or
    a cash-out) is the round's Snapshot, not the failure of a read on the way:
    the round's `lastError()` is its last failure and is never cleared, so an
    action compares it, by identity, with the one before it;
  - `round()`: `RoundState`, the read-only state of the current round: the bet
    the round's start sent (`bet`, its `AmountRequest`: base units as a decimal
    string and the unit, of a config or a book round alike; what the round
    staked, which the Wrapper words a result against on a round paid from the
    balance, W-31; #246), the `grantId` the start carried when the round is a
    free bet (absent otherwise; the marker from which the Wrapper words a result
    from its credit alone, W-31; #278, #280), the verdict (`checking` until the
    commitment is checked and the start accepted, `ready`, or `failed`, and,
    when `failed`, `seededFailure`: which check refused it, as data a UI labels,
    W-88, RFC-005), `seeded` (the round's `SeededState`: its stage, the
    commitment's deadline, the receipt's result, the engine's last answer to the
    start as data, and, once a Snapshot shows the round over, both parts of the
    player's seed, W-83; public values only), `over` (the round's `over()`), and
    `result` while a book round's result came from its start's answer and no
    Snapshot shows it over (`won` or `lost` from the payout, and the answer's
    payout; no balance; W-86), whether it is out of sync, whether a cash-out is
    offered (`cashOutOffered`: the round's gate and legality, with nothing
    signed), and, only while it holds, `unconfirmed` (`move` or `cash-out`): the
    round's `unconfirmed()`, the move or cash-out not confirmed (W-16, below);
    and `pending` (`move` or `cash-out`; RFC-004, 2026-10-30), the round's
    `pending()`, derived and read only: the round signer's pending move or
    cash-out (`RoundSigner.pending()`) while the signer's phase (`phase()`) is
    `open` or `adopted`, and absent otherwise: set from the signature (recorded
    before its send) until a Snapshot shows the action applied; absent once a
    final answer has held signing (`stale` after a 400 or 409, W-19, where the
    action stays pending inside the signer until a read shows it applied or out
    of sync), once the round is out of sync, failed, or over, and once the
    session has ended; kept beside `unconfirmed` after the lost resend; with no
    signature, key, or bytes
    ([A pick during an error or offline](../wrapper/the-single-screen.md#a-pick-during-an-error-or-offline));
  - `gameOrigin()` and `mountGame(options)`: the controller bridge for D with
    the session's pick use case, which answers the game and reports the answer's
    Snapshot through `onChange`, and the session's own `gameOrigins` and
    `ownOrigin` (the options, `GameMountOptions`, are only the frame, its
    message listener, the incompatible-game notice, the copy notice, and the
    `inset` capability's two hooks, `onCapabilities` and `insetBottom`, the
    `turbo` capability's `playSettings`, and the `reveal` capability's
    `onReveal`, told the round whose result the session's reveal hold holds, or
    `undefined` when it ends, on every change and before the read that carries
    the result reaches the UI; a list or an origin a caller adds is overridden,
    and the bridge's own `onRevealing` and `onRevealed` are the session's).
    `gameOrigin()` is D, unchecked (the bridge checks it at mount); an accepted
    `mountGame` also returns `gamePath`, the redeem answer's page path on D (`/`
    when the answer has none; W-37), and `layout(insetBottom)`, which sends a
    new band to a game that declared `inset` through the bridge's rules
    (RFC-005; nothing on a changed session's closed bridge), and
    `settings(playSettings)`, which sends the turbo setting to a game that
    declared `turbo` the same way (RFC-010); `mountGame` refuses `session-ended`
    once the session ended;
  - `previousRound()` (W-40a, #247; OQ-12 to OQ-18; **the backend's accepted
    design, in the vendored Play API document since the sync of `submitStart`;
    not built**): the redeem answer's `previousRound` as play-client read it (a
    frozen `roundId`, `status`, and `closeReason` and `payout` when present), or
    `undefined` when the answer had none or a malformed one (play-client drops
    it, and the open never fails because of it; OQ-16). It is fixed at the open,
    as D is: a pure read, no call, never refreshed, so its `status` is as of the
    launch and the Wrapper words it so; it is not taken from any Snapshot, and a
    session that ended still gives it. The shell keeps it in memory only, with
    nothing stored, logged, or sent (W-11, W-12), and adds no URL (`verifyPath`
    is checked by play-client and not passed on; the Wrapper builds the
    verify-page link from `roundId`, W-39, OQ-18). It is not part of
    `RoundState` and no round flow reads it;
  - **autoplay** (RFC-005, W-61; the run lives in the shell, decided
    2026-11-30):
    `autoplay({ count, bet, minIntervalMs, lossLimit?, winLimit?, stopOnWin?, strategy? })`
    begins a run of book rounds, or of config rounds (RFC-010 section D,
    ADR-027) (`autoplay-run.ts`, its bet rules `autoplay-bet.ts`, its limits
    `autoplay-net.ts`) and answers `{ ok: true }` or `{ ok: false, refusal }`
    with nothing sent: `invalid-request` (a count outside 1 to 1000 or an
    interval outside 0 to 600 000 ms, not whole, or a limit that is not a
    base-units decimal string above 0, or a `stopOnWin` that is not a boolean),
    `loss-limit` (the loss limit is below the bet, so no round could start),
    `strategy` (a config round's run without a `strategy`, a book round's run
    with one, or a `strategy` out of shape), `policy` (no Snapshot validated
    yet, or the latest Snapshot's autoplay policy does not allow the run: it
    states none, or it does not offer the count, asks a longer interval than the
    request's, or requires a loss limit the request lacks), `busy` (a run goes
    or a round is open; with overlap, any round in flight, W-100),
    `bet-not-offered`, `balance`, or `closed`. Each start is the session's own
    start use case (W-22: a fresh `idempotencyKey`, the signer lock, the single
    resend), its bet copied from the latest Snapshot's own `Amount` of that
    option. The run waits on the round the start's own answer names: a Snapshot
    read that lands while a start is in flight (the previous round's result,
    say) names nothing and arms nothing; each result arms one timer at most, and
    the next start is sent only after that round's `won` or `lost` was seen (or
    a book start's answer gave the result, W-86: the answer's payout is the one
    credited) and `minIntervalMs` passed on the session's clock (no floor above
    0: decided by the human, 2026-11-13). A start whose use case rejects stops
    the run (`error`) and is answered `refused` `use-case-failed`, the generic
    error. The run sees every answer the session gives (`read`, `checkAgain`,
    `start`, `cashOut`, a pick's) and stops before the next start on the stop
    rules of W-61 (`AutoplayStop`): `player`, `count`, `balance` (a `bigint`
    comparison), `bet-not-offered`, `error` (a typed error, a refusal, a failed
    start), `connection`, `rejected`, `round-ended` (ended other than `won` or
    `lost`, or back to `idle`), `incompatible` and `playback-failed` (the
    bridge's notices), `session-changed`, `session-ended` (also the session's
    end), `lock-lost`, `hidden`, `win` (`stopOnWin` and a round whose payout is
    above its bet, a `bigint` comparison; a round that only pays its bet back
    goes on), `not-legal` (a config run's move or cash-out not legal at that
    step: nothing is signed for it and the round waits for the player), `policy`
    (a later Snapshot's policy no longer allows the running run: removed, the
    count no longer offered, a longer interval, or a loss limit required that
    the run lacks; the round in flight finishes, and restoring the policy
    resumes nothing), and the player's limits (W-61): the run keeps its net, the
    sum of its rounds' payouts less the sum of their bets, as a `bigint` in base
    units from the Snapshots' own `Amount`s (a result without a `payout` credits
    0; a payout in another currency stops the run, `error`), and before each
    next start stops `win-limit` when the net is at or above `winLimit` (the net
    profit, never one round's payout) and `loss-limit` when `-net` plus the next
    bet would exceed `lossLimit` (never an overshoot; reaching the limit exactly
    is allowed). The net and the limits live with the run in memory and are
    never logged. A bet that does not parse never counts as 0: the run stops
    (`error`) rather than go on. The limits are a control the player's own
    browser applies; the Play API does not change and the server does not
    enforce them. The policy's `requireLossLimit` makes the Wrapper and the
    shell ask for a limit (the shell refuses a run without one, `policy`); it is
    not a server-side compliance control. The run credits a round's result to
    its net at most once per start and checks the limits at once after crediting
    it, not at the next timer. **A config run** (`AutoplayStrategy`,
    `{ option, cashOutStep }`, exported from the index): `option` is
    `AutoplayOption`, `{ kind: "fixed", option }` (the option's index, a whole
    number from 0) or `{ kind: "random" }`, drawn uniformly by rejection
    sampling from the step's legal options with the session's `seedRandom`
    (W-83's source, the platform's by default); `cashOutStep` is a whole number
    from 1 compared with the Snapshot's `step` (past the last step, the run
    plays every step and the last surviving move wins). Each move and the
    cash-out go through the round's own pick and cash-out, so W-23's legality
    and W-15's refusal of a step already signed apply; one at a time, never
    twice at a step; their answers reach `onChange` with the source `autoplay`.
    A refusal of `busy` or `not_active` makes the run wait for the next read;
    any other stops it (`error`). While a run goes the game's pick is refused
    `busy` (W-61, "Config rounds"). **`autoplayPolicyOf(snapshot?)`** answers
    the operator's policy, `{ counts, minIntervalMs, requireLossLimit }`
    (`AutoplayPolicy`, frozen, no member an amount of money), read only from a
    validated Snapshot's `context.autoplay` (`se.snapshot/2`; the backend's
    operator autoplay policy, ADR-072, by name only); it is `undefined`, and
    autoplay off (fail closed), with no Snapshot, a Snapshot of another schema,
    one without the field, and counts that are not strictly ascending (a promise
    the schema cannot state). The shell's `autoplay()` and its run read it from
    the latest Snapshot, and the Wrapper calls the same function for its
    segment, counts, interval, and loss-limit requirement.
    `stopAutoplay(reason)` takes the stops only the page sees (`player`,
    `hidden`; the round in flight finishes); `autoplayState()` is `idle`,
    `running` with the count and the starts `left`, or `stopped` with the reason
    and the starts sent; `onAutoplay` reports each change. Its starts' answers
    reach the UI through `onChange`, marked with the source `autoplay`
    (`ChangeSource`; a pick's answer is `pick`, and the shell's own read after a
    book round's early result is `read`, W-86), so the UI moves no focus for
    them, also for the answer that stopped the run (W-61). While a run goes
    `start` answers `refused` `busy`. The run lives in memory; nothing is
    stored, logged, or sent but the starts, and in a config run its moves and
    cash-outs;
  - **the wallet delegation** (W-62 to W-71, slice S5; below): `delegation()` is
    the read-only `DelegationState`; `delegationOffer()` answers whether the
    shell offers the menu item (W-64's first two conditions) and, when it does,
    the chosen notice (`DelegationNotice`: `id`, `text`, `status`);
    `beginDelegation(handle)` takes the window handle `window.open` returned (or
    `null`) and answers `DelegationBegin` (`started`, or `refused` with `busy`,
    `not-offered`, or `session-ended`); `receiveDelegation(event)` takes the
    `message` events the Wrapper routes from that handle; `dropDelegation()` is
    "Continue without" (W-71); `onDelegation` reports each change. While the
    state is `refused`, or a "Sign again" attempt begun from it is open (W-71),
    `start` answers `refused` with the `ShellErrorCode` `delegation-refused`
    (listed under Errors, below), as it answers `refused` with `round-exists`,
    and sends nothing;
  - `onChange` (each answer outside a call with its `ChangeSource`), `onEnd`,
    `ended()`, and `end()`. Every answer is a validated Snapshot, a validated
    typed error, or a closed code: no key, token, launch code, signature, or
    transcript. The session logs nothing.
- **Whether a round is over (W-35, W-39).**
  `isRoundOver({ status, closeReason })` is the kit's one check from a Snapshot:
  `won`, `lost`, and `canceled`, with or without a `closeReason` (`canceled` is
  final in the Snapshot contract as vendored;
  [how the kit gets its contracts](./how-the-kit-gets-its-contracts.md), rule
  4). The transcript state's `closed` reading and the Wrapper's polling and
  rendering read it. The round's `over()` is `isRoundOver` of its latest
  Snapshot, or true once a book start's answer passed `validateStartResult`
  (W-86): the next bet does not wait for the Snapshot read. `isRoundOver` stays
  a check of a Snapshot alone; `over()` is the shell's own. The shell owns that
  read: it repeats it with W-35's backoff until a `won` or `lost` Snapshot of
  the round, for W-87's checks, and stops on a typed error or the end of the
  session; the Wrapper's poll is not started for it. Its answers reach the UI
  through `onChange` with the source `read`, and a run of autoplay sees them as
  it sees the session's reads. Once another round is the session's it makes no
  further read; a read already in flight is checked by the round alone (not
  shown to the open-round guard or the game) and reaches the UI only when it
  shows the round over. A result after the start was answered (a late
  commitment) is told at once as a `read` of the round's latest Snapshot.
- **The Snapshot reader (W-28, W-42, W-43).** `createSnapshotReader` takes the
  Play API transport and the play token's `Authorization` (and, optionally, a
  `stop` predicate the grants read asks before each page: `true` ends it with no
  further request and answers `[]`, the session's own end or change, which the
  token alone does not show) and returns `read()`, `latest()`, and `grants()`.
  `read()` calls `getSnapshot` and resolves with one of: `snapshot` (the body
  passed the `snapshot` validator and `checkSnapshotBounds`), `problem` (a
  problem body that passed the `PlayProblem` validator and
  `checkPlayProblemBounds`, a `ROUND_ACTIVE` one with its embedded Snapshot
  validated and bounded too), `rejected` (a body that did not validate, or that
  a bound of the snapshot package's Bounds refuses, or a response the client
  could not read; a bounded-out body is a malformed response, with no issue
  kept). Every Snapshot a round flow takes from a Play API answer takes the same
  two steps, and a bound's refusal is `snapshot-rejected` there, or `network`
  (no response). `latest()` is the last Snapshot a read validated. What it
  returns is data: no key, no token (the reader never calls the `Authorization`
  itself; the transport does, per attempt), and no signing capability. The
  reader is frozen and prints `[redacted]`, and it logs nothing. Only the shell
  or the Wrapper's composition root, which owns the session, builds a reader
  (decided in human review, 2026-10-17): only the reader object reaches the UI,
  never its options, the transport, or the `Authorization`.
- **Redacting types (W-4).** Everything that holds a secret, or a closure over
  the key, prints `[redacted]` under `String()`, `JSON.stringify`, template
  literals, `Symbol.toPrimitive`, and Node's inspect hook
  (`Symbol.for("nodejs.util.inspect.custom")`). The four hooks sit on a shared,
  frozen prototype, so the object has no own property a walk or a
  `structuredClone` could copy. A play token or launch code is a sealed `Secret`
  whose text is kept in a module-private `WeakMap`: only the shell's own
  `revealSecret` reads it, and `disposeSecret` forgets it. The key is never
  text: it stays in the closure of the `signing` signer the session holds.
- **The logger (W-4, W-41, the Wrapper's Observability).** `createLogger(sink)`
  has `warn` and `error` only (the Wrapper's console shows `warn` and above). A
  line is a fixed event name and a closed set of fields: `method`, `path`,
  `status`, `requestId`, `code`, and a `cause`, of which only the `name` and a
  string `code` are kept (never a message or a stack). Every value is checked at
  run time: an event that is not a fixed lowercase name, a method that is not
  capital letters, a path that is not absolute or holds a space, `?`, or `#`, a
  status that is not an integer from 100 to 599, and a `requestId`, `code`, or
  name that is not a short token print as `[redacted]`; any other field is
  dropped. A sealed secret prints as `[redacted]`, but a secret given as plain
  text in a well-formed field cannot be recognized: the protection is that only
  the shell supplies the fields and it never passes secret text. The sink
  receives a frozen plain record; a sink that throws is ignored. The shell
  itself logs nothing yet.
- **Errors.** `ShellError` has a stable `code` (`lock-not-held`,
  `session-ended`, `invalid-input`, `key-generation`, `round-exists`,
  `equivocation`, `round-stopped`, `snapshot-rejected`, `use-case-failed`,
  `delegation-refused`, `evidence-full`, `old-rule-refused`, `round-failed`) and
  a fixed message per code that never carries an input value (W-41).
- **The session configuration (W-84, the Wrapper's Configuration).**
  `validateSessionConfig(document)` reads the part of the parsed environment
  configuration the session needs: `environment` (`production`, `preview`, or
  `local`), `runtimeSigner`, `registryDomain`, and the optional
  `drawRegistryDomain` (W-75) and `demoSigner` (ADR-021), and returns the frozen
  `SessionConfig` or every issue found (`invalid-environment`, `invalid-signer`,
  also at `demoSigner`, `invalid-domain`). `checkCommitment` chooses the signer
  and the registry domain by the Snapshot's `context.mode`: `"demo"` pins
  `demoSigner` and the demo domain derived from it (`chainId` `0x44454D4F`, the
  signer as `verifyingContract`), anything else the engine's `runtimeSigner` and
  the game kind's registry domain; a demo round with no `demoSigner` is refused
  as `signer`. The checked commitment carries its signer, which the receipt is
  checked against; a kept book start is resent under the first of the two pins
  its commitment verifies under. It is the only trust anchor of the commitment
  check (OQ-7): a value a response carries is compared with it, never used in
  its place. The shell reads no chain: no RPC transport, no entropy source, no
  quorum, and no lag margin exist (W-26, W-26a, and W-26b are withdrawn).
- **The game bridge (W-37, W-38, W-23's pre-check).**
  `createControllerBridge(options)` takes the game origin D, the configuration's
  `gameOrigins` and `environment`, the Wrapper's own origin, the game frame's
  window (only its `postMessage`), a `listen` function that subscribes to the
  page's `message` events and returns the unsubscribe, the pick use case, and
  `onIncompatible`, and optionally `onCopy`, `onCapabilities` (called once,
  right after the first valid compatible `hello`, with its capabilities, an
  empty list when it declared none), `insetBottom` (the first `layout` value;
  RFC-005), `playSettings` (the first `settings` value, turbo off without it;
  RFC-010), `depth` (the depth `rounds` carries, 1 without it; W-100), and
  `presented` (whether the session already has its first validated Snapshot, for
  the `rounds` due at the `hello`; W-100), and `onRounds` (called once `rounds`
  went, or a depth the schema refuses sent nothing: the session gives the game
  then the copies the fixed depth made due, so none goes before `rounds`;
  W-100), and `onRevealing` and `onRevealed` (the `reveal` capability, W-38,
  ADR-019: a reveal of a round's result begins when the bridge sends a `reveal`
  game a `won`, `lost`, or `canceled` Snapshot with a `roundId`, once per round
  and never for the Snapshot that answers the `hello`; several may run at once;
  each ends on the game's `revealed` naming its round or naming none, `close()`,
  the game found not compatible, or, for a game that did not declare `overlap`,
  a Snapshot of another round sent). It touches no global. It returns
  `{ ok: false, refusal }` without listening when D or the Wrapper's origin is
  not a serialized origin as `event.origin` gives it (a malformed host, a port
  above 65535, or an explicit default port included; `invalid-origin`), D is the
  Wrapper's origin (`same-origin`), D's host shares its comparison key (its last
  two labels; an IP literal or a single label is its own key) with the Wrapper's
  (`same-site`, W-37's registrable-domain rule without a public suffix list,
  ADR-007), except two loopback hosts when `environment` is `local`, or D is not
  on the allow-list (`origin-not-allowed`). The session gives the bridge the
  `environment` of the configuration it was opened with, beside the allow-list
  and its own origin; the UI's mount cannot. Otherwise it returns
  `{ ok: true, bridge }`: `sendSnapshot` takes a validated Snapshot (ignored
  when its `version` is below the latest given; its type is unchanged by W-38's
  hold (RFC-004, decided 2026-10-30), which is the session's: one rule,
  `game-hold.ts`'s `givenToGame`, gives `sendSnapshot` an `active` Snapshot only
  when its round is the session's current round with the verdict `ready` and not
  out of sync, evaluated after the round observed it, in `session-reads.ts`'s
  `show` and `session-play.ts`'s `mountGame` (its `atMount`); every other
  Snapshot is given as before), `state()` is `awaiting-hello`, `ready`,
  `incompatible`, or `closed`, `layout(insetBottom)` sends `layout` to a game
  whose accepted `hello` declared `inset` (`controller-layout.ts`: only once
  acknowledged, only on a change, rounded up, a value not finite or below 0
  ignored; never before the `hello`, to an incompatible game, or once closed;
  the acknowledgement is sent right after the `hello` is accepted, after the
  `snapshot` due then), `settings(playSettings)` sends `settings` to a game
  whose accepted `hello` declared `turbo` (`controller-settings.ts`: exactly
  `turbo`, only once acknowledged, only on a change, a `turbo` that is not a
  boolean ignored; the same never-cases as `layout`; the acknowledgement is sent
  right after the `hello` is accepted, after the `snapshot` and the `layout` due
  then; the types `PlaySettings` and `SettingsMessage`, in `play-settings.ts`
  and `controller-protocol.ts` (whose vocabulary, the schema name, the
  presentations, the statuses, and the closed capability list, is in
  `controller-vocabulary.ts`, re-exported there), and the runtime value
  `DEFAULT_PLAY_SETTINGS`, the frozen `{ turbo: false }` sent when no
  `playSettings` is given, in `play-settings.ts` and on the main entry only),
  `presented()` (W-100, additive) is the session saying it validated its first
  Snapshot, given to the game or not: `rounds` goes once to a game whose
  accepted `hello` declared `overlap`, as soon as both came (at the `hello`,
  after the `snapshot`, `layout`, and `settings` due then; a `snapshot` message
  given says so too), and `close()` unsubscribes. The per-round `version` rule
  of an `overlap` game remembers the latest 16 rounds given (`ROUNDS_KEPT`, two
  of the deepest depth's worth). The `hello`'s optional `capabilities` is a
  non-empty list, with no repeats, from a closed list (`inset`, `turbo`,
  `overlap`, and `reveal`); an unknown one fails the `hello`. A `revealed`
  (exactly `schema` and `type`, with or without a lowercase UUIDv7 `roundId`;
  `RevealedMessage`) counts only from a game that declared `reveal`: with a
  `roundId`, for that round if it is being revealed; without one, for every
  round being revealed (the bridge's side is `controller-reveal.ts`). **The
  reveal hold** (`reveal-hold.ts`, `createRevealHold`) is the session's, made by
  its game mounting (`session-mount.ts`) on its clock: it holds each round the
  bridge says is being revealed, several at once, each until the bridge's
  `onRevealed` for it, the bridge's close, or its own deadline
  (`REVEAL_HOLD_CAP_MS`, 10 000 ms from its hold, on the main entry); it tells
  the mount's `onReveal` the held rounds, in the order their holds began, on
  each change (an empty list when none is held; one call for a release of every
  round), and gives autoplay `afterReveal`, which runs the next start once the
  reveal of the run's own round ended (`autoplay-wait.ts`: the interval, then
  the reveal): at once for a game that declared no `reveal` (the mounting tells
  the hold from the accepted `hello`'s capabilities) or a reveal that already
  ended; otherwise at its end, or, while it has not begun (the read that sends
  the game the result lands later), at the deadline from the wait; another
  round's hold neither ends nor starts it. A closed bridge or an incompatible
  game ends every hold and every wait. It holds nothing of the round's checks, a
  place of the depth, or money (W-101). A message counts only when its `source`
  is the frame and its `origin` is D; the parser reads only own data properties
  of a plain object, so no game code runs. The rules of the message set, the
  allow-list, and the order of the pick checks are in
  [W-38](../wrapper/the-game-iframe-and-the-controller-boundary.md). The game's
  copy of a Snapshot is built field by field from the allow-list, never by
  removing fields. It posts only with `targetOrigin = D` (a frame that throws on
  `postMessage` is ignored). The pick use case takes the pick and resolves with
  `{ accepted: true }` or `{ accepted: false, reason }`: it holds the round and
  the signing, so the bridge never sees a signed action, a key, or a token; one
  that throws or rejects answers `not_active`. The bridge's pre-check is an
  early filter only (a second pick for the same step can pass it once the first
  settles, before the answering Snapshot arrives, and a test shows it); the use
  case is the gate and MUST re-check W-23 against the shell's own latest
  validated Snapshot and refuse a step it has already signed (W-15). The bridge
  logs nothing.
- **A stale read of the round (W-29; decided by the human, 2026-10-28, #146).**
  A Snapshot of the round the shell holds whose `version` is lower than the
  round's latest is ignored (`isStale`, `snapshot-reading.ts`) before the
  round's tracking, its verification, and its transcript state see it, in
  `seeded-round.ts`. An equal `version` is read. W-16's resend keeps its own
  rule. An action whose own answer was a stale read (`SessionRound.staleRead`,
  which names only the last Snapshot observed, compared with the one before the
  action) answers the UI with it, so the Wrapper drops it and reads again
  (W-35). So a stale read never moves `latest()` back, sends the verdict back to
  `checking`, desynchronizes the transcript (W-19), reopens an ended round
  (`round-exists`), or reaches the game's copy at the mount.
- **Book playback in the shell (W-50 to W-56, #146; built).** A round whose
  first Snapshot is `playback` is a book round (`kind: "book"` in the round's
  `seeded` state): its signer is never opened, so nothing is signed for it but
  the player-seed start (W-86), a pick or a cash-out is refused `not_legal` with
  no request, and its verdict follows the commitment, receipt, and reveal checks
  like a config round's (W-84 to W-88). The shell keeps no evidence of a book
  round's Snapshots beyond W-85's closed list. The Wrapper's "changed round"
  (W-52's consistency of `randomnessProof`) is withdrawn with the block rule
  set. Snapshot passes the session's W-53 guard (`session-presentation.ts`)
  before the round's rules; the first one it refuses closes the game's bridge,
  and every use case then answers `{ kind: "session-changed" }` with nothing
  read, started, signed, or forwarded; the guard keeps the four fields' first
  and changed values, and nothing else. The shell validates every Snapshot (a
  read, an action's answer, a `ROUND_ACTIVE` problem's embedded one) with the
  `snapshot` validator, which refuses a book round at `active`, `resolving`, or
  `canceled` as the vendored schema does, first at `/status` (`/snapshot/status`
  in a problem); the shell has no status rule of its own for a book round. The
  bridge builds each Snapshot's copy when it is given it (before the `hello`
  too): a `playback` copy that fails closed is neither kept nor sent, the game
  keeps the last copy it was sent (sent at the `hello` if none was yet), and the
  optional `onCopy(copied)` option tells the Wrapper `false`, then `true` once a
  later copy is built.
- **The operator channel (W-49b to W-49d, ADR-006).**
  `createOperatorChannel({ parent })` takes the operator page's window (only its
  `postMessage`) and touches no global; the Wrapper routes the page's `message`
  events whose `source` is the parent to its `receive`. Until `check` it records
  the first well-formed `hello` from the parent, with its origin, and answers
  nothing. `check({ operatorOrigins, ancestorOrigins, clock, timeoutMs? })`,
  called once the configuration is validated, resolves with `{ ok: true }` (the
  operator origin is fixed inside the channel, where `welcome` goes; no outcome
  carries it, and nothing picks a rule by it: autoplay's policy is the
  Snapshot's, W-61) or `{ ok: false, reason }`: a recorded `hello` is checked at
  once (its origin on `operatorOrigins` and equal to `ancestorOrigins[0]` where
  that list exists: accepted; any other: `operator-not-allowed`, final);
  otherwise, where `ancestorOrigins` holds exactly one entry on
  `operatorOrigins`, that entry proves the parent's origin and is accepted at
  once with no `hello` (ADR-011; the caller refuses a nested page first);
  otherwise the first valid `hello` after it is accepted, and with none within
  `timeoutMs` (`HANDSHAKE_TIMEOUT_MS`, 10 s, on the injected clock) it is
  `handshake-timeout`, final. Accepting fixes the operator origin and posts
  `welcome` to it; a later valid `hello` from that origin and the parent gets
  `welcome` again; every other message is ignored and never answered.
  `resize(height)` posts `{ schema, type: "resize", height }` only once open,
  only to the fixed origin, with the height rounded up and bounded to 1 to
  `MAX_RESIZE_HEIGHT` (16384), and never the same value twice in a row. A
  `hello` is read only through the own data properties of a plain object with
  exactly `schema: "se.operator/1"` and `type: "hello"`. It holds no key, no
  token, and no launch code, and logs nothing; the Wrapper logs the refusal
  (`embedding.refused`). `state()` is `recording`, `waiting`, `open`, or
  `refused`.
- **The wallet delegation (W-62 to W-71, slice S5;
  [The wallet delegation](../wrapper/the-wallet-delegation.md)).** The session's
  delegation use case (`session-delegation.ts`) and the Wrapper's side of
  `se.delegation/1` (`delegation-channel.ts`, which, like the operator channel,
  touches no global: it is given the window handle, the configured
  `signingPageOrigin`, and the session's clock).
  - **Its inputs, fixed at open.** `PlaySessionOptions` gains
    `signingPageOrigin` and `acceptPendingNotices`, copied from the validated
    configuration at open, never from a later call. The shell relies on that
    validation and does not check the two again: the configuration's validator
    (S6) refuses `acceptPendingNotices: true` with `environment: "production"`
    (`pending-notices-in-production`, W-63), so the shell has no production
    guard of its own. The notices are read from `contracts`' runtime entry
    (`keyDelegationNotices`) through `signing`'s `readKeyDelegationNotices`,
    once, at the open, and the notice is chosen by W-63 (the last `approved`;
    else, with `acceptPendingNotices`, the last `pending`; never `retired`). A
    list the reader refuses offers nothing (fail closed). `shell` takes
    `contracts`' runtime entry for this alone ([Packages](./packages.md)). The
    redeem's `sessionId` and `sessionExpiresAt` give the request's `sessionId`
    and `expiry`: `sessionExpiresAt`, an RFC 3339 date-time (the Play API
    document's `date-time`, which does not exclude fractional seconds), is read
    with `play-client`'s `parseDeadline` as milliseconds since the epoch (the
    server's instant, never corrected by the clock offset), divided by 1000 and
    floored (`Math.floor(parseDeadline(sessionExpiresAt) / 1000)`), so
    fractional seconds are dropped; it must be a safe integer of at least 1,
    else nothing is offered.
  - **The offer.** `delegationOffer()` is `offered` with the notice only when a
    notice was chosen, `signingPageOrigin` is set, the session is open, the
    state is `offered`, `declined`, `failed`, or `refused` (so "Sign again" can
    begin), the latest Snapshot the session read is not `playback`, and a
    `start` would not be refused `round-exists` (no round held, or the held one
    over); otherwise `not-offered` with the first failing reason (`no-notice`,
    `not-configured`, `ended`, `in-progress` while `signing` or `registered`,
    `book`, `round-open`; `not-configured` also when the redeem's `sessionId` or
    `sessionExpiresAt` cannot form a request). The pointer and hover conditions
    are the Wrapper's.
  - **`begin`.** Refused (`busy`) while the state is `signing`, and
    (`not-offered`) when the offer is not `offered`; a refused `begin` closes
    the handle it was given (never the one already open) and posts nothing to
    it; then, with `null`, the state is `failed` `blocked` and nothing else
    happens; with a handle, the state is `signing`, the 10 s wait for `ready`
    starts on the session's clock, and the handle's `closed` is read every 500
    ms. The first valid `ready` (W-67's source, origin, and schema checks) is
    answered with the one `request`, posted to the handle with `targetOrigin`
    `signingPageOrigin`; later `ready` messages are ignored. A valid `result` or
    `failed` after the request ends the wait: the shell closes the window (the
    fallback: the page has already closed itself, SP-9), stops polling, and, for
    a `result`, checks it (W-68: `recoverKeyDelegation` over the `KeyDelegation`
    it asked for, then `sameHex` with `wallet`) and registers it or sets
    `failed` `wallet-mismatch`; for a `failed`, sets `failed` with its reason.
    `closed` before an answer is `declined`, at the read after the first one
    that saw it, so an answer queued behind the page's own close still counts
    (W-66; decided by the human, 2026-11-21); no `ready` in 10 s is `failed`
    `no-ready` with the window closed; the session's end while `signing` closes
    the window and is `failed` `session-ended`. A message on this route that
    fails W-67's rules is ignored and never answered.
  - **The registered delegation** is
    `{ wallet, expiry, noticeHash, signature }`, `wallet` and `signature` in
    lowercase hex, `signature` the canonical form `recoverKeyDelegation`
    returned; it lives in the session's closure, is never returned to the UI but
    for `wallet` (W-64's line), and is forgotten at the session's end, by
    `dropDelegation()`, and when a new registration replaces it. A state of
    `registered` or `refused` reads `offered` once its delegation is forgotten
    (by `dropDelegation()` or the session's end).
  - **The starts.** The start flow takes the registered delegation, if any, when
    it builds the start's body, so the body's `keyDelegation` is fixed with the
    body and W-22's resend repeats it (W-70). A book session never registers one
    (`begin` answers `not-offered` while the latest Snapshot is `playback`). A
    start answered 422 with one of the three `KEY_DELEGATION_*` codes (a typed
    error that passed validation, W-42), when it carried a delegation, sets the
    state to `refused` with the code, the delegation kept (W-71); another
    refusal, the same code on another status included, changes nothing in the
    delegation. From `refused`, a new `begin` that ends `declined` or `failed`
    returns the state to `refused` with the kept delegation (after reporting the
    attempt's outcome through `onDelegation`), and one that registers replaces
    it. While that attempt is open (`signing`, begun from `refused`), `start` is
    still refused `delegation-refused` and sends nothing (decided 2026-11-20);
    "Continue without" during it releases the starts.
  - **It logs nothing**, and no error or state carries the signature, the
    session id, or the expiry; only `registered` carries `wallet` (W-73).
- **Key custody (W-9 to W-13).** A session generates its action key with
  `signing`'s `createSigner` at its open, once it holds the signer lock (W-9,
  slice S5; before S5 it was drawn on the first need), from the injected random
  source (the platform's `crypto.getRandomValues` by default): 32 bytes, redrawn
  while zero or not below the curve order, refused with `key-generation` after
  16 invalid draws: the opening then resolves with a fourth outcome,
  `key-generation`, the lock is released, the token forgotten, and nothing is
  read or signed; the Wrapper shows the session-ended state, which asks for a
  relaunch, and a relaunch draws again. A page that did not get the lock draws
  no key. The session exposes the address and the round states, never the key or
  a function that signs a digest; it is frozen and prints `[redacted]`. Its end
  zeroes the key bytes (best effort), releases the lock, and refuses every later
  signature with `session-ended`; the signed actions stay readable for the
  player-started export (W-27). Nothing is written to storage, a cookie, a URL,
  or a global but the player-seeded start's evidence, the closed list of W-85
  (the named exception of ADR-015, decision 2); the key and the token never are.
- **The signer lock (W-14).** The session requests `se:signer:<sessionId>` once
  through the injected `navigator.locks` (exclusive, `ifAvailable: true`) and
  holds it until the session ends. The session id must be 1 to 256 printable
  ASCII characters. Its state is `signing` (held), `held-elsewhere` (the "open
  in another tab" state), `unsupported` (no lock manager, or a `request` that
  throws, rejects, or settles without answering: fail closed), `lost` (the
  platform ended the hold, for example a steal), or `ended`. A lock manager
  whose `request` never settles and never answers leaves the session's opening
  pending; the platform's API with `ifAvailable: true` always answers. Every use
  of the key, the first key generation included, checks the state first: a page
  that is not `signing` gets `lock-not-held` and draws no key. A page that did
  not get the lock does not ask again.
- **The transcript state (W-15 to W-19).** One per round, opened with the
  Snapshot `roundId` (UUIDv7 text), the `bytes32` round id, and the settled
  `T_0`; a second open of one round is `round-exists`. `T_0`'s type is
  `SettledInitial`, which only the commitment check makes (W-84), so the state
  cannot be opened with an unchecked value (W-22, W-84). It sits on `signing`'s
  `createTranscript` and adds:
  - **Recorded before it is sent (W-15, W-16).** `sign` (a move or a cash-out)
    returns the signed action (message, struct hash, digest, signature, and an
    idempotency key drawn from the injected `randomUUID` before the signature)
    only after it is recorded as pending. While it is pending, the same request
    returns the same object (the same bytes and key) for a resend, and any other
    request is `equivocation`. A call that re-enters `sign` from an injected
    function (the key source, the signer) is `equivocation` too, so a pending
    action keeps one idempotency key. The shell signs no cancel (W-25 is
    withdrawn).
  - **`T` advances only on an applied Snapshot (W-18).** `observe` takes a
    validated Snapshot and returns what it shows: `other-round` (another round,
    or `idle`: nothing changes), `applied` (the pending move: `T` advances to
    its struct hash), `not-applied`, `closed` (`won`, `lost`, or `canceled`: the
    round takes no more signatures), or `out-of-sync` (progress the shell did
    not sign: it stops).
  - **A refused move or cash-out (W-19).** After a 409 `STALE_ACTION` (another
    action at an accepted sequence, or a wrong `sequence` or `previous`) or a
    400 `INVALID_ARGUMENT`, `stale` holds all signing for the round, the resend
    included, until the next Snapshot of the round decides (a `resolving` one
    decides nothing): when it shows the shell's own pending action applied, the
    outcome is adopted (`T` advances to it, the phase is `adopted`) and the
    round signs again from the next sequence; when it does not, the round is out
    of sync for good. Nothing is ever signed again at the refused sequence, and
    `previous` is never guessed. A terminal Snapshot closes it.
  - **Failed verification (W-88).** `fail` stops every new signature for the
    round and every resend, for good (the phase is `failed`); it is a no-op on a
    round already closed or out of sync. `resendable` gives the pending move or
    cash-out a W-16 resend may send again in the `open` and `adopted` phases,
    never while `stale`.
- **The round (W-16, W-19, W-22 to W-24, W-82 to W-88).** The session's `start`
  (`session-play.ts`, `seeded-bet.ts`) sends the bet with a fresh idempotency
  key, the bet (validated as an `AmountRequest`), the action key's address, the
  hash of the player's seed (W-83), and the registered delegation's
  `keyDelegation` when there is one (W-70); a page without the signer lock is
  `lock-not-held` before anything is sent, and an answer that is not a valid
  Snapshot of a round is `snapshot-rejected`. The bet is not signed. A bet whose
  round may exist (`startMayBeStored`: no response, a 503 `UNAVAILABLE` whatever
  its `retryable`, a bare 503, or a 500 `INTERNAL`, or a 200 that is no round to
  take in) is never sent again: the shell polls the Snapshot and continues from
  the round whose commitment carries the bet's seed hash (W-84), and drops the
  seed only when a poll reads `idle`. Any other failure is thrown with one send
  (W-22; the single resend decided on 2026-10-19 belonged to the `block` start
  and is withdrawn). The round (`seeded-round.ts`) then reads every validated
  Snapshot of its round (`observe`, or `refresh` through `getSnapshot`) into its
  verdict and runs the steps of the player-seed rule set
  ([below](#the-player-seed-rule-set)); a config round opens its transcript
  state only once the commitment passed, with the `T_0` that check made (W-84),
  and the page holds the lock.
  - **Move (W-20, W-23).** `pick` refuses a malformed pick (`invalid`), any pick
    while an action of the round is in flight or pending (`busy`), any pick
    unless the verdict is `ready`, the transcript state is `open` or `adopted`,
    and the page holds the lock (`not_active`), and otherwise checks it against
    the shell's own latest validated Snapshot: `active` (else `not_active`), a
    steps round whose `step` equals the moves the shell has seen applied, the
    step picked being the one at that position (`config.steps[step].index`), and
    the option below its `optionCount` (else `not_legal`). A step the shell has
    already signed a move for is `not_legal`, even when an older Snapshot shows
    it again. The path is the node ids of the steps survived, then the one
    played, the text `pick row <len(path) - 1> tile <option>` (`signing`'s
    `actionGrammar`). A refusal signs nothing; `accepted` means signed and sent
    at least once.
  - **Cash-out (W-24).** `cashOut` refuses as `pick` does, and needs at least
    one step survived and one left (Coin Flip, one step, never cashes out). Its
    path is the node ids survived, its text `cash out`.
  - **Sending (W-16).** The `typedData` of a move or a cash-out is `signing`'s
    `encodeTypedData` of the message's kind, text, path, sequence, and
    `previous` (the canonical encoding of `ActionTypedData`, pinned by the
    vendored `typed-data/` vectors), in base64, 1 to 4096 characters (else
    `invalid-input`, nothing signed). The encoding is the round's own: no
    options type carries an encoder. A test passes another one only as the
    separate test-hooks argument of the internal constructor (`FlowTestHooks`:
    `createRoundDelivery`; the fail-closed tests pass one that changes the
    message), and the session passes none (decided in review of the round flows,
    2026-10-17). The typed data is encoded before the signature (an encoding
    that fails leaves nothing signed), the action is recorded with its body
    (key, round id, typed data, signature), then sent on its own route
    (`continue` or `cashOut`). The transport repeats a lost response or a
    retryable problem with the same bytes; `resend` sends the recorded body
    again later, in the phases `resendable` allows. Any other failure leaves the
    action pending.
  - **The lost action's one resend (W-16; decided in human review,
    2026-10-18).** The delivery keeps the move or cash-out whose last send had
    an unknown outcome (`lost`, `isUnknownOutcome`: no response, or a 503 not
    marked `retryable: false` after the transport's own retries, a 503 with no
    problem body included; a 503 marked `retryable: false` is not lost, as W-42
    reads `retryable`, and is never resent, nor is a 500 `INTERNAL`, though the
    Play API document since the contract's source says resending the same
    request after either is safe: the kit stays more conservative and the reads
    decide; decided in human review, 2026-10-19) until a send of it is answered.
    When the flow then observes a read of the round, the newest it has read by
    `version` (a late, older read decides nothing), that shows it `active` at
    the step before that action (`step = sequence - 1`), with the action still
    pending and `resendable`, it sends the recorded body again (the same bytes
    and idempotency key, nothing signed or encoded), once per action. The
    once-only state is the delivery's (`resendOnce`, `resent`), shared with the
    player actions' `resend`: after either path sent it again, the other sends
    nothing (`resend` answers `not_active`), and a read during that send, or any
    later read, sends nothing more. A read that shows the action applied, the
    step moved on, or the round not `active` (`resolving`, or over) sends
    nothing, and so does a phase `resendable` refuses (W-19's hold, a failed
    check, out of sync, or the session ended). If the resend fails too, the
    action stays pending: the game's next pick and a cash-out are `busy`, and
    the round ends by a read that shows it applied or by its expiry rule.
  - **Not confirmed (W-16; decided in human review, 2026-10-19).** The flow's
    `unconfirmed()` is `move` or `cash-out` while that action's one resend was
    lost too (the delivery's `lost` action, `resent`, no call in flight), the
    action is still pending and `resendable`, and the round's latest Snapshot is
    `active`; otherwise `undefined`. A resend answered (by the round, or by a
    503 marked `retryable: false`, which is not lost) never gives it, nor does a
    first lost send. A read only clears it (the action applied, refused by W-19,
    out of sync, the round not `active`, or the session ended); it never leads
    to another send or signature, so the session's `checkAgain` (then `read`) is
    a read only. The flow's `pending()` (RFC-004, 2026-10-30) is the signer's
    pending move or cash-out while the signer's phase is `open` or `adopted`,
    and `undefined` otherwise; it is the session's `RoundState.pending`, and
    stays set beside `unconfirmed()`.
  - **Resynchronization (W-19).** A 409 `STALE_ACTION` or a 400
    `INVALID_ARGUMENT` calls `stale` and reads the Snapshot; when the read
    fails, the round stays held until a later read decides.
  - **Two guards before a new signature (W-84).** A pick or a cash-out needs a
    `ready` verdict and a transcript state in `open` or `adopted`, each checked
    on its own. A failed check (W-88) calls `fail` on the transcript state, so a
    failed round never reports `open`.
  - **Typed data fails closed (W-16, W-20).** After signing, the flow compares
    the signed message, field by field, and its kind with the ones the typed
    data was encoded from; on any difference it records and sends nothing, calls
    `fail` on the transcript state, and keeps `invalid-input` as `lastError()`.
    The round is then `failed`: it is no longer `busy`, every later pick,
    cash-out, and resend is `not_active`, and the error state shows. The
    signature already made stays in the transcript state and is never sent.
  - **The flow's own reads are not ordered by `version`.** The latest validated
    Snapshot of the round is the last one read. A late, older read can only fail
    closed: its `step` is behind the moves the shell saw applied, so a pick or a
    cash-out is `not_legal` until a current read arrives, and a round held after
    W-19 that reads it goes out of sync. It never advances `T` or makes a step
    already signed legal again.
  - **Evidence (W-27).** The round keeps the start's evidence (W-85) and every
    signed action. It emits no log, metric, or event.
- **The pick use case (W-23).** `createPickUseCase(current)` is the bridge's
  `PickUseCase` over the current round's flow: `not_active` when there is none,
  and otherwise the flow's `pick`, which is the gate the bridge's pre-check is
  not.
- **Decided in human review (2026-10-17).** These choices of the round flows are
  accepted as built:
  - The reject reasons: `busy` while an action of the round is in flight or
    pending; `not_legal` for a step already signed, and for an `equivocation`
    refusal; `not_active` for no `ready` verdict, a transcript state that takes
    no new signature, or no signer lock. `accepted` means signed and sent at
    least once, whatever the outcome; the Snapshot then decides.
  - `signing`'s `actionGrammar` replaces `provisionalGrammar`, with the row
    derived from the path.
  - A round held after W-19 stays held when the read gives an `idle` Snapshot or
    another round's: only a Snapshot of the round decides.
  - The Snapshot reader does not order Snapshots by `version`; W-29's ordering
    is the UI's.
- **Provisional items.** Each is one injected value or one module, replaced and
  its note removed as the matching contract item closes.
  - The round opens the transcript state with the `bytes32` form of the round id
    (the 16 UUIDv7 bytes, left-aligned and zero-padded) and the `T_0` the
    commitment check made (W-84).
  - Reading a Snapshot (`snapshot-reading.ts`): the move at sequence `s` is
    applied exactly when the Snapshot's `step` is `s` and its status is not
    `resolving`, since `step` counts the applied moves and the moves are a
    round's first messages. That a `resolving` Snapshot never counts as a move
    applied is normative (the player-facing Snapshot contract) and pinned by a
    test; a cash-out is seen only through the terminal status it causes. A
    terminal Snapshot's `step` still counts the moves applied (the vendored
    `won` and `lost` vectors count the final move), so one whose `step` is the
    pending move's sequence confirms that move before the round closes. The move
    that survives the last step closes the round as `won` (W-24,
    [OQ-8](../wrapper.md#decided-questions)), which the shell reads as closed;
    it never signs a cash-out on its own. The signed-action specification
    numbers the n-th accepted action n and does not tie a sequence to the
    Snapshot's progress, so the reading rule above stays the shell's.
- **The delegation's tests** (T-44, T-45) use a fake window handle (its
  `closed`, `close`, `focus`, and `postMessage` recorded), message events built
  with a given `source` and `origin`, the session's injected clock, and the
  vendored `key-delegation/v1 vectors` from `contracts`' test-only entry: the
  accepted vector's action key is the signed-action test key, which the
  session's scripted random source gives (its bytes read from `contracts`'
  test-only entry at run time, never copied into a file; AGENTS.md lets the
  shell's unit tests do this, as the e2e suite does), and a fake redeem answers
  its session and expiry, so its signature registers as it is and in its refused
  high-`s` and `v` forms. That expiry (1795000000, 2026-11-18 11:06:40 UTC) is
  already past, so these tests start the injected clock before it.
- **Tests** are unit tests with injected fakes: a seeded random source that
  keeps a copy of each draw (so a test knows the key's bytes), seeded UUIDs, and
  an in-memory lock manager shared between sessions to stand for tabs. The
  worked round of the signing vectors (read through the `contracts` test-only
  entry) is replayed through a round's state: every sequence, `previous`, struct
  hash, and digest matches, and every signature recovers to the session's
  address. Snapshot inputs are the golden `valid/` vectors with `roundId` and
  `step` replaced, validated before use. A seeded simulation of failures, lost
  responses, retries, `STALE_ACTION`, and a second tab checks that no sequence
  has two signatures and the chain never breaks; a whole-session test checks
  that the key's bytes (hex, base64, and decimal) appear in no printed object,
  error, log line, or global, and that no storage beyond W-85's closed list,
  cookie, URL, history, network, or messaging global is read or written. The
  session configuration's tests cover each refusal (`invalid-environment`,
  `invalid-signer`, at `runtimeSigner` and at `demoSigner`, and
  `invalid-domain`, at `registryDomain` and at `drawRegistryDomain`) and the
  frozen result (T-8a); the commitment check's four demo cases (a demo round
  signed by the demo key passes, one signed by the real key is refused, a real
  round signed by the demo key is refused, a demo round with no `demoSigner` is
  refused); no test reads a chain, because the shell has none. The game bridge
  (T-9) runs against a fake frame and listener: a wrong `source` or origin, a
  bad schema, an unknown `type`, a string, an accessor, and an extra field are
  ignored; each mount refusal; nothing before `hello`, the first valid one only,
  and an incompatible one ends the boundary; every post goes to D; each reject
  reason and `busy` for a repeated id in flight; a seeded property test over
  recorded sessions of every golden and `signature/` Snapshot, with legal,
  illegal, malformed, and forged messages, checks that every message the game
  receives holds only allow-listed fields and no proof, signature, session id,
  link, or amount; and a session that signs a move through the pick use case
  shows that the key's bytes, the token, the key's address, the signature, and
  the digest reach no message and that no messaging, storage, or network global
  is touched. The round's tests (T-4, T-4b) run against a scripted Play API
  transport and a round issued for the session's own key (with three steps where
  a cash-out is needed): the bet sends the key, the seed hash, and the bet and
  signs nothing; a bet with no response, a 503, or a 500 `INTERNAL` is never
  sent again and is settled by the poll, and any other failure is thrown with
  one send; a move is signed at the next sequence with the canonical text and
  path, and its body carries the encoder's bytes; a second pick for a step
  already signed (pending, in flight, or shown again by an older Snapshot) is
  refused; a W-16 resend sends the same body; a 400 `INVALID_ARGUMENT` and a 409
  `STALE_ACTION` each adopt and continue from the next sequence, or put the
  round out of sync, or stay held when the read fails; a failed check signs
  nothing; a read that causes the W-16 resend of a lost move answers with the
  resend's answer, and the game is sent it, while a read whose resend is lost
  too answers with the read and gives `RoundState.unconfirmed` `move`, which
  `checkAgain` (a read only) keeps and a read of the round `won` clears; the
  same for a lost cash-out of a three-step round; `unconfirmed()` is set once a
  resend is lost too, never after a first lost send, while the resend is in
  flight, after an answered resend, or after a 503 marked `retryable: false`,
  and clears on a read that shows the action applied, the step moved on, the
  round over, and once the session ended; and of two tabs on one lock manager,
  the one without the lock cannot start or sign, and after a steal neither signs
  at a sequence already used. A move and a cash-out built by the shell carry
  exactly the vendored `typed-data/` vectors' base64, with no encoder passed.
  The Snapshot reader's tests cover each outcome (`snapshot`, `problem`,
  `rejected`, `network`) and that it prints `[redacted]`. The guards of a new
  signature are pinned each on its own: with stand-ins for the tracking and the
  transcript state, a verdict that is not `ready`, a phase that takes no
  signature, a step already signed with no pending action, and a resendable
  action that is not the one recorded are each refused alone; `legalMove`
  refuses a Snapshot off the shell's own progress; a signed message that differs
  from the encoded one (a cash-out whose path is a prefix of the other included)
  is never sent and fails the round; `toBase64` matches RFC 4648's values and
  `typedData` keeps to 1 to 4096 characters; the `failed` phase holds from
  `open`, `stale`, and `adopted`, even after a Snapshot shows an action applied;
  and a second refused move after an adopted resync holds the round again. The
  session's tests (T-4a, T-7, T-17's shell half) run against the scripted Play
  API and a manual wall clock (`fixtures/wall-clock.ts`): the fragment is
  removed before the first request; no fragment, an empty one, 129 characters,
  or a code only in the query string sends nothing, and 128 raw characters pass;
  a lost, refused, or 503 redeem is not repeated; a second tab on one lock
  manager opens nothing (no read, no timer); the refresh point comes from the
  fixture's `tokenExpiresAt` and the offset, nothing is sent before it, the old
  token is presented and stays in use until the answer, one refresh is in
  flight, a lost answer is retried with the same token after backoff, the
  session-ending codes and the deadline end the session, and a refusal that does
  not end it waits for the deadline; the open session reads with the token,
  starts a round with the key's address and reports it `ready` once its
  commitment passed, shows a `ROUND_ACTIVE` round it does not hold (and gives
  the game none of it, W-38's hold), mounts the game and signs a pick through
  it, ends on each session-ending code and then sends nothing, prints
  `[redacted]`; and the public options type carries no `encodeTypedData`. W-38's
  hold (T-26) runs on the same scripted session: a ready round's `active`
  Snapshot is given and every Snapshot that is not `active` is given as before;
  an `active` Snapshot read before the commitment check decides is held until
  the verdict is `ready` and then given once, and stays held when it decides
  `failed`; overlapping reads give only the round's latest; an out-of-sync read
  sends no later `active` Snapshot of the round, while its result still is; a
  `ROUND_ACTIVE` resume, a round an earlier page left open, and another round's
  `active` Snapshot are never given; at mount the latest is given only with the
  verdict `ready` then; the `hello` is answered with the last copy given; a book
  round's Snapshots reach the game as before; `ControllerBridge["sendSnapshot"]`
  keeps its type; and over a stand-in round (`game-hold.test.ts`), `givenToGame`
  holds an `active` Snapshot for `checking`, `failed`, out of sync, no round,
  and another round, and gives one for `ready` in `open`, `adopted`, or
  `unopened`, and gives every other status whatever the verdict. The `inset`
  capability (T-33's shell half, `controller-layout.test.ts`): the `hello`'s
  capabilities parsed from a closed list (unknown, repeated, empty, malformed,
  or accessor-built lists ignored); `layout` acknowledged right after a capable
  `hello`, after the `snapshot` due, at 0 with no value, then sent only on a
  change, rounded up, and never before the `hello`, to a game without the
  capability, to an incompatible game, or once closed. The `turbo` capability
  (T-70's shell half, `controller-settings.test.ts`): `turbo` accepted alone or
  with `inset`, an unknown, repeated, or miscased capability refused; `settings`
  with exactly its one field right after a `turbo` `hello`, after the `snapshot`
  and the `layout`, off with no value, then only on a change, a malformed value
  dropped, and never before the `hello`, to a game without the capability, to an
  incompatible game, or once closed. The `reveal` capability (T-71's shell half,
  `controller-reveal.test.ts`, `reveal-hold.test.ts`, `autoplay-reveal.test.ts`,
  `seeded-reveal-session.test.ts`, `seeded-reveal-autoplay.test.ts`): `reveal`
  in the closed list; `revealed` parsed strictly, with or without `roundId`; a
  reveal begun once per round for a result sent to a `reveal` game, never for
  the `hello`'s answer or a game without the capability; ended by its own
  `revealed`, a `revealed` naming no round, another round (a game without
  `overlap`), the close, or its own deadline; rounds of an `overlap` game held
  together, each released on its own; `onReveal` told before the read;
  autoplay's next start after the interval and the end of its own round's
  reveal, also when the read lands after the interval (a book round's result
  from its start's answer), at once for a game without the capability, and none
  after a stop while it waits. Autoplay (T-31's shell half,
  `autoplay-run.test.ts` over `fixtures/autoplay.ts`, and the session's tests on
  the scripted Play API and the manual wall clock): the count and the interval;
  the bet copied from the latest Snapshot's own `Amount`; one timer per result,
  armed only by the round the start's own answer names (a read of the previous
  round during an in-flight start arms none); a rejected start answered
  `use-case-failed`; the refusals; every stop rule; the player's start refused
  `busy`; a run refused `busy` while a round of overlapping book rounds is in
  flight (`overlap-session.test.ts`, T-92's shell half, with
  `controller-rounds.test.ts` for the `overlap` capability and the `rounds`
  message); and the starts' answers through `onChange` with the source
  `autoplay`; the run limits (`autoplay-limits.test.ts`): the loss limit never
  overshot, its exact boundary allowed, a win counted back into the net, the win
  limit on the net and not one payout, one base unit below it going on, each
  run's net apart, a payout in another currency stopping the run, a loss limit
  below the bet and a malformed limit refused with nothing sent; the policy
  (`autoplay-policy.test.ts`, `autoplay-policy-run.test.ts`): `autoplayPolicyOf`
  frozen from the book Snapshot's `context.autoplay` and off with no Snapshot,
  on steps rounds, on `se.snapshot/1`, without the field, and with descending,
  repeated, or out-of-order counts; `autoplay()` refusing `policy`, nothing
  sent, with no policy, a count not offered, a shorter interval, or a required
  loss limit missing; a run stopping `policy` before its next start when a later
  Snapshot no longer allows it, and going on while a changed policy still does.
  The operator channel's accepted outcome is `{ ok: true }`
  (`operator-channel.test.ts`). `RoundState.pending` (T-28's shell half) is
  absent before any action; `move` while the move's send is unanswered and
  absent once its answer shows it applied; `cash-out` while the cash-out is in
  flight; kept while a lost move waits for a read and beside `unconfirmed` after
  the lost resend; absent after a 400 or a 409 (and after the read that adopts
  the move or puts the round out of sync), after a failed check, a result, and
  the session's end; and carries no hex.

## The player-seed rule set

The shell runs one rule set: every round, of a book game and of a config game,
starts under it. This section is the package's side of
[the signed start](../wrapper/the-signed-start.md) (W-82 to W-90, W-98); ADR-015
and RFC-009 give the decision. The shell reads no chain.

- **One rule.** The bet's answer is validated as `se.snapshot/2` (W-82). An
  answer in the old rule set's form (`se.snapshot/1`) is refused
  (`old-rule-refused`) and its seed dropped; the kit starts no round under
  `block` rules. The flow is one set of files for both game kinds
  (`seeded-round.ts` and the `seeded-*` modules).
- **The flow.** One module per step, in the order of W-83 to W-87: the seed made
  before the bet and stored; the bet with `playerSeedHash`; the commitment check
  (W-84), with `signing`'s verification and the pinned domain and signer of the
  configuration; the bet-with-no-answer poll; the signed start and its resend
  loop on the sessionless route (W-86), whose stop is the commitment's start
  deadline; the receipt check; the config transcript root and the book result;
  the reveal check (W-87). A failure at any step ends in one state, the
  failed-round state (W-88), which the shell exposes as read-only data
  (`RoundState.seeded`, `seededFailure`, `onRoundFailed`); the Wrapper sends the
  operator message (ADR-016) and shows the link. The backend's refusal of the
  start is kept as data (`StartProblem`, W-81), never as a claim about fairness.
- **The evidence store** (W-85) is a port the shell owns: it reads, writes, and
  removes a round's evidence and lists the kept round ids, over a closed list of
  fields (`fresh`, the typed text, the commitment, the signed start, the
  receipt, the round id, the game kind, and `s` only after the engine revealed
  it). The Wrapper injects a `sessionStorage` adapter and the shell falls back
  to an in-memory one when storage is blocked. The port's types have no member
  that could hold the action key or the play token, and its writes happen in the
  order W-85 states. A full store makes the shell refuse the bet before anything
  is sent (`evidence-full`). `setOpen(id)` names the session's open round, whose
  record is never evicted; the optional `setOpenRounds(ids)` (W-100, additive)
  names every round in flight and every round whose result has not shown yet,
  replacing the earlier set. The shell calls `setOpenRounds` when the store has
  it, and `setOpen` with the latest round otherwise, so an embedder's own store
  keeps working.
- **`RoundState.givenUp`** (W-100, additive and optional): `true` for a round
  the page gave up (RFC-011 section B: no commitment once it was both no longer
  the newest round and past W-84's 30 s wait, or not yet signed when a round of
  the page failed a check). Nothing was signed for it, and it is never signed
  later; absent on every other round.
- **`RoundState.endedAtReceipt`** (W-100, additive and optional): `true` for a
  book round that ended for the page at its receipt (RFC-011 section D: the
  receipt accepted, the start's answer with no result, and the round not the
  newest, or no longer). It is released in bet order with no `result`; absent on
  every other round.
- **Options and public API.** The session takes the evidence store, the injected
  clock, and the random source it already takes; the typed seed is set before a
  bet (`setPlayerSeed`, OQ-22) and never read back. The round's state carries
  the rule set, the commitment's deadline, the receipt's result, the
  failed-round reason, and the two seed parts after the round (W-83); none holds
  a secret. The redacting logger (W-10) is the only way to log near the key; the
  evidence is logged by no one.
- **Key custody** is unchanged: one signature of the `PlayerSeedStart` per
  round, `round-exists` for a second, the same lock (W-13, W-14). A config round
  then signs its moves as before.
- **A reload.** The shell restores nothing of a session. At boot the Wrapper may
  ask it for the kept evidence (W-89) and to resend a kept book start (W-86,
  W-89, W-90); the resend uses no session and no key.
- **Configuration.** The session configuration's `registryDomain` and
  `drawRegistryDomain` anchor the commitment, the start, and the receipt (W-84);
  a demo round's anchor is its `demoSigner` and the domain derived from it
  (ADR-021).
- **Tests** drive each step and each refusal from the vendored vectors; the
  tests that forbid storage allow exactly W-85's named keys and still fail on a
  token or a key (T-64).
