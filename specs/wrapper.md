# Wrapper

The contract the Wrapper is built and tested to. The signed-action grammar,
`T_0`, and the signing vectors belong to the backend's signed-action spec and
are only referenced
([What this spec does not own](#what-this-spec-does-not-own)).

## Purpose

The Wrapper runs in the player's browser and holds the play token and the action
key. It opens a session from a launch code, signs the player's actions, checks
what the backend claims about the round, renders the Snapshot, and hosts the
game iframe. It plays a round end to end: launch, key setup, start (a seed made
before the bet, then the signed start after the engine's commitment; W-82 to
W-90), move, and a cash-out on a multi-step game. The key can cash out the
player's round, so the requirements are written to be failed by a test and the
code is public ([client-kit.md](./client-kit.md)).

## Scope

In scope:

- opening a session from a launch code in the URL fragment, the play token, and
  its refresh;
- the action key: generation, custody, what may be stored;
- the wallet delegation to the action key: opt-in, signed once per session on
  the signing page ([signing-page.md](./signing-page.md)), sent with every
  start, checked in the round's evidence (W-62 to W-73;
  [RFC-006](../rfcs/archived/RFC-006-wallet-delegated-action-key.md),
  [ADR-012](../decisions/ADR-012-the-signing-page-on-its-own-origin.md)). It is
  offered in production only once a release vendors an `approved` notice (W-62);
- two tabs of one session (Web Locks) and the transcript (`T_n`, never two
  actions at one sequence);
- every round's start under one rule for both game kinds
  ([The signed start](#the-signed-start), W-75, W-81 to W-90, W-98, W-99;
  [RFC-009](../rfcs/active/RFC-009-one-player-seeded-start-in-the-kit.md),
  [ADR-015](../decisions/ADR-015-the-player-seeded-start-in-the-kit.md)); the
  engine's commitment is checked before the game is shown as ready, and a failed
  check signs nothing (W-84, W-88); the Wrapper reads no chain;
- rendering from `se.snapshot/2`, the round id, and the verify link after a
  round;
- the sandboxed game iframe and its `postMessage` boundary;
- the single screen (W-57, W-58), error states, accessibility, the test plan.

Out of scope:

- native bet controls and controller API variations;
- a player-imported key;
- a wallet other than an injected one found through EIP-6963 (no WalletConnect),
  a contract wallet (ERC-1271), delegation on a mobile browser (W-64), and
  delegation on a book game until the backend accepts it;
- WebSocket (the Wrapper polls the Snapshot) and more than one game at a time;
- of the `playback` presentation, everything beyond a book round's base-mode
  playback with no input but the start ([Book playback](#book-playback));
- the Play API, the verify API, and the verify page
  ([verify-page.md](./verify-page.md)).

## Boundary

- **Owns:** the play token and the action key for the page's lifetime; the
  signed transcript state; the player's checks of the backend's claims (the
  commitment, its receipt, the reveal); rendering; the `postMessage` boundary
  toward the game and the operator page.
- **Does not own:** sessions, tokens, and their validity (it holds a token and
  never decides that one is valid); round state, funding, settlement, and what a
  Snapshot contains; the signed-action grammar and the verifier; the game's
  rendering; money (balances and amounts are shown as the Snapshot gives them).
- **Consumes** (vendored into `contracts`, never backend code;
  [how](./client-kit/how-the-kit-gets-its-contracts.md)): the Play API
  (`/play/v1`) document; `se.snapshot/2` and its vectors; the signed-action spec
  by name and its vectors; one environment configuration document
  ([Configuration](#configuration)); the operator launch URL whose fragment
  carries the launch code (W-1); `key-delegation/v1` (notices through
  `contracts`' runtime entry, vectors in tests).
- **Talks to** the signing page over `se.delegation/1`, never to a wallet
  (W-67).
- **Is consumed by** the player; the operator page, which embeds it, completes
  the `se.operator/1` handshake (optional where `location.ancestorOrigins`
  proves a single listed parent, ADR-011), and receives `welcome` and `resize`
  ([Operator embedding](./wrapper/operator-embedding.md)); and the game iframe,
  which receives Snapshots and sends action requests.

## Contract

### Vocabulary

| Term          | Meaning                                                                                                                     |
| ------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Wrapper       | The whole browser program: the shell and the UI.                                                                            |
| shell         | The headless part of the Wrapper that holds credentials, signs, and checks. The UI and the game cannot reach its secrets.   |
| game          | The developer's iframe. It renders Snapshots and asks for actions. It is untrusted.                                         |
| operator page | The page of the operator that embeds the Wrapper (origin A).                                                                |
| SE origin     | The origin that serves the Wrapper. The Wrapper's code, its Play API calls, and its credentials live here.                  |
| game origin D | The origin of the game iframe. A different registrable domain from the SE origin.                                           |
| launch code   | The single-use, short-lived secret in the fragment of the launch URL. The Wrapper redeems it once for a session (W-1, W-2). |
| action key    | The per-session secp256k1 key the shell generates. Its address is bound to the round at start.                              |
| transcript    | The chain `T_0, T_1, ...` of hashes each signed action links to.                                                            |

### Requirements and traceability

Every requirement below, in this file and in the section files under
[`wrapper/`](./wrapper/), uses MUST, SHOULD, or MAY in the RFC 2119 sense. Each
is tied to a requirement (R1 to R4) or acceptance criterion (AC1 to AC5), or to
the security model the Wrapper exists to keep.

| Item | Text (short)                                                                                                                                            | Requirements                                 |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| R1   | open a session from a launch code (read from the URL fragment only), hold the token only in memory, refresh before expiry                               | W-1 to W-8                                   |
| R2   | generate the key locally, sign start, move, and cash-out per the signing vectors, check the engine's commitment before showing the game as ready (W-84) | W-9 to W-27                                  |
| R3   | render only from a validated Snapshot; handle `starting`, `active`, `resolving`, `won`, `lost`, `idle`, and the typed error                             | W-28 to W-38                                 |
| R4   | show the round id and a verify-page link after the round ends                                                                                           | W-39, W-40; T-6, T-10                        |
| AC1  | browser e2e: a win, a loss, and a cash-out against a preview stack                                                                                      | [Test plan](#test-plan) T-10 to T-12         |
| AC2  | the shared signature vectors pass in this repository's suite                                                                                            | T-1 to T-3                                   |
| AC3  | Snapshot golden vectors render without error                                                                                                            | T-5, T-6                                     |
| AC4  | no key or token in logs, URLs, or storage that survives the session                                                                                     | W-3, W-4, W-10 to W-12, W-41; T-13           |
| AC5  | accessibility and network-failure error states covered by tests                                                                                         | W-42 to W-48; T-14, T-14a, T-14b, T-15, T-16 |

### Session open and the play token

W-1 to W-8: reading and redeeming the launch code, where the play token lives,
redaction, the token deadline and refresh, and idle time. See
[`wrapper/session-open-and-the-play-token.md`](./wrapper/session-open-and-the-play-token.md).

### The action key and what may be stored

W-9 to W-13: generating the action key, keeping it only in the shell's closure,
the storage rule, what may outlive a page, and serializing the key's use. See
[`wrapper/the-action-key-and-what-may-be-stored.md`](./wrapper/the-action-key-and-what-may-be-stored.md).

### Two tabs

- **W-14.** After the redeem, the shell MUST request an exclusive Web Lock named
  `se:signer:<sessionId>` (`navigator.locks.request` with `ifAvailable: true`)
  and hold it for the page's life. A tab that does not get the lock MUST NOT
  sign, refresh, or poll for the session, and MUST show the "this session is
  open in another tab" state. If the browser has no Web Locks API, the shell
  MUST NOT sign (fail closed).
- Two tabs cannot share an in-memory key, so two tabs of one session do not
  arise from normal use: a second launch is a second session with its own key,
  and a second redeem of one code fails. The lock keeps a sequence from forking
  if a tab is cloned. A fork would be equivocation by the key holder, and the
  backend rejects it (a stale `previous` or a wrong sequence).

### The transcript

- **W-15.** The shell MUST track, per round it signs for: the round id, the last
  accepted `T` (`T_0` at the start), the next sequence, and the digest, the
  signed bytes, and the `idempotencyKey` of any action it has signed but not
  seen applied. It MUST NEVER sign two different actions for one
  `(round, sequence)`, whatever the network does.
- **W-16.** The shell MUST record a signed action in that state **before** it
  sends it. If the send fails or its outcome is unknown, the shell MUST resend
  the **same signed bytes** with the **same** `idempotencyKey`, or read the
  Snapshot to learn the outcome. It MUST NOT build a new action at that
  sequence. A final answer (a 400 `INVALID_ARGUMENT` or a 409 `STALE_ACTION`,
  W-19) is not a failed send: those bytes are not resent. **A lost move or
  cash-out is resent once**: when its send was **lost** and a later read of the
  round (the newest the shell has read of it, by `version`: a late, older read
  decides nothing) shows it not applied (the round still `active`, at the step
  before the action, the action not reflected), the shell sends the same signed
  bytes with the same `idempotencyKey` again, once. The resend's answer is what
  the UI and the game are shown, also when the read caused the resend: never the
  read's older Snapshot. A lost send has one definition for every signed action
  (the start, which is not signed, is never resent, W-22): no answer, or a 503
  not marked `retryable: false` that the transport could not get past, a bare
  503 with no problem body included (it carries no `retryable`). A 503 marked
  `retryable: false` is never resent, as W-42 reads `retryable`: a move or a
  cash-out settles by a read or by its expiry rule. The Play API document (since
  the contract's source) says that after a lost response, `UNAVAILABLE`, or
  `INTERNAL` the move (or the cash-out) may already have been taken, and that
  the same request (key and signed action) answers the round, so resending it is
  safe. The kit stays more conservative: after a 500 `INTERNAL`, or a 503 marked
  `retryable: false`, it never resends the move or the cash-out; the action
  stays pending and the reads decide (by a read that shows it applied, or by its
  expiry rule). The one resend after a lost send (no answer, or a 503 not marked
  `retryable: false`) is unchanged. The backend recognises a repeat by its
  signed action (its sequence and bytes) in the round's action log, not by the
  key, which it requires and checks but does not store yet: the same signed
  bytes sent again are answered with the round when they were applied (even once
  the round has closed) and processed normally when they were not, so the shell
  still sends the same key and never re-signs. Another action at an accepted
  sequence is a 409 `STALE_ACTION`, as is a wrong `sequence` or `previous` (the
  Play API document); either a 409 or a 400 `INVALID_ARGUMENT` to a resend is a
  refusal (W-19), with no further send. The one resend is shared by every path:
  the shell's own after the read and any resend the player asks for, so that
  action is sent at most twice. It never re-signs, never sends that action a
  third time, never resends once a read showed it applied, the step moved on, or
  the round no longer `active`, and never in a state that takes no resend
  (W-19's hold, a failed check, out of sync, or the session ended). The resend
  is not a new signature, so a move or a cash-out already signed is never
  stranded. If the resend fails too, the action stays pending, nothing new is
  signed at that sequence, and the round ends as this item says (by a read that
  shows it applied, or by its expiry rule). While the round is still `active`
  with that move or cash-out neither applied nor refused, the Wrapper shows it
  as **not confirmed** (the session's `RoundState.unconfirmed`), never as a
  plain round in play: "Your move hasn't been confirmed" (or "Your cash-out
  hasn't been confirmed"), "If it never arrives, the round ends by its time
  limit.", the round id, and "Check again". The expiry is text only, with no
  clock. "Check again" reads the round once (a click while that read is in
  flight does nothing), and the Wrapper reads it once every 30 s in the
  background (W-35); neither ever sends or signs anything. A typed error stops
  the background read, as it stops every poll, until the player tries again or
  checks again: "Check again", like "Try again", first clears the typed error
  shown. The game stays waiting. Any read that settles the round clears the
  state: the move applied shows the result, and the step moved on or the round
  ended follow their usual rules. Only a lost resend gives the state: a resend
  answered with a 503 marked `retryable: false` keeps the handling above.
- **W-18.** Sequences start at 1, with `previous = T_0`, and each action's
  `previous` is the `T` of the one before. `T_n` is the struct hash of the
  signed message. The shell advances its `T` only when the response shows the
  action applied, which it knows from the Snapshot's `step` (and `status`), and
  never from a guess ([client-kit.md](./client-kit.md#the-shell-package)). `T_0`
  is the Ready evidence hash, `keccak256(abi.encode(created, seedHash))`, as the
  signed-action specification defines it and the vendored signing vectors
  reproduce; it binds no other input, and a contract version that adds one
  changes `T_0` and its vector. The shell takes `created` from the commitment's
  record hash and `seedHash` from the Snapshot (`proofs.fairnessProof`) and
  recomputes it (W-86).
- **W-19.** A 400 `INVALID_ARGUMENT` or a 409 `STALE_ACTION` to a signed move or
  cash-out is a final answer (both codes resynchronize alike). The shell MUST
  NOT resend those signed bytes (the W-16 resend is only for a lost response or
  an unknown outcome), MUST hold signing for the round, and MUST read the
  Snapshot before it signs anything else for it. It signs again only if the
  transcript state allows it:
  - it MUST NEVER sign a second action at one `(round, sequence)` (W-15): the
    refused sequence never gets another signature;
  - the shell cannot recompute `T` from a Snapshot, so it never guesses a new
    `previous`: it continues, from the next sequence, only when the Snapshot
    shows its own pending action applied (`T` advances to that action's struct
    hash, W-18). Otherwise it shows the out-of-sync state and offers the verify
    link.

  A 409 falls under the second rule alone. Read as the Play API document defines
  it today, it means another action was accepted at that sequence, so the shell
  never re-signs there and, unless the Snapshot shows its own action applied,
  the round is out of sync. A 422 `FAILED_PRECONDITION` is outside W-19 and
  follows the typed-error table (W-42). The signed-action specification defines
  no other resynchronization rule: a refused action changes nothing (the
  transcript does not advance), and the Wrapper resynchronizes from the
  Snapshot.

### Signing start, move, cash-out, and cancel

W-20 to W-27: building canonical signatures with `signing`, the start, move, and
cash-out flows, the checks before the first signature, and keeping each round's
evidence. See
[`wrapper/signing-start-move-cash-out-and-cancel.md`](./wrapper/signing-start-move-cash-out-and-cancel.md).

### Rendering from the Snapshot

W-28 to W-36: rendering only a validated Snapshot, capabilities, statuses, `won`
and expiry, amounts, polling, and idempotency. See
[`wrapper/rendering-from-the-snapshot.md`](./wrapper/rendering-from-the-snapshot.md).

### The game iframe and the controller boundary

W-37 to W-40: the sandboxed game iframe on its own origin, which messages are
accepted, and what the Wrapper shows when a round ends. See
[`wrapper/the-game-iframe-and-the-controller-boundary.md`](./wrapper/the-game-iframe-and-the-controller-boundary.md).

### Book playback

W-50 to W-56: a book round (`playback`) in its base mode: the start with nothing
signed, what the shell checks in place of the commitment check (W-84), one
presentation per session, what the Wrapper and the game show, and the RTP. See
[`wrapper/book-playback.md`](./wrapper/book-playback.md) and
[RFC-003](../rfcs/archived/RFC-003-book-playback-over-the-controller-protocol.md).

### The single screen

W-57 and W-58: the stage (the game frame and the Wrapper's overlay) over one
control bar that changes in place, the place of every status and blocking state
in it, the height that fills the operator's box, and when the frame takes input.
See [`wrapper/the-single-screen.md`](./wrapper/the-single-screen.md) and
[RFC-004](../rfcs/archived/RFC-004-single-screen-wrapper.md). The control bar,
version 2 ([RFC-005](../rfcs/archived/RFC-005-control-bar-v2.md)): one dark line
of controls (the menu, the balance, the bet stepper, the status slot, the start
control), the round receipt (W-59), autoplay of book rounds (W-61), the free-bet
picker (W-74), and the game drawn under a floating bar through the `inset`
capability of `se.controller/1` (W-38), in the same file. The Turbo button in
the bar, for a game that declares the `turbo` capability (RFC-010, ADR-017), is
W-38's `settings` and W-57's bar. A game that declares the `reveal` capability
tells the Wrapper when its reveal of a result is done (W-38's `revealed`, naming
the round or none; ADR-019); until then, or that round's 10 s deadline, the bar
holds the result (W-101) and a run of autoplay its next start (W-61).

### The wallet delegation

W-62 to W-73 ([RFC-006](../rfcs/archived/RFC-006-wallet-delegated-action-key.md)
and [ADR-012](../decisions/ADR-012-the-signing-page-on-its-own-origin.md)): the
opt-in, and why production offers nothing until a release vendors an `approved`
notice (W-62); which notice (W-63); the menu entry and the consent dialog (W-64,
W-65); the signing window, opened under the click (W-66); `se.delegation/1`, the
Wrapper's side (W-67); registering the delegation, its states, and what the
player is told (W-68, W-69); every start carrying it, and a refused delegated
start (W-70, W-71); and what is stored, logged, and sent (W-73). See
[`wrapper/the-wallet-delegation.md`](./wrapper/the-wallet-delegation.md). The
signing page, on its own origin, has its own spec,
[signing-page.md](./signing-page.md) (SP-1 to SP-15).

### The consent look

W-91 to W-96: the look of W-65's consent dialog and W-64's menu entry, its
motion with the reduced-motion form, and what it costs against the size budget.
The dialog's controls are in the order "Not now", then the action, so "Not now"
is first in the tab order. The delegation's outcomes in the bar are not part of
it. See [`wrapper/the-consent-look.md`](./wrapper/the-consent-look.md).

### The signed start

W-75, W-81 to W-90, W-98, and W-99 (RFC-009, ADR-015): every round, book and
config, starts under one rule. The shell makes a seed before the bet and sends
its hash, checks the engine's signed commitment before anything is signed
(W-84), signs one start and sends it with no session (W-86), checks the reveal
(W-87), and keeps a closed list of evidence in the tab (W-85); the draw
registry's domain is pinned in `drawRegistryDomain`, with `runtimeSigner` as the
engine's signer (W-75). See
[`wrapper/the-signed-start.md`](./wrapper/the-signed-start.md).

### Overlapping book rounds

W-100 (RFC-011, ADR-018): a game that declares `overlap` may play book rounds
back to back. The bridge answers with one `rounds` message giving the depth (8
in a book session, 1 otherwise); manual bets then go beside the rounds in flight
up to the depth, each its own start, and their results reach the UI and the game
in bet order; autoplay stays serial. Without the capability nothing changes. See
[`wrapper/overlapping-book-rounds.md`](./wrapper/overlapping-book-rounds.md).

### Error and degraded states

- **W-41.** No key, token, or launch code may appear in an error state, a
  notice, the document title, the DOM, the console, or the URL. The error states
  show the typed `code`'s message in the player's language and the problem's
  `requestId`, so support can find the call. A problem's `detail` is shown only
  in W-81's refusal line (the round's details, and the alert of a
  `SIGNED_START_FAILED` start).
- **W-42.** Typed errors. The Wrapper branches on `code` and never on the
  message; it retries only when `retryable` is `true`, with the same
  `idempotencyKey`, a bounded number of times with backoff, then shows the
  error. The redeem (W-1, W-2) is never retried automatically, whatever
  `retryable` says. The transport repeats a start (with the same
  `idempotencyKey`) only after a lost response or a `503` `UNAVAILABLE`; a start
  voided or refused before any money moved (`FUNDING_UNCONFIRMED`,
  `ENTROPY_UNAVAILABLE`, `PREPARATION_TIMEOUT`, `ROUND_VOIDED`) is sent once
  whatever its `retryable`, since the Play API document says to retry it with a
  new key, which only the player's new start does (W-36). The control the
  problem shows for these four reads the Snapshot again, as "Try again" does,
  and is labelled "Back to start": the read answers `idle`, and the start
  control is the way forward. `UNAVAILABLE` and the other retryable codes keep
  "Try again". Every `code` is one of the schema's closed `ErrorCode` list, so a
  problem with any other `code` fails validation (W-28) and shows the generic
  error state; for a listed `code` this table does not name, it falls back to
  `status` and `retryable` (the "any other" row). A start refused
  `SIGNED_START_FAILED` (W-81) shows the "any other" row with W-81's refusal
  line first, before its message, so it is on the alert's one visible row
  (W-57): "The engine refused this start:" and the problem's `code`, then its
  `detail` when present, as text in a `code` element (the voided round reads
  `idle`, so the refusal shows where the player looks, and the voided round is
  not kept).

  | Condition                                                                                                                                                                                   | The Wrapper                                                                                                                                                                                                                                                                                                                                                  |
  | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | `ROUND_ACTIVE`                                                                                                                                                                              | validates the embedded `snapshot` (W-28) and resumes from it. It signs again only if its own transcript state for that round exists (W-15); a round whose state it does not hold is shown, and the player cannot move in it                                                                                                                                  |
  | `INSUFFICIENT_FUNDS`                                                                                                                                                                        | tells the player under its own heading, "Balance too low", with the line "Add funds or lower your bet." (every other error keeps "Something went wrong"); offers the deposit control as the alert's action, and in the menu, when its link is present and allowed (W-49e). In a demo session the line is "Lower your bet." and no deposit is offered (W-102) |
  | `LIMIT_EXCEEDED`, `PLAYER_RESTRICTED`                                                                                                                                                       | tells the player; no retry                                                                                                                                                                                                                                                                                                                                   |
  | `SESSION_EXPIRED`, `SESSION_REVOKED`                                                                                                                                                        | the session-ended state, with the lobby control when its link is present and allowed (W-49e, W-49f)                                                                                                                                                                                                                                                          |
  | `STALE_ACTION`                                                                                                                                                                              | W-19                                                                                                                                                                                                                                                                                                                                                         |
  | `KEY_DELEGATION_INVALID`, `KEY_DELEGATION_EXPIRED`, `KEY_DELEGATION_NOTICE_UNKNOWN` (422, to a delegated start)                                                                             | nothing started; no retry; the delegation is kept and the player chooses "Sign again" or "Continue without", and no start is sent until then (W-71)                                                                                                                                                                                                          |
  | `FUNDING_UNCONFIRMED`, `ENTROPY_UNAVAILABLE`, `PREPARATION_TIMEOUT`, `ROUND_VOIDED`, `UNAVAILABLE` (retryable; `UNAVAILABLE` unless the problem says `retryable: false`, as for the redeem) | one automatic retry path with backoff, except for the redeem, which is not retried, and a start answered with any of the four voided-start codes, which is sent once; then "Back to start" for the four voided-start codes, "try again" for `UNAVAILABLE`                                                                                                    |
  | `FAILED_PRECONDITION` (to a free-bet start: a grant that cannot be used, or a game that cannot be played free)                                                                              | nothing started; "This free bet can no longer be used."; the grants are read again and no start is repeated (W-74); to any other call it follows the "any other" row                                                                                                                                                                                         |
  | any other                                                                                                                                                                                   | the generic error with `requestId`; a "try again" only if `retryable`                                                                                                                                                                                                                                                                                        |

  Any refusal of a delegated start other than the three `KEY_DELEGATION_*` codes
  is shown by this table as it is for any start, with "Continue without a
  wallet" offered beside it (W-71).

  With overlapping book rounds (W-100), a start answered `ROUND_ACTIVE` while
  the page's own rounds are in flight replaces nothing: its embedded round (the
  engine's oldest) is not shown, and the alert says the earlier bets are still
  being prepared.

- **W-43.** Network failure. A request that fails with no response (offline,
  DNS, TLS, timeout, reset) MUST show the "connection problem" state without
  losing the round: the Wrapper keeps polling at the slow rate, resends a
  signed-but-unconfirmed action only as W-16 says, and says so when the browser
  reports being offline. After the connection returns, it reads the Snapshot
  first and continues from it. A request MUST time out (SHOULD: 15 s, Wrapper
  configuration). The Wrapper never reports success for an action whose outcome
  it has not read.
- **W-44.** Degraded states the Wrapper MUST show distinctly: session ended;
  open in another tab; connection problem; round failed verification; out of
  sync (W-19); Snapshot rejected (W-28); a changed session (W-53, shown as "this
  round failed verification", and final until a reload). A browser with no Web
  Locks API (W-14) shows its own state too: it signs nothing.

### Accessibility

The Wrapper's own UI (everything except the game's contents) targets **WCAG 2.2
level AA**.

- **W-45.** Every control MUST be operable by keyboard alone, with a visible
  focus indicator and a logical order; the game iframe has a `title`. No
  keyboard trap, including around the iframe.
- **W-46.** A status change MUST be announced to assistive technology through a
  polite live region (`aria-live="polite"`), and an error through
  `role="alert"`. Focus moves to the result or error heading only when the
  player's own action caused the change, never when a poll did, with one
  exception (W-55): the poll that brings the result of the book round the player
  just started (its start answered `starting`) moves focus to the result
  heading, once. When the game's iframe element has the focus, the Wrapper takes
  it back for the result or error heading by blurring the frame element before
  focusing the heading, so the move does not depend on the browser: some engines
  do not move the focus out of a focused iframe on `focus()` alone.
  - **Single screen** (RFC-004; where it differs from the text before it, it
    holds): the live region reads the bar's status line, or the cover's heading
    for a state on the stage's cover; `role="alert"` is the bar's alert line, or
    the cover when the state is on it ([W-57](./wrapper/the-single-screen.md)).
    When a cover state owns the region, a bar error beside it is shown as plain
    text with no `role`, keeps its icon (W-47), and is not announced until the
    cover's state ends (W-57). The result heading is the bar's status heading;
    the error heading is the alert line's or the cover's. The rules above hold,
    with these:
    - **The inert-frame rule.** An inert frame cannot hold the focus (W-58).
      When the frame becomes inert while it, or its document, holds the focus,
      the Wrapper MUST move the focus, blurring the frame element first, to the
      heading the change calls for under the rules above when there is one, and
      otherwise to the bar's status heading (or the cover's heading), whatever
      caused the change, a poll included, so the focus is never dropped to the
      document's body. It never takes the focus from a control of the bar the
      player is using.
    - **A pick's error keeps the focus in the frame**. When the player's own
      pick, made in the frame during a playable round, is answered by a typed
      error, the generic error, or a connection problem (the frame stays
      interactive, W-58), the focus is not moved: it stays in the frame, and the
      error is announced through `role="alert"`. This is the one case where the
      player's own action does not move the focus to the error heading. A pick
      whose answer ends the round, or makes the frame inert, follows the
      inert-frame rule.
    - **The removed-control rule.** When the bar's control that holds the focus
      goes away because the state changed (the start control once the start is
      answered, the cash-out control once the cash-out is), the focus moves to
      the bar's status heading.
    - **Into the game** (a second exception to the poll rule, like the book
      round's). When the round the player just started becomes ready (the poll
      that brings the verdict `ready`), the Wrapper focuses the game's iframe
      element, once, for that round only, and only if the focus is on the bar's
      status heading or the body.
    - **Order.** The stage comes first in the tab order, then the bar, in its
      visual order (RFC-005): the menu (whose popover holds the lobby and the
      deposit), the bet stepper, the status heading (focusable by script only),
      the round receipt, the alert's control, a cover state's round line, and
      the start control (or the cash-out, "check again", or the relaunch link).
      An inert frame has no tab stop. After the result heading takes the focus,
      the next tab stops are the round receipt and the start control ("Play
      again"); the next bet's stepper is before the status slot.
    - **Autoplay** (W-61, RFC-005 section 6). The start and the stop of a run
      are announced politely ("Autoplay started", "Autoplay stopped", or the
      player's limit that stopped it: "Autoplay stopped: loss limit reached"); a
      status change of a single round of the run is not announced, and the run's
      answers move no focus. This narrows "a status change MUST be announced"
      for a run only.
    - **Popovers** (the menu, the round receipt, the autoplay counts): not
      dialogs; they trap no focus, Escape closes one and returns the focus to
      its button, and opening one leaves the focus on its button. The chip's
      text change is not announced.
    - **The consent dialog** (W-65), the one modal dialog: opening it moves the
      focus to its heading, the native modal dialog keeps the focus in it,
      Escape is "Not now", and closing it returns the focus to the menu's
      button. The wallet delegation's outcomes are announced as W-69 says
      (politely for "Wallet linked", through `role="alert"` for a failure), and
      W-71's two controls take the focus as the error heading of the player's
      own start does.
- **W-47.** Color MUST NOT carry meaning alone (win, loss, and error have text
  and an icon with a text alternative). Text contrast SHOULD be at least 4.5:1
  and the UI SHOULD honor `prefers-reduced-motion` and 200 % zoom without loss
  of function. Targets SHOULD be at least 24 by 24 CSS pixels. The Wrapper has
  one dark theme (RFC-005); its text is checked against the bar, its controls,
  and its popovers, and a floating bar's glass: a surface 0.45 opaque over a
  backdrop dimmed to at most 0.4 and blurred by at least 1.25rem, with its text
  and its lighter labels at 4.5:1 over a dimmed white game and a dimmed black
  one; the blur is the anti-spoofing bound (RFC-005 section 9). The state edge
  and the chip's colour never carry meaning alone, and an amount's currency code
  is muted and takes no result colour; reduced motion stops the edge's sweep,
  the stepper's roll, and the arrival of the consent dialog and its backdrop
  (W-95). A busy indicator (the progress icon and the start control's spinner)
  keeps turning under reduced motion: its motion shows the work goes on, and a
  still one reads as a hung page. The balance's heartbeat while a round is in
  play (W-34) is not one of them: reduced motion stops it, and the figure is
  plain. Every control the player presses answers the same way, on the Wrapper,
  the verify page, and the signing page: the pointer cursor while it can act,
  the not-allowed cursor while it cannot, and, while it is held, a small sink
  (to 0.96 of its size; 0.97 for the start control, with its group, and for a
  verify-page button; 0.985 for a full-width row), none while it is disabled or
  busy; the autoplay segment beside the start control, a control of its own,
  sinks alone, so a busy start control keeps its size while a run's stop is
  held; it is one rule for every button, link styled as a control, and summary,
  not a list of classes. Reduced motion drops the ease and keeps the size change
  (the signing page's stylesheet holds no `transition`, T-90).
- **W-48.** Every control and state has a text label in the session's `language`
  (the Snapshot's `context.language`), with a fallback language. Money is shown
  as the Snapshot's `formatted` string; the bar shows served amounts only (no
  computed balance change and no money in the session summary). Each machine
  code the round receipt names (W-59: W-84's check reasons and the failed-round
  state's codes, W-88) has a player label, never the code itself; so has each
  reason and code of the wallet delegation (W-69, W-71). The Turbo switch has a
  label and a hint (`turbo.label`, `turbo.hint`). A signed start's refusal
  (W-81) has a line of its own, with its code and detail beside it as data. The
  notice a wallet signs is shown in English whatever the language: it is the
  signed bytes (W-65).

- **W-102.** Demo mode (the signer pin is
  [ADR-021](../decisions/ADR-021-demo-signer-pin.md)). A Snapshot whose
  `context.mode` is `"demo"` is a session of play money; the field is sent only
  as `"demo"`, and its absence is a real session. The redeem answer's `mode`
  says the same and the play client drops it, so the Snapshot is the only source
  (F16). In a demo session:
  - The bar's balance slot shows a badge reading "Demo Play" (`demo.badge`), in
    every state that has a Snapshot, beside the balance where the balance shows
    and alone where it does not (a state on the cover). It is text, never colour
    alone, and it adds no control and no tab stop.
  - `INSUFFICIENT_FUNDS` keeps its heading, "Balance too low", and its line is
    "Lower your bet." (`error.insufficientFundsDemo`).
  - No deposit control is offered in any state, whatever link the Snapshot
    carries (the server strips it); the lobby is offered as in a real session
    (W-49f).
  - The commitment and the start receipt are checked against `demoSigner` and
    the demo domain, never `runtimeSigner` and the registry domains (W-84;
    [the signed start](./wrapper/the-signed-start.md)), and the player's actions
    are signed under the demo domain, the one the engine sealed the round in.
    Without `demoSigner` in the configuration a demo round fails its check.
  - A round with `mode` absent is held to the real pins, so a demo round cannot
    pass as a real one, nor a real one as a demo one.

- **W-103.** The session's close when the player leaves (the backend's
  [Session close](https://github.com/IntraverseGame/se-backend/blob/main/specs/play-api/session-close.md),
  `POST /play/v1/sessions:close`, operation `closeSession`: `200`
  `{"status":"closed"}`, then every call with the session's tokens answers
  `401 SESSION_REVOKED`, a repeat included). The Wrapper sends the close when
  the player leaves, and:
  - **When it leaves.** The lobby control (W-49e, W-49f) and the page's
    `pagehide`, every one, persisted or not. `visibilitychange` is not a leave
    (a tab switch). A page restored from the back/forward cache (`pageshow` with
    `persisted`) after a close shows the session-ended state and makes no call
    with the old token. No `se.operator/1` message asks the Wrapper to close (an
    operator ends a session with its own server-side revoke), and no new
    `se.controller/1` message tells the game: its frame is hidden and torn down
    as on any session end (W-7).
  - **One close per session.** The session is over as in W-7 the moment `close`
    is called, also while the close waits for a refresh (below): signing stops,
    no round verb is sent, the refresh schedule stops, and the action key is
    discarded; only the close itself keeps the token, to send it, and drops it
    once the answer is in. No other Play API call is made with that token. The
    lobby and `pagehide` together send one close, and a session that had already
    ended sends none. (The kit speaks REST only: no socket is open to close.)
  - **The lobby control.** A plain click on it sends the close, and then
    navigates by the control's own anchor (its URL, `target`, and `rel` are
    W-49e's), when the close has answered whatever the answer is, or after
    `LOBBY_CLOSE_WAIT_MS`, 500 ms, whichever is first. A modified click (Ctrl,
    Meta, Shift, Alt, or a middle click) opens another page and the player
    stays: nothing is sent. A close with a round in flight is sent all the same,
    with no confirmation: the round settles on the backend, and the next launch
    shows it as `previousRound` (W-40a); the lobby is not offered while a start
    or cash-out call is in flight (W-49f), so this is a page leave.
  - **The fetch.** Every close, the lobby's too, is a `fetch` with
    `keepalive: true` over the configured Play API (HTTPS), since the lobby
    navigates the same tab and its 500 ms bound can cut a plain fetch;
    `navigator.sendBeacon` cannot send the `Authorization` header.
  - **The page leave.** It is sent at once, with the latest token held, waits
    for no refresh, and is never resent.
  - **The answer.** `200`, or `401 SESSION_REVOKED` or `401 SESSION_EXPIRED` on
    the latest token while it is before its `tokenExpiresAt`, mean the session
    ended: success, no error, and no new-launch request. A `401 SESSION_EXPIRED`
    on a token past its `tokenExpiresAt` confirms nothing (the close did not
    run), so it is `failed`, not unconfirmed, and is not resent. A
    `401 UNAUTHENTICATED` is unconfirmed: one resend with the latest token at
    most (never on a page leave), and otherwise the session is treated as lost,
    which it already is. A failure (the network, a `503`, a timeout) is not
    shown and not retried on a page leave; the session ends by its idle timeout,
    as before. The latest token is the one the refresh loop keeps current before
    `tokenExpiresAt` (W-6). A refresh revokes the session's other tokens, so a
    close never goes while one is turning the token into another: the lobby's
    close waits for the refresh in flight (inside the same 500 ms bound), and
    goes with the token it made, or with the held one if it failed; and a
    `401 SESSION_REVOKED` or `SESSION_EXPIRED` answered for a token that a
    refresh replaced meanwhile is unconfirmed (it proves nothing). A page leave
    never waits, also when it comes while the lobby's close is waiting (the
    close then goes at once with the token held, as a leave, never resent): its
    answer is never acted on, and a leave that races a refresh may leave the
    session to its idle timeout. The refresh's answer is kept either way, so the
    token it made is the only one the close can use.
  - **No secret.** The close is made by the shell, which holds the token (W-6);
    nothing of the token reaches a log, a message, or an error.

### Operator embedding

W-49 to W-49g: `frame-ancestors` as the primary control and the Wrapper's own
checks as defense in depth; direct embedding only; the `se.operator/1` protocol
(`hello`, `welcome`, `resize`) with its operator-first, record-then-check
handshake, which gates the redeem, the start, and every signature where
`location.ancestorOrigins` is missing, and is optional where that list proves a
single listed parent
([ADR-011](../decisions/ADR-011-no-hello-where-the-parent-is-proven.md)); the
lobby and deposit as navigations to the Snapshot's `context.links`, and the
states that offer them; the embedding page's opener policy (W-49g, from RFC-006:
no COOP `same-origin`); the refusal reasons; and T-9a's test plan
([RFC-001](../rfcs/active/RFC-001-operator-launch-contract.md),
[ADR-006](../decisions/ADR-006-the-operator-protocol-se-operator-1.md),
[ADR-016](../decisions/ADR-016-the-operator-protocol-se-operator-2.md)). See
[`wrapper/operator-embedding.md`](./wrapper/operator-embedding.md).

### Configuration

The Wrapper's build is the same for every environment. One **environment
configuration document**, served from the SE origin and validated against a
schema in this repository at boot, supplies the environment's values. It holds
only public values; the Wrapper refuses to start on an invalid document.

| Field                  | Meaning                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `environment`          | `production`, `preview`, or `local`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `playApiBaseUrl`       | the Play API base, ending with `/play/v1`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `verifyBaseUrl`        | the verify page base, the Wrapper's origin plus `/verify` (W-39, [verify-page.md](./verify-page.md) V-1)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `verifyApiBaseUrl`     | required: the verify API base, ending with `/verify/v1`, which the verify page reads ([verify-page.md](./verify-page.md) V-3, D-4); its origin is the Wrapper's own (V-3a, D-10: the verify API is read same-origin only); the Wrapper validates it and does not use it at run time; the validated document keeps it for the verify page's header policy (`verifyContentSecurityPolicyFor`)                                                                                                                                                                                                                                                 |
| `runtimeSigner`        | the pinned address of the engine's signer, which signs the commitment and the receipt (W-75, W-84)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `demoSigner`           | optional: the pinned address of the demo key, which signs the commitment and the receipt of a demo round (W-102, ADR-021); its domain is derived, `chainId` 0x44454D4F with `verifyingContract` the `demoSigner`; never in `earlierPins`                                                                                                                                                                                                                                                                                                                                                                                                    |
| `registryDomain`       | the pinned `chainId` and `verifyingContract` of a config game's registry (W-84)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `drawRegistryDomain`   | optional: the draw registry's pinned `chainId` and `verifyingContract`, the domain of a book round's signed start (W-75); without it no start is signed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `gameOrigins`          | the allow-list of game origins D                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `operatorOrigins`      | the allow-list of operator page origins A                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `autoplay`             | optional and deprecated: it is validated in its released shape and ignored, never kept; autoplay's policy (its counts, its least interval, whether a run needs the player's loss limit) comes only from the Snapshot's `context.autoplay` (W-61; the backend's operator autoplay policy, ADR-072, by name only; the limits are client-side only: the Play API does not change and the server does not enforce them, and `requireLossLimit` makes the Wrapper and the shell ask for a limit, not a server-side compliance control; RFC-005; the policy from the Snapshot, RFC-010); with or without it, no Snapshot policy means no autoplay |
| `signingPageOrigin`    | optional: the signing page's origin ([signing-page.md](./signing-page.md), SP-2); without it no wallet delegation is offered (W-62, fail closed). Set for an environment only once its backend accepts `keyDelegation` on a start                                                                                                                                                                                                                                                                                                                                                                                                           |
| `acceptPendingNotices` | optional, `false` when absent: whether the Wrapper may offer a `pending` notice when no notice is `approved` (W-63); never `true` in production                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

**Staging runs as `preview`** (it moves no real money; ADR-008), and production
MUST set `environment: "production"`. The Wrapper reads no chain, so no RPC
endpoint is configured. `registryDomain` and `drawRegistryDomain` pin the
registries the commitment, the start, and the receipt are checked under. The
staging documents are written by the Pages deploy
([client-kit.md](./client-kit.md#the-pages-sites-configuration)).

The schema, as the Wrapper validates it at boot (`apps/wrapper`,
`validateEnvironmentConfig`):

| Field                  | Shape                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `environment`          | one of the three strings                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `playApiBaseUrl`       | an absolute URL, `https:` (or `http:` on a loopback host in a `local` document only), with no credentials, query, or fragment, whose path ends with `/play/v1` (no trailing slash)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `verifyBaseUrl`        | an absolute URL under the same rule, any path                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `verifyApiBaseUrl`     | required, never derived or defaulted (verify-page.md D-4): an absolute URL under `playApiBaseUrl`'s rule whose path ends with `/verify/v1` (no trailing slash), on the Wrapper's own origin: another scheme, host, or port is refused (`invalid-verify-api-base`; verify-page.md V-3a, D-10). The Wrapper accepts it and does not use it at run time; the validated document keeps it for `verifyContentSecurityPolicyFor`                                                                                                                                                                                                                                                                                                  |
| `runtimeSigner`        | a non-zero address (the shell's rule)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `demoSigner`           | when present, a non-zero address (the shell's rule); `invalid-signer` at `demoSigner` otherwise                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `registryDomain`       | `{ chainId, verifyingContract }` (the shell's rule)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `drawRegistryDomain`   | optional: `{ chainId, verifyingContract }` under `registryDomain`'s rule (`chainId` an integer from 1 to 2^53 - 1, `verifyingContract` a non-zero address), else `invalid-domain` at `drawRegistryDomain`; the shell's rule (`validateChainConfig` validates it, and the Wrapper exposes the shell's value). Never derived from `registryDomain` or an entropy chain. The verify page validates it by the same rule (V-3)                                                                                                                                                                                                                                                                                                   |
| `gameOrigins`          | a non-empty list of distinct origins, each written as `URL.origin` serializes it, `https:` (or loopback `http:` in a `local` document only)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `operatorOrigins`      | a list of distinct origins under the same rule; it may be empty (no page may embed the Wrapper)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `autoplay`             | optional, deprecated and ignored: `{ counts, minIntervalMs }` and no other key, the released shape: `counts` 1 to 8 whole numbers from 1 to 1000, strictly ascending; `minIntervalMs` a whole number from 0 to 600 000 (the shell's bounds). It is validated and then dropped: it never reaches the configuration the Wrapper keeps and turns nothing on (W-61: the policy is the Snapshot's `context.autoplay`). Present and malformed, it refuses the document (`invalid-autoplay`, naming the field only), and so does a key beyond the two (`requireLossLimit` and `operators` included, never released); the verify page validates it by the same rule and does not use it (V-3). The staging Pages deploy writes none |
| `signingPageOrigin`    | optional: one origin written as `URL.origin` serializes it, `https:` (or `http:` on a loopback host in `local` only), else `invalid-signing-page-origin`; its comparison key (the last two labels of its host, W-37, ADR-007) is not the Wrapper's own origin's (`signing-page-same-site`; two different loopback origins in `local` excepted, as for W-37; an origin equal to the Wrapper's own is refused in every environment, loopback included); and it is not the origin of `verifyBaseUrl` nor an entry of `operatorOrigins` or `gameOrigins` (`overlapping-origins`, at `signingPageOrigin`). Each issue names the field, never the value. The verify page validates it by the same rules and does not use it (V-3) |
| `acceptPendingNotices` | optional: a boolean, else `invalid-accept-pending-notices`; `true` with `environment: "production"` is `pending-notices-in-production`. It is allowed without `signingPageOrigin` and then changes nothing. The verify page validates it by the same rules and does not use it (V-3)                                                                                                                                                                                                                                                                                                                                                                                                                                        |

**The wallet delegation's two fields** (W-62, W-63). `signingPageOrigin` turns
the delegation on for the environment, and `acceptPendingNotices` lets a
`preview` or `local` environment offer a `pending` notice while none is
`approved`. Both are written by the Pages configuration job from one set of
inputs, with the signing page's own document, so the two cannot disagree
([client-kit.md](./client-kit.md#the-pages-sites-configuration),
[signing-page.md](./signing-page.md), SP-15). A document without them is valid
and offers no delegation. Production's document never carries
`acceptPendingNotices: true`, and production offers no delegation until a
release vendors an `approved` notice (W-62).

**The draw registry's domain** (W-75). `drawRegistryDomain` pins the EIP-712
domain under which a signed-start book round's `StartIssued`, `PlayerStart`, and
`StartReceived` are signed, with `runtimeSigner` as the engine's signer. It is
optional; a document without it signs no start. The Pages configuration job
writes it into both sites' documents from `PAGES_CHAIN_PINS`
([client-kit.md](./client-kit.md#the-pages-sites-configuration)); the backend's
preview document emits it under the same name.

The Wrapper reads no chain: `registryDomain` (config games) and
`drawRegistryDomain` (book games) pin the domain under which the commitment, the
start, the receipt, and a config round's actions are checked and signed (W-84,
W-86), with `runtimeSigner` as the engine's signer. A chain-reader field (for
example `rpcEndpoints`) is refused as `unknown-field`, as any other unknown
field is.

Any other top-level field is refused. That includes `earlierPins`, which only
the verifier site's document carries and only the verify page reads
([verify page](./verify-page.md), V-3b): the Wrapper's document never has it,
and the Wrapper checks a round only under the current pins (W-84). A document
with it is refused as `unknown-field`, as any other. On any issue the Wrapper
shows the configuration-error state and opens nothing; this includes the
**disjoint-origins rule** (RFC-001): `operatorOrigins` and `gameOrigins` share
no entry, and neither holds the Wrapper's own origin (the SE origin, the page's
own origin, never a value of the document), so no origin is both an embedder and
a game; a breach is the issue `overlapping-origins`, naming the field
(`operatorOrigins` for an operator origin that is a game origin or the SE
origin, `gameOrigins` for a game origin that is the SE origin)
([Operator embedding](./wrapper/operator-embedding.md#security)). A document
that cannot be reached (no response) shows the connection-problem state and is
read again at the slow rate (W-35) and when the browser comes back online; an
error status or a body that is not JSON is the configuration-error state. The
document is fetched with no credentials, no cache, and no redirect, and times
out after 15 s (W-43). It is read from `./environment-config.json`, relative to
the Wrapper's page: each Pages site serves its own `environment-config.json`
next to its page, written by the deploy
([client-kit.md](./client-kit.md#the-pages-sites-configuration)). The values are
configuration, never in this repository.

## Errors and edge cases

| Case                                                                                                                                                                  | Behavior                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The launch URL carries no launch code in its fragment (absent, empty, more than 128 characters, or only in the query string)                                          | No redeem call; the session-ended state with the relaunch instruction (W-1a). A query-string code is never read, forwarded, or stored (W-1)                                                                                                                                                                                       |
| The launch code is invalid, expired, or already used                                                                                                                  | The API refuses the redeem; the Wrapper shows the session-ended state with the relaunch instruction (W-2). It cannot tell the cases apart                                                                                                                                                                                         |
| The page reloads mid-round                                                                                                                                            | A new launch is needed; the key and token are gone (W-11). The round runs to its time limit                                                                                                                                                                                                                                       |
| The Snapshot says `active` but a check failed                                                                                                                         | The game is never shown (W-84); nothing is signed and the round shows the failed-round state (W-88)                                                                                                                                                                                                                               |
| The Snapshot stays `starting`                                                                                                                                         | W-35 polling; the round is voided by the server's deadline and the Snapshot shows `idle` with a typed error; nothing was signed                                                                                                                                                                                                   |
| The game sends a pick for a step that is not current                                                                                                                  | `reject: not_legal`; nothing is signed                                                                                                                                                                                                                                                                                            |
| Two `action` messages arrive before the first resolves                                                                                                                | The second gets `reject: busy`                                                                                                                                                                                                                                                                                                    |
| The player asks to start or cash out again before the first answer                                                                                                    | The UI ignores the second request, and the shell refuses it (`busy`): one `start` or one cash-out is sent, so a late answer never replaces the round the shell holds (W-22, W-24, W-36)                                                                                                                                           |
| The player asks to start while the round the shell holds is not over                                                                                                  | The shell refuses it (`round-exists`) and sends nothing; a Snapshot that shows the round over, `idle`, or another round lets the next start through (W-15, W-22)                                                                                                                                                                  |
| The response to a `continue` is lost                                                                                                                                  | W-16: resend the same bytes and key, or read the Snapshot                                                                                                                                                                                                                                                                         |
| The response to a start (the bet) is lost, or it is answered `UNAVAILABLE`, `INTERNAL`, or a 503 with no problem body                                                 | W-83, W-84: the bet is never sent again; the shell reads the Snapshot and recovers the round the engine made, or finds none and drops the seed; a failure is shown as a first failure is                                                                                                                                          |
| A signed `continue` or `cashOut` is answered `INVALID_ARGUMENT` or `STALE_ACTION`                                                                                     | W-19: a final answer, not resent; read the Snapshot before any new signature; never a second signature at that sequence                                                                                                                                                                                                           |
| The clock of the device is wrong                                                                                                                                      | W-6's offset correction from the `Date` header; a skew beyond a configured limit is shown as a notice, and the Wrapper still refreshes by the server's deadline                                                                                                                                                                   |
| The game origin is not in the allow-list, is the SE origin, or shares its comparison key (last two labels) with the SE origin, two loopback hosts in `local` excepted | The game is not mounted (W-37)                                                                                                                                                                                                                                                                                                    |
| The game's `hello` does not declare `steps` and all seven statuses                                                                                                    | The generic "game not compatible" error; nothing more is sent to or accepted from the game (W-38)                                                                                                                                                                                                                                 |
| The game sends a pick while the round is not playable (not `active`, or the commitment check not passed)                                                              | `reject: not_active`; nothing is signed (W-38)                                                                                                                                                                                                                                                                                    |
| The game sends a pick while the round is not ready                                                                                                                    | The game was never sent the round's `active` Snapshot (W-38's hold) and the frame is inert (W-58); a pick that arrives anyway gets `reject: not_active`, and nothing is signed ([The single screen](./wrapper/the-single-screen.md))                                                                                              |
| The player picks while a typed error or a connection problem shows                                                                                                    | The shell's gate decides: `busy` while an action is pending, `not_active` while signing is held (W-19), otherwise one signed move confirmed only by a Snapshot; the bar says "Waiting for your move to be confirmed." while it is pending ([The single screen](./wrapper/the-single-screen.md#a-pick-during-an-error-or-offline)) |
| The Wrapper is framed by an origin not in `operatorOrigins`                                                                                                           | Where `location.ancestorOrigins` exists, it refuses to start; everywhere, a `hello` from an unlisted origin unlocks nothing, and nothing is redeemed or signed (W-49a, W-49c)                                                                                                                                                     |
| The Wrapper is framed through another page (`window.parent !== window.top`)                                                                                           | The configuration-error state; nothing is redeemed or signed (W-49a)                                                                                                                                                                                                                                                              |
| A framed Wrapper whose parent's origin is not proven (no `location.ancestorOrigins`) gets no valid `hello` within the handshake timeout                               | The configuration-error state, final for the page; a late `hello` is ignored and the launch code is never sent (W-49c)                                                                                                                                                                                                            |
| The Snapshot's lobby link is not on `operatorOrigins`, or a link fails the URL rule                                                                                   | No control for that link; the Wrapper never builds or guesses a URL (W-49e)                                                                                                                                                                                                                                                       |
| The signing window is blocked (`window.open` answers `null`), or sends no `ready` within 10 s                                                                         | "The signing window could not connect. Close it if it opened."; play goes on undelegated, and the entry stays (W-66, W-69)                                                                                                                                                                                                        |
| The player closes the signing window before it answers                                                                                                                | `declined`: no error, and the entry stays (W-66)                                                                                                                                                                                                                                                                                  |
| A delegated start is answered 422 `KEY_DELEGATION_*`                                                                                                                  | Nothing started; "Sign again" or "Continue without", and no start until the player chooses (W-71)                                                                                                                                                                                                                                 |

## Security

The key and the token are the assets. What may never happen is in W-3, W-4, W-10
to W-13, W-37, W-38, W-41, and W-49, tested by T-9, T-9a, T-13, and T-18. The
secrets live in one closure in memory, never in storage, a URL, a log, the DOM,
or a message. The game is untrusted, sandboxed on another origin, and talks only
through a closed, origin-checked message set. The operator page has its own
closed protocol and can unlock the Wrapper, nothing more. The Wrapper checks the
engine's signed commitment (W-84) before it signs, and never talks to a wallet
(W-67, W-68). Residual risks: a listed operator that disguises the Wrapper has
no technical control
([Operator embedding](./wrapper/operator-embedding.md#security)); the delegation
design's are in [signing-page.md](./signing-page.md#security).

## Observability

The Wrapper sends **no telemetry to the backend**: no analytics, no error
reporting, no third-party script. Support works from the problem's `requestId`
shown in the error states (W-41). Console output is `warn` and above, redacted
(W-4), and holds no document.

The session (open, token refresh, round use cases, autoplay W-61, the grants
read W-74) and the wallet delegation (W-73) log nothing and emit no event
outside the page; the bar's session summary (RFC-005) is in memory only. Through
the shell's redacting logger, all at `warn`:

- `config.refused`, once per issue of a refused document, with the issue's
  `code` only (never a value);
- `embedding.refused` when a framing is refused (W-49), with its reason `code`
  only (never an origin): `ancestor-not-allowed`, `ancestor-masked`,
  `ancestors-unknown`, `nested`, `operator-not-allowed`, `handshake-timeout`
  ([Operator embedding](./wrapper/operator-embedding.md#what-is-logged));
- `config.unreadable`, with the HTTP `status` when there is one;
- `config.unreachable`, with no field.

## Test plan

The suites live in this repository
([client-kit/testing-and-ci.md](./client-kit/testing-and-ci.md)). The backend
owns the vectors. Unit, component, and e2e suites run against the in-repo fake
Play API (`pnpm check`, the `e2e-fake` job): deterministic and hermetic, with an
injected clock, a seeded random source, no network beyond the fake, and no real
key. The **preview-stack e2e** (T-10 to T-12, AC1) is not hermetic, runs from
the backend-owned job via `pnpm test:e2e:preview` (one Playwright project,
`preview`), and is never part of `pnpm check`
([runbook](../runbook/preview-e2e.md)).

| ID    | Level                                             | What it proves                                                                                                                                                                                                                                                                                                                                       | Covers         |
| ----- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- |
| T-1   | unit, `signing`                                   | the contracts repository's `test/vectors/signing.json` vectors (domain separator, type hashes, `T_n`, digests, signatures, the registry authorizations, and the nine full rounds of `closes` with their `closed` and `canceled` hashes)                                                                                                              |
| T-2   | unit, `signing`                                   | the worked-round vectors, and the negative cases: high `s`, bad `v`, wrong length, zero address, a changed `previous`                                                                                                                                                                                                                                | AC2, W-21      |
| T-3   | unit, `signing` and `shell`                       | Sign then Recover round trips for random digests from a seeded source; signing is deterministic; key generation draws 32 bytes from the injected random source, redraws a zero or out-of-range value                                                                                                                                                 |
| T-4   | unit, `shell`                                     | the transcript: sequence and `previous` chaining; the same signed bytes and `idempotencyKey` on a resend; never two different actions at one sequence under a randomized sequence of failures, and retries                                                                                                                                           |
| T-4a  | unit, `shell`                                     | session open: the launch code is read only from the fragment and removed from the URL before the first request and the first log line; a launch URL whose raw `location.hash`, without the `#` and not decoded                                                                                                                                       |
| T-4b  | unit, `shell`                                     | the signing flows: `start` carries a fresh `idempotencyKey`, the bet copied from the Snapshot's `Amount` fields, the hash of the player's seed, and the key address (W-22, W-36, W-83); a `start` with no response, a 503                                                                                                                            |
| T-5   | unit, `snapshot`                                  | every `valid/` and `signature/` vector validates and every `invalid/` vector fails at its `failsAt` pointer (its first issue there, and every issue at that pointer or below it), with the `snapshot` package's evaluator                                                                                                                            |
| T-5a  | unit, `shell`                                     | the Snapshot is the only source of state: members of the objects the schema leaves open are ignored, a field the schema does not allow is rejected before the shell reads it, an absent field is not read as hidden state                                                                                                                            |
| T-6   | unit/component, Wrapper                           | every `valid/` Snapshot renders without error and in the state the status table gives, with no hidden-field access; `closeReason` is shown beside the status and `won` shows no credit wait                                                                                                                                                          |
| T-6a  | unit, `snapshot` and Wrapper                      | money: amounts above 2^53 and at 2^256 - 1 are compared as `bigint`, `formatted` is displayed as the figure, then the currency code (`apps/wrapper/src/amount-text.test.ts`, and the strict e2e helper `e2e/tests/harness/shown-amount.ts`), no number type is used for an amount, and `normalized` is never used for a decision                     | W-34, W-48     |
| T-7   | unit, `shell`                                     | the token schedule (W-6): refresh point from a fixture's `tokenExpiresAt`, single flight, lost response retried, no keep-alive calls (W-8); a retryable refresh failure is retried with bounded backoff while the old token is valid                                                                                                                 |
| T-7a  | unit, `shell`                                     | redaction: the key, token, and launch code types print `[redacted]` under `String`, `JSON.stringify`, template literals, and the inspect hook; errors and log lines carry no header or body; nothing returns the key                                                                                                                                 |
| T-8a  | unit, `shell` and Wrapper                         | configuration and timeouts: in the Wrapper's poller, polling backoff while `starting` or `resolving`, the slow rate after a long wait, and a stop at a terminal status or session end; in the Wrapper's validator                                                                                                                                    |
| T-9   | unit, `shell`                                     | the controller boundary: wrong `source`, wrong origin, bad schema, unknown `type`, a string, and an extra field are ignored; a game origin off the allow-list, equal to the SE origin                                                                                                                                                                |
| T-9a  | unit and e2e                                      | operator embedding, by the test plan in [Operator embedding](./wrapper/operator-embedding.md#the-test-plan-for-t-9a): source and origin, the closed `se.operator/1` schema                                                                                                                                                                           |
| T-10  | e2e, browser                                      | a **win**, against the in-repo fake and, in the backend's job, against the preview stack: the start, the move, the commitment check (W-84), and the payout (`formatted`), the round id                                                                                                                                                               |
| T-11  | e2e, browser                                      | a **loss**, against the in-repo fake and, in the backend's job, against the preview stack (W-31, W-34); with the fake, the next round is started from the loss's result with a chosen bet (a second `startRound` carries that bet)                                                                                                                   |
| T-12  | e2e, browser                                      | a **cash-out** (needs a game with more than one step); and the last surviving move, after which the round is `won` and nothing is signed. **Preview run**: the first tile of row 0 is picked until a pick survives (at most 40 rounds)                                                                                                               |
| T-13  | e2e, browser                                      | **no secret** after a whole session (launched through the fragment, so no launch code is ever in a request URL), a reload, and the session's end: no launch code, play token                                                                                                                                                                         |
| T-14  | e2e + automated audit                             | accessibility: an axe scan of every status and error state, and keyboard-only play of a round, with a visible focus indicator and no keyboard trap                                                                                                                                                                                                   |
| T-14a | e2e, browser                                      | live regions and visual rules: a status change is announced through a polite live region and an error through `role="alert"`; focus moves to the result or error heading only after the player's own action, never after a poll                                                                                                                      |
| T-14b | e2e, browser                                      | the HUD's accessibility, in `pnpm check:a11y`: axe (WCAG 2.2 A and AA) passes the idle bar, Turbo on, the menu open, an alert, a result, and the receipt open, at 1280 and 320 CSS px; under forced colours the start control keeps a visible edge                                                                                                   |
| T-15  | e2e, browser                                      | offline: the network is cut during `starting`, during `resolving`, and during a signed action; the connection-problem state appears, the round is not lost, and no second action is signed at the sequence                                                                                                                                           |
| T-16  | e2e, browser                                      | typed errors: each row of the W-42 table with a fake Play API that returns it, and each degraded state of W-44 shown distinctly; `INSUFFICIENT_FUNDS` under "Balance too low" with its line and the deposit link as the alert's action                                                                                                               |
| T-17  | e2e, browser                                      | two tabs: the second tab of one session does not get the lock and does not sign                                                                                                                                                                                                                                                                      | W-14           |
| T-18  | e2e, browser                                      | the sandbox: a malicious test game at D, mounted by the Wrapper at an idle round, gets a SecurityError for each read of the parent's document, storage, cookie, location, and IndexedDB                                                                                                                                                              |
| T-20  | unit/component and e2e, Wrapper                   | a Snapshot dropped for a lower `version` (W-29) where no poll runs is read again (W-35): in component tests, a move's dropped result and the start's dropped `starting` from an ended round are read again and the read taken is shown                                                                                                               |
| T-21  | unit/component, Wrapper                           | the balance after the page returns (W-49f): a `visibilitychange` to visible at `idle` or on a round's result reads the Snapshot once after a 1 s debounce, merges events that come together, never polls                                                                                                                                             |
| T-22  | unit, `shell` and `snapshot`                      | a book round: every `valid/book-playback-*` and `valid/book-lifecycle-*` vector is accepted by the validator and narrows with `isPlaybackPresentation`, and every `invalid/book-rtp-*`, `invalid/book-status-*`                                                                                                                                      |
| T-23  | unit/component, `shell` and Wrapper               | the book round view and the boundary (RFC-003): each status of W-54 (`idle`, `starting`, `won` with `payout` 194 shown as its `formatted`, never computed from `payoutMultiplier`, and `lost`), the RTP line                                                                                                                                         |
| T-24  | e2e, browser                                      | a **book round** on the fake Play API: the session opens on an idle book Snapshot with its RTP line in the bar                                                                                                                                                                                                                                       |
| T-25  | unit/component, Wrapper                           | the single screen (W-57, W-58): for each row of W-57's table, the frame's visibility and `inert`, the overlay's form and heading, the bar's slots, and the enabled controls, as pure functions of the UI's state                                                                                                                                     |
| T-26  | unit, `shell`                                     | W-38's hold, applied by the session: at each hand-off (`show` and `mountGame`) a config round's `active` Snapshot is given to the bridge only when its round is the session's current round with the verdict `ready` and not out of sync                                                                                                             |
| T-27  | e2e, browser                                      | filling the box (W-57): in operator boxes of 1280 by 720, 1142 by 620, 800 by 600, and 400 by 900 CSS pixels the Wrapper fills the box exactly, with no scroll bar, in every state of a round to a win, a loss, and a typed error                                                                                                                    |
| T-28  | unit, `shell` and Wrapper                         | `RoundState.pending` (W-16): absent before any action; `move` (or `cash-out`) from the signature, before the send, while the signer's phase is `open` or `adopted`; absent once a Snapshot shows the action applied                                                                                                                                  |
| T-29  | component, Wrapper                                | the bet stepper (W-31, RFC-005 section 2): W-31's options in ascending order, preset to `defaultBet`, never a value between two; minus and MIN disabled at the lowest, plus and MAX stopping at the highest affordable option                                                                                                                        |
| T-30  | unit/component, Wrapper                           | the round receipt (W-59, W-39, W-40): its short label per state ("Fairness", "Checking…", "Checked", "Not verified"), no id on the button even after the round ends, a chevron in every state                                                                                                                                                        |
| T-31  | unit, `shell` and Wrapper                         | autoplay (W-61): book rounds only; the policy read only from the Snapshot (`autoplayPolicyOf`: frozen; off with no Snapshot, on a `se.snapshot/1` Snapshot, on a steps game, without the field, and with counts that are descending, repeated, or out of order)                                                                                      |
| T-32  | component, Wrapper                                | the bar's controls (RFC-005 sections 4, 5, 8): Space starts a round only while the focus is on the bar itself, never on a control, never a cash-out; the start control's tooltip and `aria-keyshortcuts`                                                                                                                                             |
| T-33  | unit, `shell` and Wrapper                         | the `inset` capability (W-38, RFC-005 section 1): `capabilities` parsed from a closed list, an unknown, repeated, empty, or accessor-built list refused; `layout` right after a capable `hello`, after the `snapshot` due                                                                                                                            |
| T-34  | e2e, browser                                      | the bar in the browser (RFC-005): from 62rem one line with one centre line, 5.5rem tall, floating over the apron, never over the frame; a result's status slot fitting with no overflow at 400 and 1280 pixels                                                                                                                                       |
| T-35  | unit, Wrapper                                     | the bar's contrast (W-47, RFC-005 section 9): one dark theme; text and labels at 4.5:1 on the bar, its controls, its popovers, and the page; the start control's label on the accent and when busy                                                                                                                                                   |
| T-36  | e2e, browser                                      | the play token's lifecycle on the release bundle: with the redeem's `tokenExpiresAt` 15 minutes after its `Date` header, and the device's clock 47 min 13 s behind that header                                                                                                                                                                       |
| T-37  | unit, `signing`                                   | `KeyDelegation`'s typed data (RFC-006): the type string and type hash, the chainless domain and its separator, and the struct hash and digest computed from `noticeHash`                                                                                                                                                                             |
| T-38  | unit, `signing`                                   | the wallet's `KeyDelegation` signature (RFC-006): the vendored accepted vector's signature recovers to its wallet, returned in EIP-55 with the signature unchanged; the same signature in uppercase, with `v` 0                                                                                                                                      |
| T-43  | unit, `play-client`; component, Wrapper; e2e fake | the start's delegation ([The `play-client` request layer](./client-kit/the-play-client-request-layer.md)): `startRound` sends `keyDelegation` as given, byte for byte, and a start without it has no such field                                                                                                                                      |
| T-44  | unit, `shell`                                     | the delegation use case and `se.delegation/1`, the Wrapper's side ([The `shell` package](./client-kit/the-shell-package.md), W-62 to W-71): the action key generated at the session's open once the lock is held                                                                                                                                     |
| T-46  | unit/component, Wrapper                           | the Wrapper's side (W-62 to W-71): the menu item's four conditions (each one false hides it: no notice or no `signingPageOrigin`, an open round, a `playback` Snapshot, `(pointer: fine)` or `(hover: hover)` not matching) and its "Signing window open" and "Wallet linked for this session" forms (both shown whatever the two media queries say) |
| T-47  | unit/component, signing page                      | the signing page (S6b; [signing-page.md](./signing-page.md)): with no opener, the lost-connection state and no configuration read, discovery, or message                                                                                                                                                                                             |
| T-48  | unit, tools                                       | the configuration job (S6b; [client-kit.md](./client-kit.md#the-pages-sites-configuration)): with `PAGES_SIGNER_ORIGIN` set                                                                                                                                                                                                                          |
| T-49  | build checks, tools                               | the release and the deploy (S6b; SP-13 to SP-15): the Wrapper's release output holds the signing page under `signer/` with SRI on every script and stylesheet under `signer/`, its files in the manifest                                                                                                                                             |
| T-50  | e2e, browser                                      | the delegation in a browser, on the release bundle, against the fake Play API: the harness serves the release's `signer/` at its own origin on another registrable domain, under SP-13's headers from `headers.json`                                                                                                                                 |
| T-51  | unit, `signing`, `snapshot`, tools                | the vendored `key-delegation/v1` contract (RFC-006; [How the kit gets its contracts](./client-kit/how-the-kit-gets-its-contracts.md))                                                                                                                                                                                                                |
| T-52  | unit/component, `shell` and Wrapper               | the payout heading and accessible outcome (W-31, W-47, W-57): the shell gives the bet its start sent, for a config and a book round, and, when the start carried a `grantId` (a free bet), that grant beside it                                                                                                                                      |
| T-53  | unit, `play-client` and `shell`                   | the grants read (W-74): `listGrants` is a GET of `/grants` with the play token, repeated as a read is, answering the body as `unknown`, and with no `pageSize` or `pageToken` it sends no query; with them it sends them as the query                                                                                                                |
| T-54  | component, Wrapper                                | the free-bet picker (W-74): the switch appears only with a usable grant (none for an empty list, a failed read, or a session with no grants), is a `role="switch"` with `aria-checked`, a name, and a 44 px target; on                                                                                                                               |
| T-55  | e2e, browser                                      | a free-bet round in the Wrapper's release bundle against the fake Play API: the switch shows with the grant, turning it on fixes the bet and the start carries `grantId` and the stake                                                                                                                                                               |
| T-56  | component, Wrapper; e2e, browser                  | the session-ended notice (W-40a): it shows only (with the lobby control "Relaunch from the lobby" on the cover, after its lines, not in the bar) when a session that was open ended (a typed `SESSION_EXPIRED`, `SESSION_REVOKED`, or `UNAUTHENTICATED`, the session's end, or a read that finds it ended)                                           |
| T-56a | unit, play-client; unit, shell                    | the redeem's optional `previousRound` (W-40a): a redeem body with an unknown extra member still redeems and the answer carries no such member (the older-kit requirement, proved here; the reader reads named fields)                                                                                                                                |
| T-56b | component, Wrapper                                | the earlier round's view (W-40a): each status shows its words led by "As of launch" with the shortened round id, its copy control, and the verify link, which is the verify page's link of W-39 built from the round id                                                                                                                              |
| T-56c | e2e, browser                                      | reload, then relaunch (W-40a): a reload shows the session-ended cover with the relaunch line alone and no round (no session was open)                                                                                                                                                                                                                |
| T-57  | unit, Wrapper, verify page, and tools             | the draw registry's domain (W-75): `drawRegistryDomain` absent leaves the validated config without it and the Pages documents byte for byte as before; present, it is exposed typed (`chainId` a `bigint`, the address lowercase)                                                                                                                    |
| T-58  | unit, `signing`, tools                            | the `player-start/v1` signed start's cryptography                                                                                                                                                                                                                                                                                                    |
| T-60  | component, Wrapper                                | the Wrapper's views of a start's refusal and of the player's seed (W-81, W-42, W-48, W-59, W-83): the failure alert of a `SIGNED_START_FAILED` problem                                                                                                                                                                                               |
| T-62  | unit, `signing`, tools                            | the seed and its hash (W-83): the mix of a typed seed (1 to 64 bytes) and `fresh`, the seed hash, and the round seed equal the vectors byte for byte; the seed hash never equals `H(s)` for the vector inputs                                                                                                                                        |
| T-63  | unit, `shell`                                     | the commitment check (W-84; replaying `round-commitment/v1`, positive and negative)                                                                                                                                                                                                                                                                  |
| T-64  | unit, `shell`, Wrapper                            | the evidence store (W-85): the write order (seed before the bet, commitment before the start, start before the first send); only the closed list and the named keys are written                                                                                                                                                                      |
| T-65  | unit, `shell`, `play-client`                      | the start, the receipt, and the resend (W-86): the same signed bytes on every resend, the request carries no `Authorization` and no cookie-bearing credentials mode, a resend after a network error, a timeout, a 429                                                                                                                                |
| T-66  | unit, `shell`; component, Wrapper                 | the reveal check and the failed-round state (W-87, W-88): `H(s)` against the commitment's `secretHash`, the recomputed round seed for both kinds                                                                                                                                                                                                     |
| T-67  | e2e, browser                                      | a config round and a book round under `player-seed` in the release bundle, against the fake Play API answering from the vendored v2 vectors (the harness cannot sign for the engine): a bet with no answer                                                                                                                                           |
| T-68  | e2e, browser                                      | the session-ended page with an unfinished book start (resent and answered, W-89), the kept round listed on the session-ended card, each round's controls on one row at 1280 and full width at 360                                                                                                                                                    |
| T-69  | unit, Wrapper, tools; e2e, browser                | the verify link and the download hold the closed evidence list and never a token or a key (W-98)                                                                                                                                                                                                                                                     |
| T-70  | unit, `shell`, Wrapper, game; e2e, browser        | the `turbo` capability and `settings` (W-38, RFC-010): `turbo` accepted in the closed list alone or with `inset`, an unknown, repeated, or miscased capability still refused; `settings` with exactly `schema`, `type`, and `turbo`                                                                                                                  |
| T-71  | unit, `shell`, Wrapper, game; e2e, browser        | the `reveal` capability and `revealed` (W-38, W-101, ADR-019): `reveal` accepted in the closed list, a repeated or miscased one refused; `revealed` with exactly `schema` and `type`, and an optional lowercase UUIDv7 `roundId`                                                                                                                     |
| T-90  | unit/component, signing page; e2e                 | the signing page's look (SP-16 to SP-23; [the plan](./signing-page/the-look.md#test-plan-t-90))                                                                                                                                                                                                                                                      | SP-16 to SP-23 |
| T-91  | unit/component, Wrapper; e2e                      | the consent dialog's and menu entry's look (W-91 to W-96; [the plan](./wrapper/the-consent-look.md#test-plan-t-91))                                                                                                                                                                                                                                  | W-91 to W-96   |
| T-92  | unit, `shell`, Wrapper, game; e2e, browser        | overlapping book rounds (W-100, RFC-011): `overlap` accepted in the closed list; `rounds` sent once after `snapshot`, `layout`, and `settings`, depth 8 in a book session and 1 otherwise, never to a game without the capability                                                                                                                    |
| T-93  | unit/component, three pages; e2e                  | the HUD's balance, the menu's recent rounds, the start control, and the pressable controls (W-34, W-47, W-100): the balance shows the latest figure and never the word "Updating…"                                                                                                                                                                   |
| T-94  | unit, play-client, `shell`, Wrapper; e2e, browser | the session's close (W-103): a close sends `POST /sessions:close` with the bearer and no body, once; `200` and a `401 SESSION_REVOKED` or `SESSION_EXPIRED` before the token's deadline are "ended", a `401` past it confirms nothing                                                                                                                |

**The browser rows.** The e2e harness these rows run on is described in
[client-kit/testing-and-ci.md](./client-kit/testing-and-ci.md#the-e2e-harness):
the fake Play API, the seeded `crypto.getRandomValues`, the secret scan with its
negative test, the axe audit, and the network control, each with its own tests,
plus a smoke run on the Wrapper's release bundle and one on the reference game's
build in a stand-in host page. The Wrapper opens a session, so these rows run on
the release bundle against the fake. The rows that need a round the shell lets
play (T-10, T-11, T-12, T-13's round half, T-14, T-15, T-16's round errors) run
on the player-seed rounds of the vendored vectors, with the engine's commitment
and receipt the vectors' (the suite signs nothing; see the harness section for
what that proves and what it cannot), the key draw and the seed's `fresh` part
scripted by the seeded random source, read from `contracts`' test-only entry at
run time and never copied into a file (AGENTS.md). A row that cannot run is a
skipped `test.fixme`, never a passing one. The round rows install Playwright's
`page.clock` before the page loads and move the Wrapper's own timers (its polls
and the transport's retries) forward with it, so a poll or a retry comes at
once; the clock is not paused, so those timers also run in real time, and no
assertion depends on a timer not firing. A clock paused before load does not
stop the Wrapper: the session opens and a round plays to its result on it
(`t10-win.spec.ts` in Chromium, WebKit, and Firefox). What a paused clock stops
is anything waiting on a page timer the test does not move: every axe audit, and
the waits the round rows leave to real time (T-14's keyboard play, T-27's typed
error and its resize), so the round rows keep it running. T-36 audits nothing
and asserts when a call is sent, so it pauses the clock at the session's open
before the page loads, and the session opens to `idle` on it with the redeem's
answer at a known page time; the test alone then moves the clock, in one run
where no call is in flight, only once the page has read the answer it waits on,
and in 2 s steps where failures must time out, and reads each Play API call's
page time from a record the page keeps (a pass-through `fetch` it installs once
the session is open, which also marks each answer read). The round rows run with
tracing off (the key's bytes are an init-script argument, which a trace would
write to a file). T-9a runs in the Chromium, Firefox, and WebKit projects
against a fake operator page (`t9a-embedding.spec.ts`: an unlisted framer
refused with no redeem, a listed one welcomed, a silent one timed out, a nesting
page refused, the masking of `referrerpolicy="no-referrer"` recorded per engine,
and with the `frame-ancestors` header no Wrapper document for an unlisted
framer; `t9a-navigations.spec.ts`: the deposit with no opener or referrer and
the lobby navigating the top-level page; `t9a-operator-round.spec.ts`: a round
played to a win in the operator's iframe, with `resize`; every project's browser
has `location.ancestorOrigins`, Firefox's included, which is asserted), and the
path without `location.ancestorOrigins` is a component test.

The e2e suite runs in two places: against an in-repo fake Play API on every
change here, and against the SuperEngine preview stack from a job owned by the
backend repository that builds this repository at a pinned commit
([client-kit/testing-and-ci.md](./client-kit/testing-and-ci.md)).

## What this spec does not own

The backend's signed-action spec defines the items below and is owned and
versioned there; this spec records the published values the Wrapper uses and
defers to that spec for everything else.

| Item                                                                        | Where it stands                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the action grammar (`action` text, `path` encoding, row and tile numbering) | Published. A move is `pick row <r> tile <o>`, a cash-out `cash out`, a cancel `cancel` (kept for the verify page; the shell signs none). Numbers are canonical base-10 (no sign, no leading zero), words are separated by one space, and rows and tiles count from 0 (the Wrapper may show rows from 1, but it signs this form). A move's `path` is the steps survived so far, in order, then the step being played, with `r = len(path) − 1`; a cash-out's `path` is the steps survived; a cancel's is empty. A `path` entry is the step's `config.steps[].index` in the Snapshot; the tile goes only in the text (`tile <o>`), never in the path. Coin Flip's only move is `pick row 0 tile <o>` with path `[0]`; it has one step, so no cash-out. Any other spelling is refused, and a path that does not extend the survived path is refused with 400 `INVALID_ARGUMENT`.                                                                                                                                                 |
| the EIP-712 domain, the type strings, the type hashes                       | Published. `EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)`, `name` `"SuperEngine"`, `version` `"1"`, and the operator's registry chain and address (pinned in the environment configuration); the round's domain is sealed when the round is committed, and a request never names it. `PlayerAction`, `PlayerCashOut`, and `PlayerCancel` share the fields `(string action,uint8[] path,uint32 sequence,bytes32 round,bytes32 previous)`; their type hashes are `0xb27136af290533abb5d228ae9db36f09654573329adc8928893d2868e17069e9`, `0x4fcc4e30bede285e8cd1551115aee2f18030095285175588103a130a1b118c04`, and `0xacaf7a5ad98f54f1cf2ba32c94a782121894bc4306dbb28b7683c5ef579a9ce6`. `round` is the round id's `bytes32` form (its 16 UUID bytes, left-aligned and zero-padded): the shell reads it from the Snapshot's `proofs.createRoundAuth.newRound.roundId` once W-26 check 3 has matched it to `roundId`, and never takes it from a game request. No signed start exists (W-22). |
| `T_0`: its encoding and where the shell gets its inputs                     | Published: `keccak256(abi.encode(created, seedHash))`, recomputed from the commitment's record hash and the Snapshot's `seedHash` (W-18, W-86).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| the vectors for the above                                                   | `PlayerAction`, `PlayerCashOut`, and `PlayerCancel`: the signing vectors (with a `PlayerCancel` type hash and a `player-cancel` round); `PlayerCancel` also: the independent signer's `signed-action/coinflip-cancel` Snapshot vector. All are vendored in `contracts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| the `typedData` bytes the Play API passes to the engine                     | The canonical Protocol v1 encoding of `ActionTypedData`, in base64, as the vendored Play API document states it; the engine accepts only that encoding. Published: the canonical encoding is implemented by `signing`'s `encodeTypedData` and pinned by the vendored `typed-data/` vectors ([The cryptography](./client-kit/the-cryptography.md)).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| the backend's rejections and their stable error codes                       | A refused action changes nothing. The player sees `INVALID_ARGUMENT` (400) for a malformed, wrongly typed, unsigned, non-canonical, wrongly signed, or illegal action. The Play API document answers a move or a cash-out signed for a state the round has left (another action at a sequence already accepted, or a wrong `sequence` or `previous`) with a 409 `STALE_ACTION`; a stale cancel is a 400 `INVALID_ARGUMENT`, and a cancel never answers 409. W-19 handles both codes alike. A repeated move or cash-out is answered from the request log; a cancel never is, and a repeat of an accepted cancel is a 422 `FAILED_PRECONDITION`. The kit's rules follow them: after a 400 or a 409 to a signed move or cash-out, the shell reads the Snapshot before it signs anything else for the round (W-19), and the shell signs no cancel.                                                                                                                                                                                |

## References

- [client-kit.md](./client-kit.md) (the repository),
  [verify-page.md](./verify-page.md) (the page the verify link opens),
  [signing-page.md](./signing-page.md) (the page a wallet's delegation is signed
  on), [RFC-006](../rfcs/archived/RFC-006-wallet-delegated-action-key.md)
  (archived) and
  [ADR-012](../decisions/ADR-012-the-signing-page-on-its-own-origin.md) (the
  wallet delegation), [ADR-001](../decisions/ADR-001-toolchain-and-signing.md)
  (toolchain and signing decisions),
  [runbook/client-kit-release.md](../runbook/client-kit-release.md).
- Backend-owned contracts, by name and version: the Play API `/play/v1`
  (OpenAPI); the Snapshot schema `se.snapshot/2` with its golden vectors; the
  signed-action spec; the signing vectors (`test/vectors/signing.json` in the
  contracts repository); the verify API; the key-delegation contract
  `key-delegation/v1` (its notices and their vectors).
