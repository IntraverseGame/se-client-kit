# The signed start of a book round

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

Status: **accepted from
[RFC-008](../../rfcs/active/RFC-008-signed-start-for-book-rounds.md)**
(se-client-kit#320; the backend's player-seeded book start decision, ADR-068),
its question 1 decided on 2026-12-02 (W-75). **Built:** the configuration field
of W-75 (`drawRegistryDomain`, in both validators and the Pages configuration
tool), `play-client`'s `submitStart`, the call W-80 sends (retry class
`idempotent`; the shell does not call it yet), and `signing`'s support for W-76,
W-79, and W-80 (`verifyStartIssued`, `playerStartHash`, `signPlayerStart`, and
`verifyStartReceived`, replaying the vendored `player-start/v1` vectors;
[The cryptography](../client-kit/the-cryptography.md); the shell does not call
them yet). **Not built:** everything else here, in later slices of `shell`, the
Wrapper, and the verify page. The vendored `se.snapshot/1` and Play API document
already carry `start`, `startReceipt`, and `rounds:submitStart`
([How the kit gets its contracts](../client-kit/how-the-kit-gets-its-contracts.md)),
which the validator accepts and the shell does not read: until a release builds
W-76 to W-81, the shell signs nothing for a book round (W-51), so a signed-start
round it is given stays `starting` until the backend voids it at its deadline.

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
  bytes from `crypto.getRandomValues`. The player may set a seed from launch,
  before or after `H(s)` arrives, but the shell binds it into a start only after
  W-76. A player-set seed applies to the next signed start only: that start
  consumes it, and the following round gets a fresh generated seed unless the
  player sets one again (the kit's own choice). The shell never carries a seed
  over to another round on its own; a resend of the same round's start sends the
  same signed seed (W-80). A value the player repeats is the player's choice:
  the engine's fresh `s` and the round id keep each round's inputs distinct.
  Setting a seed is a player feature, not an integrity control. The Wrapper
  shows each round's client seed in the round's details.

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
  does not gate the signature.
  <!-- TODO(slice): the exact Solana JSON-RPC calls of the slot read (a finalized slot that has a block, and its blockhash), and their readers, are specified with the shell's slice, under RFC-007's rules for the browser's Solana reads (ADR-013). -->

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
    unchecked quote.
  - `secretHash` is the verified `start.secretHash`; `clientSeed` is W-77's 32
    bytes; `cluster` is the genesis hash of the cluster the configuration's
    `solana` source pins (the kit pins the hash in code, ADR-013), and a
    configuration with no `solana` source signs no start; `slot`, `blockhash`,
    and `slotSource` are W-78's, and only `slotSource` 1 and 2 are valid.
  - **The order**, each step only after the one before passes: W-53; W-52's
    Snapshot checks; W-76; the round, session, currency, and stake checks above;
    the seed (W-77); the slot (W-78); then the signature, only while the current
    time is before the signed deadline (W-76). Any failed step means no
    signature.
  - **Exactly one start per round.** The shell keeps the signed request and the
    verified issuance with the round, so a resend never replaces its seed, slot,
    or signature. If the shell cannot recover the signed request for the round,
    or cannot establish that it never signed one, it signs none after a reload.
    The action key and the play token are never persisted (W-11), whatever store
    holds the signed request.
    <!-- TODO(RFC-008 Q2, human): reload storage. Which kit-origin store, if any, keeps the signed request, the verified issuance, and the receipt across a reload, and when they are cleared. Until it is decided, all three are memory-only (W-11, W-12): a reload loses them, and the shell signs no start for a round it held before the reload. -->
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
  the shell resends the same bytes when those repeats run out). A resend of
  `rounds:start` uses the same idempotency key and body (W-22). A different
  signed start for the round is answered `SECOND_START` and changes nothing; the
  shell never sends one. When a Snapshot or a problem carries `startReceipt`
  (`startHash`, `signature`), the shell verifies its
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
  detail when the answer reports one, and the player's next start is a new
  round. The reveal deadline is measured from the signed deadline with the
  interval the backend publishes; with no published interval, the shell reports
  no missed deadline. On-chain confirmation has no deadline and gates nothing:
  not the result, the payout, the playback, or the next bet.
  <!-- TODO(RFC-008 Q3, human): refusal labels. Which of the backend's refusal codes for a signed start (`SIGNED_START_FAILED` and its details, `SECOND_START`, `START_TIMEOUT`) get their own player-facing label (W-48), and their words; until then each is shown through W-42's generic row. -->
  <!-- TODO(RFC-008 Q4, human): latency. Measure the full path from bet to result with both sides built, the kit's Solana reads included, before the backend enables the flow for an operator. -->

## Tests

Row T-57 of the [test plan](../wrapper.md#test-plan) covers W-75's configuration
field. The rows for W-76 to W-81 are written with their slices.
