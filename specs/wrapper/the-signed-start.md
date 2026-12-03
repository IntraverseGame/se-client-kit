# The signed start of a book round

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

Status: **accepted from
[RFC-008](../../rfcs/active/RFC-008-signed-start-for-book-rounds.md)**
(se-client-kit#320; the backend's player-seeded book start decision, ADR-068),
its question 1 decided on 2026-12-02 (W-75), its question 2 decided on
2026-12-02 (memory only, W-79). **Built:** the configuration field of W-75
(`drawRegistryDomain`, in the Wrapper's validator, the shell's
`validateChainConfig`, and the Pages configuration tool), `play-client`'s
`submitStart` (retry class `idempotent`), `signing`'s support for W-76, W-79,
and W-80 (`verifyStartIssued`, `playerStartHash`, `signPlayerStart`, and
`verifyStartReceived`, replaying the vendored `player-start/v1` vectors;
[The cryptography](../client-kit/the-cryptography.md)), and the shell's side of
W-75 to W-81 ([the `shell` package](../client-kit/the-shell-package.md)): it
reads `start` and `startReceipt`, runs W-79's checks, reads the slot, signs the
one start, submits it, and keeps its evidence in memory, and gives the Wrapper
the round's `signedStart` details, `startFailure`, and `setClientSeed`; and the
Wrapper's views of it (the round's details, the failure lines, and the refusal
line in the failure alert, W-81; the menu's "My seed", W-77); the verify page's
checks (V-24); and the browser suite's coverage (T-61, VT-21; the e2e harness's
signed start,
[Testing and CI](../client-kit/testing-and-ci.md#the-e2e-harness)). A Wrapper
built before the shell's support signs nothing for a book round (W-51): a
signed-start round it is given stays `starting` until the backend voids it at
its deadline.

A **signed-start book round** is a book round (W-50) whose `starting` Snapshot
carries the top-level `start` member of `se.snapshot/1`: the engine has created
the round and its secret `s`, committed to `s`, and waits for the player's
signed start before it binds the draw. Its result is fixed at bind from three
inputs: `s`, the player's client seed, and a finalized Solana slot's blockhash.
A config round, and a book round whose Snapshot never carries `start`, are
unchanged by this page.

**Release order** (RFC-008, Migration considerations): the backend publishes the
Play API, Snapshot, and signing contracts; the kit vendors them
([How the kit gets its contracts](../client-kit/how-the-kit-gets-its-contracts.md))
and ships the support below; then the backend turns signed-start book games on
per operator, once that operator's Wrapper supports them. A Wrapper without the
support fails closed: one whose vendored schema predates `start` refuses the
Snapshot (W-28), and one that accepts it signs nothing (above); either way no
wager is accepted, and the backend does not turn the flow on for it.

- **W-75. The draw registry's trust anchor** (RFC-008 question 1, decided
  2026-12-02). The shell checks the engine's statements on a signed start
  (`StartIssued`, W-76; `StartReceived`, W-80) and signs `PlayerStart` (W-79)
  under the operator's **draw registry** EIP-712 domain: `name` and `version` as
  for every SuperEngine domain
  ([What this spec does not own](../wrapper.md#what-this-spec-does-not-own)),
  and the `chainId` and `verifyingContract` the environment configuration pins
  in the optional top-level **`drawRegistryDomain`**
  ([Configuration](../wrapper.md#configuration)). Its shape and rules are those
  of `registryDomain`: `chainId` an integer from 1 to 2^53 - 1, and
  `verifyingContract` a non-zero address; a malformed one refuses the document
  (`invalid-domain`, at `drawRegistryDomain`). The trusted runtime signer is the
  configuration's `runtimeSigner`, the signer W-26 pins. The domain is never
  taken from a Snapshot, never derived from `registryDomain` or an entropy
  source's chain, and has no default: a configuration without
  `drawRegistryDomain` signs no start, and a Snapshot carrying `start` under it
  fails the round as a W-76 failure does. The field is optional so that
  documents written before it stay valid. The verifier's `earlierPins` entries
  may carry it too ([verify page](../verify-page.md), V-3b).

- **W-76. The issuance.** The `start` member is present only while the round
  awaits its signed start: `secretHash` (`H(s)`, the engine's commitment to the
  round's secret), `stake` (the reserved stake in base units, a decimal
  `uint128` string), `fallback` (`slot` and `blockhash`, the engine's finalized
  Solana block for this round), `expiresAt` (the backend's start deadline, an
  RFC 3339 timestamp), and `issued` (the runtime signer's signature over
  `StartIssued(bytes32 round,bytes32 secretHash,uint64 expiresAt)` under the
  draw registry domain). Before it generates or binds a client seed, the shell
  MUST verify `issued` (W-21's canonical signature rules) against
  `runtimeSigner` under W-75's domain, over the registry encoding of the round's
  `roundId`, `start.secretHash`, and `start.expiresAt` converted to whole Unix
  seconds (any fraction of a second discarded). That whole-second value is the
  **signed deadline**: every later deadline check uses it, never the text. The
  shell keeps the verified issuance with the round's evidence (W-27). Missing or
  invalid evidence means no signature, ever, for that round: the round shows as
  failed verification (as W-52's changed round does) and ends by the backend's
  rule. The issuance binds the commitment to the round and its deadline; it does
  not show when it was issued, or when the operator's debit was sent.

- **W-77. The client seed.** After W-76 passes, the shell takes the round's
  `clientSeed`: the 32 bytes the player set for the next start, or else 32 fresh
  bytes from `crypto.getRandomValues` (the session's `seedRandom` option, for
  tests). The player may set a seed from launch (`PlaySession.setClientSeed`:
  `0x` and 64 hex digits, or `undefined` to clear it; anything else is refused
  and changes nothing), before or after `H(s)` arrives, but the shell binds it
  into a start only after W-76. A player-set seed applies to the next signed
  start only: that start consumes it, and the following round gets a fresh
  generated seed unless the player sets one again (the kit's own choice). The
  shell never carries a seed over to another round on its own; a resend of the
  same round's start sends the same signed seed (W-80). A value the player
  repeats is the player's choice: the engine's fresh `s` and the round id keep
  each round's inputs distinct. Setting a seed is a player feature, not an
  integrity control. The Wrapper shows each round's client seed in the round's
  details (W-81's details). **"My seed"**: in a book game, the bar's menu holds,
  after the wallet delegation's item, a labelled text field "My seed" with the
  line "Applies to your next book round only.", a status line, and two controls,
  "Set seed" (the field's form's submit, so Enter sets it too) and "Clear seed".
  The field takes 64 hex digits, `0x` optional, any case, and surrounding
  spaces; the Wrapper sends `0x` and the digits in lowercase to `setClientSeed`
  and never checks the shape itself. A refused value is marked invalid on the
  field (`aria-invalid`), the status line reads "Enter 64 hex digits, with or
  without 0x.", and the seed set before stays. Otherwise the field shows the
  seed the next start will bind, and the status line reads "Seed set." or "No
  seed set: one is generated." The shell gives no getter for the seed: the
  Wrapper keeps the value it set and drops it once the shell's round, one it had
  not dropped a seed for, shows a signed start (`startHash`) bound with the
  player's seed (that start consumed it), and the field then reads empty. A
  start not signed (no slot, the deadline, an exception) leaves the seed held,
  and shown. The value is never logged. The popover stays a popover, not a
  dialog (W-57), and the field and its controls are native form controls in the
  menu's tab order. A config game has no such item.

- **W-78. The slot.** The shell takes a **finalized** Solana slot that has a
  block, and its blockhash, from its own endpoints: the configured `solana`
  source's endpoints and the `minRpcQuorum` quorum of W-26a and W-26b, read with
  `finalized` commitment; no future slot is targeted. It may sample before
  `start`. Before it signs, it checks the sample against its current finalized
  head: more than five slots behind means a fresh sample, and a freshness check
  or a refresh that fails means that sample is not signed. A usable kit sample
  is signed with `slotSource = 1`. When the kit cannot get one (fewer than
  `minRpcQuorum` endpoints answer, or they disagree), the shell uses the round's
  `start.fallback` with `slotSource = 2`; this replaces W-26a's and W-26b's
  failure ("could not verify the chain") for the slot read, which signs no
  cancel and fails no round. Where W-26a allows `minRpcQuorum` = 1, its degraded
  indicator and evidence apply to the slot read. With neither usable, nothing is
  signed. The five-slot check is a freshness heuristic only: the engine accepts
  a slot within `head − 10 ≤ slot ≤ head + 8` of its own finalized head, and its
  window is authoritative. A slot the engine refuses voids that round and
  cancels the reservation; the shell never signs a replacement start, and the
  player's next round chooses a new slot and seed. The tip check itself (W-26b)
  does not gate the signature. **The calls** (under RFC-007's rules for the
  browser's Solana reads, ADR-013, through the Wrapper's JSON-RPC transport):
  one read is the tip check's round of calls, `getGenesisHash` and `getSlot` at
  commitment `finalized` on every endpoint of the `solana` source, judged by
  W-26b's rule (it must pass: every answering endpoint reports the pinned
  genesis hash, at least `minRpcQuorum` give a final slot, and none lags by more
  than the source's margin), then `getBlock` of `h_low`, the lowest final slot
  (one every answering endpoint has finalized), with the engine's options
  (`commitment` `finalized`, `encoding` `json`, `transactionDetails` `none`,
  `rewards` `false`, `maxSupportedTransactionVersion` 0), on every endpoint that
  gave a final slot. Its `blockhash` is base58 decoded to its 32 bytes. At least
  `minRpcQuorum` must give one and all the same one; a skipped slot, a null
  block, fewer answers, or two different hashes is no kit sample. The sample is
  usable only within five slots of `h_top`, the head that read saw. The shell
  starts a read when a start is sent while the session's game is a `playback`
  one; before it signs, it reads the head again (the tip check's round of calls)
  and uses that sample only within five slots of the new `h_top`, otherwise it
  reads afresh, and a sample is used once. With no usable kit sample,
  `start.fallback` is used when its `slot` is a `uint64` and its `blockhash` 32
  bytes of hex; with neither, the round shows "could not verify the chain"
  (`startFailure: no-slot`).

- **W-79. The signed start.** The shell signs one `PlayerStart` with the
  session's action key under W-75's domain:
  `PlayerStart(bytes32 round,bytes32 session,bytes32 currency,uint128 stake,bytes32 secretHash,bytes32 clientSeed,bytes32 cluster,uint64 slot,bytes32 blockhash,uint8 slotSource)`.
  The vendored signing contract gives the exact encodings and the vectors
  `signing` replays (W-20): the `player-start/v1` vectors, vendored with
  `signing`'s support for this type
  ([The cryptography](../client-kit/the-cryptography.md)).
  - `round` is the registry encoding of the `roundId` the backend assigned, the
    one W-76 verified, never the start's idempotency key. A response, for a bet
    the shell already tracks, that names another round is not signed.
  - `session` is the shell's authenticated session, in the `bytes32` form
    `KeyDelegation.sessionId` uses (its 16 UUIDv7 bytes, left-aligned and
    zero-padded); the Snapshot's session MUST equal it. `currency` comes from
    the start's own `bet.unit`. The submission body (W-80) names the round in
    `roundId`; the session is carried only inside the signed `playerStart`,
    never as a separate field.
  - `stake` is checked, then signed: the start's `bet.value` times the cost of
    the verified package and mode, in exact `bigint` arithmetic on the cost
    fraction, MUST equal `start.stake` read as `bigint` (a base bet of `100` and
    a mode cost of `2` require `"200"`). Missing evidence, a mismatch, a product
    that is not a whole number of base units, or a value outside `uint128` means
    no signature. The signed amount is the checked one, never the base bet or an
    unchecked quote. **The cost's source** (decided 2026-12-02, PROVISIONAL
    until the human confirms it): no vendored contract carries a mode's cost
    (`BookConfig` has the package and the mode name only). The session takes an
    optional lookup `modeCost(packageHash, mode)`; without one the cost is 1,
    the base mode's cost in base bets, which holds only because the Wrapper's
    first version plays the game's one mode, its base mode (W-50). A lookup that
    answers no cost signs nothing.
    <!-- TODO(RFC-008, backend): a source for a priced (Stake) mode's cost, such as the mode cost on BookConfig or BookStart (a contract change to ask the backend for first), is needed before the Wrapper supports any mode beyond W-50's base mode. -->
  - `secretHash` is the verified `start.secretHash`; `clientSeed` is W-77's 32
    bytes; `cluster` is the genesis hash of the cluster the configuration's
    `solana` source pins (the kit pins the hash in code, ADR-013), and a
    configuration with no `solana` source signs no start; `slot`, `blockhash`,
    and `slotSource` are W-78's, and only `slotSource` 1 and 2 are valid.
  - **The order**, each step only after the one before passes: W-53; W-52's
    Snapshot checks; W-76; the round, session, currency, and stake checks above;
    the seed (W-77); the slot (W-78); then the signature, only while the current
    time is before the signed deadline (W-76). Any failed step means no
    signature, and the round shows as failed verification, as W-52's changed
    round does (`RoundState.failure` `signed-start`, with `startFailure` one of
    `no-draw-domain`, `no-cluster`, `issuance`, `round`, `session`, `currency`,
    `stake`, `deadline`), or as "could not verify the chain" for `no-slot`
    (W-78); it ends by the backend's rule.
  - **Exactly one start per round.** The shell keeps the signed request and the
    verified issuance with the round, so a resend never replaces its seed, slot,
    or signature. If the shell cannot recover the signed request for the round,
    or cannot establish that it never signed one, it signs none after a reload.
    The action key and the play token are never persisted (W-11). **Reload
    storage** (RFC-008 question 2, decided by the TPO on 2026-12-02: memory only
    for now; a durable store is a later decision): the signed request, the
    verified issuance, and the receipt live in memory with the round, and so
    does the player's next seed. A reload loses them, and the new session, which
    holds no record of the round, signs no start for a round it held before the
    reload (W-11, W-12). Nothing of it is written to `localStorage`,
    `sessionStorage`, IndexedDB, or a cookie. The key custody refuses a second
    `PlayerStart` for a round in the session (`round-exists`).
  - `KeyDelegation` stays optional (W-62 to W-73): without it the signature
    proves session-key authorization, not a wallet's.

  This is the first signature on the book path. It amends W-51 and W-52's
  evidence bullet for signed-start book rounds only; W-26's checks 1 to 5 and
  its re-issue rule still do not apply, since a book round has no
  `CreateRoundAuth`.

- **W-80. Submission and receipts.** The shell sends
  `{ roundId, playerStart, signature }` to `POST /play/v1/rounds:submitStart`
  (`submitStart`,
  [the `play-client` request layer](../client-kit/the-play-client-request-layer.md)):
  the `bytes32` fields and the signature as hex, `stake` and `slot` as decimal
  strings. After a lost response or `UNAVAILABLE`, the start may already have
  been taken: the identical signed request is resent, never a new one
  (`play-client` repeats it with the same bytes, retry class `idempotent`, and
  the shell resends the same bytes once when those repeats run out, after no
  response or a 503 not marked `retryable: false`; when that fails too, it reads
  the round). A resend of `rounds:start` uses the same idempotency key and body
  (W-22). A different signed start for the round is answered `SECOND_START` and
  changes nothing; the shell never sends one. When a Snapshot or a problem
  carries `startReceipt` (`startHash`, `signature`), the shell verifies its
  `StartReceived(bytes32 round,bytes32 startHash)` signature against
  `runtimeSigner` under W-75's domain, with `round` the round's and `startHash`
  the EIP-712 digest of the start it submitted (never the receipt bytes of an
  earlier answer), and keeps the verified receipt with the evidence. A receipt
  shows only that the engine acknowledged that start, not that it accepted or
  bound it; it carries no time, so it cannot disprove `START_TIMEOUT` or show
  that the start arrived by the deadline. The engine may withhold it, and a
  missing receipt proves nothing.

- **W-81. The outcome.** The round's state is the backend's: a timeout or a
  network error in the shell is not a void. Before bind, the engine voids a
  refused start, a failed debit, or an abandoned start, cancels the reservation,
  and reveals `s` with the outcome. A refused start has no second try for that
  round; the Wrapper shows `SIGNED_START_FAILED` with the backend's refusal
  detail when the answer reports one, in the start's failure alert (below), and
  the player's next start is a new round. The reveal deadline is measured from
  the signed deadline with the interval the backend publishes; with no published
  interval, the shell reports no missed deadline. On-chain confirmation has no
  deadline and gates nothing: not the result, the payout, the playback, or the
  next bet. The shell gives the Wrapper the refusal as data
  (`signedStart.refusal`: the problem's `code` and its `detail` when present)
  and the start's answer as the problem, and reads the round (`getSnapshot`)
  after any failed call; it never retries a refused start. The refusal it keeps
  is a problem that is not retryable, or a late start's void: the retryable 503
  `PREPARATION_TIMEOUT` with the detail `START_TIMEOUT` (se-client-kit#337),
  kept once W-80's repeats of a 503 (the transport's, then the shell's one
  resend, always the identical bytes) have run out.
  - **The round's details.** The round receipt's popover (W-59) shows, for a
    round whose `signedStart` has a client seed, a "Signed start" section: the
    client seed in full ("yours" or "generated"), the slot ("from your device"
    for `slotSource` 1, "the engine's fallback" for 2, and W-26a's "Chain check
    not independent (development)" when the kit's read ran with a quorum of 1),
    once the start is signed whether the engine's receipt was checked ("checked"
    or "not received"), and the backend's refusal, if any. The seed and the slot
    are public; the blockhash, the `startHash`, the signatures, the action key,
    and the play token are not shown. A round with no signed start shows its
    details exactly as before. The section stays with the ended round
    (`EndedRound.verdict`).
  - **The failure lines** (RFC-008 question 3; drafted 2026-12-02, PROVISIONAL
    until the human signs the words off). A round that signed no start reads
    "This round failed verification" (or "Could not verify the chain"), and what
    refused it:

    | `startFailure`                                                                      | Line                                              |
    | ----------------------------------------------------------------------------------- | ------------------------------------------------- |
    | `issuance`, `round`, `session`, `currency`, `stake`, `no-draw-domain`, `no-cluster` | "This round's signed start could not be checked." |
    | `deadline`                                                                          | "The start did not arrive in time."               |
    | `no-slot`                                                                           | "Could not verify the chain" (W-26a's words)      |

    The backend's answer to a start is a line with the code, and the detail when
    present, after it as data (as text, in monospace), never translated into a
    claim about fairness: in the round's details (`signedStart.refusal`), and,
    for `SIGNED_START_FAILED` and for a late start's `PREPARATION_TIMEOUT` with
    the detail `START_TIMEOUT`, in the start's failure alert, first, before
    W-42's row's message and its `requestId`, so it is on the alert's one
    visible row and the rest scrolls in its box (W-57), from the problem's own
    `code` and `detail` (decided by the TPO on 2026-12-02: the refusal shows in
    the failure alert; a voided round is not kept, since the read after the void
    answers `idle`). The detail is shown as data: backend text, at most 4096
    characters (the validator's bound), wrapped in its element; the backend may
    send a sentence of the void as the detail (as "the round was voided:
    SIGNED_START_FAILED"), and the line then reads with that sentence. The kit
    branches on the code, and on the detail only where it is exactly
    `START_TIMEOUT` (the late start's line, below). The line goes with the
    problem (the player's next action, a newer Snapshot, or another problem), so
    it never names an earlier start in a later round:

    | Refusal                                                      | Line                                           |
    | ------------------------------------------------------------ | ---------------------------------------------- |
    | `SIGNED_START_FAILED` (its detail the engine's refusal code) | "The engine refused this start:"               |
    | `START_TIMEOUT`, as the code or as the detail                | "The engine's deadline for this start passed:" |
    | `SECOND_START`                                               | "This round already had another start:"        |
    | any other code                                               | "The engine answered this start:"              |

    Any other problem's alert line is W-42's row alone. Four known limits: an
    exception on the signing path after the checks passed (the signer lock lost,
    the session ended, a broken random source) only sets the session's last
    error, and the round stays unsigned (it fails closed) with no `signed-start`
    failure shown; a missed deadline is shown as failed verification, although a
    late shell does not make the round a bad one; the backend answers a late
    start's void with a 503 and drops the detail of every 5xx problem today, so
    `START_TIMEOUT` does not reach the kit and that void shows only W-42's row
    for `PREPARATION_TIMEOUT` until the backend sends the detail (the kit's side
    is built, se-client-kit#337); and the receipt's "not received" covers both a
    receipt still to come and one that arrived but did not verify (provisional
    wording, question 3).
    <!-- TODO(RFC-008 Q3, human): sign off the drafted words of the two tables above, or replace them. -->
  <!-- TODO(RFC-008 Q4, human): latency. Measure the full path from bet to result with both sides built, the kit's Solana reads included, before the backend enables the flow for an operator. -->

## Tests

Row T-57 of the [test plan](../wrapper.md#test-plan) covers W-75's configuration
field, T-58 `signing`'s cryptography, T-59 the shell's side of W-75 to W-81,
T-60 the Wrapper's views, and T-61 the flow in a browser, in the Wrapper's
release bundle against the fake Play API's engine and the fake Solana RPC. The
verify page's are VT-20 (unit) and VT-21 (browser). W-81's refusal line for
`SIGNED_START_FAILED`: decided by the TPO on 2026-12-02: the refusal shows in
the failure alert; a voided round is not kept (T-60, T-61). `SECOND_START` is
not a void (the round is unchanged), and the kit never sends a second start, so
its line has no browser case.
