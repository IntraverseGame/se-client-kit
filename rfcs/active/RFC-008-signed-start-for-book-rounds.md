# RFC-008 — A signed start for book rounds

- Status: active (accepted 2026-12-02 for the kit, se-client-kit#320, and folded
  into the specs; questions 1 and 2 decided, 3 and 4 open; amended 2026-12-08 by
  [RFC-009](./RFC-009-one-player-seeded-start-in-the-kit.md); see
  [Decisions](#decisions))
- Author: amirosein-union
- Created: 2026-11-26
- Relates to: the backend's accepted player-seeded book start decision (ADR-068,
  from RFC-021), cited by name;
  [book playback](../../specs/wrapper/book-playback.md); W-26 and W-26b of
  [signing](../../specs/wrapper/signing-start-move-cash-out-and-cancel.md);
  [the verify page](../../specs/verify-page.md);
  [RFC-007](../archived/RFC-007-solana-entropy-in-the-browser.md) and
  [ADR-013](../../decisions/ADR-013-solana-entropy-sources.md) (the shell's
  Solana reads).

The backend has accepted a player-signed start to replace the book round's
timestamp gate. The engine issues a commitment to its secret first. The shell
then signs over that commitment, a client seed, and a finalized Solana slot. The
verify page uses the signed start and the revealed secret to recompute the draw.
This RFC proposed the kit changes; its durable content now lives in the specs
([Decisions](#decisions)), which hold where the two differ.

## Problem

A book round's result is fixed at bind. Today the backend binds a book round to
a Solana block a few slots in the future and proves that its commitment to the
round secret `s` came first by comparing block timestamps across two chains.
Those timestamps carry no enforced bound, so the proof rests on assumed bounds,
and waiting for the future block makes a book round take several seconds.

## Motivation

- **Speed.** All draw inputs are known at bind. The shell does not have to
  target a future block.
- **Trust.** If the client seed was unpredictable to the engine when it issued
  `H(s)`, the engine cannot precompute the draw. The player does not see `s`
  until the result or void.

## Proposed solution

### 1. What the shell receives

The shell opens the bet with `POST /play/v1/rounds:start` as today. For a
signed-start book game, the engine runs the usual checks, creates the round and
its secret `s`, and returns a `starting` Snapshot with the backend-assigned
round ID. It sends the debit reservation to the operator no later than it sends
`H(s)` to the shell, normally in parallel. The wager is accepted only at bind,
once the debit is acknowledged and the signed start is valid. Config rounds are
unchanged.

The Snapshot's optional top-level `start` member is present only while the book
round is awaiting its signed start:

```json
"start": {
  "secretHash": "0x…",
  "stake": "100",
  "fallback": { "slot": "312345678", "blockhash": "0x…" },
  "expiresAt": "2026-11-26T10:00:10Z",
  "issued": "0x…"
}
```

- `secretHash` is `H(s)`, the engine's commitment to this round's secret.
- `stake` is the reserved stake in base units, a decimal `uint128` string.
- `fallback` is the engine's finalized slot and blockhash for this round.
- `expiresAt` is the backend's start deadline as an RFC 3339 timestamp.
- `issued` is the runtime's signature over
  `StartIssued(bytes32 round,bytes32 secretHash,uint64 expiresAt)` under the
  operator's draw registry EIP-712 domain.

Before generating or binding a client seed, verify `StartIssued` with the
trusted runtime signer for that domain. Use the current round's registry ID,
`start.secretHash`, and `start.expiresAt` converted to integer Unix seconds
(discard any fractional seconds) for the signed `uint64`. That whole-second
value is the signed deadline; every later deadline check uses it, never the
fractional text. The backend publishes `expiresAt` to the whole second, so the
two agree in practice. Retain the verified issuance; do not sign a start on
missing or invalid evidence. The receipt binds the commitment to the round and
its deadline, not to when it was issued or when a debit was sent.

The member is additive within `se.snapshot/1`. The kit adopts the published
schema through the usual vendored copy and pin.

### 2. The client seed

- After verifying issuance, generate `clientSeed`, 32 fresh bytes from
  `crypto.getRandomValues`, or use the seed the player set. The player can enter
  their own seed before or after `H(s)` arrives, but the shell binds it into a
  start only after verifying issuance.
- Show the client seed in each round's details, and let the player set their own
  seed from launch. A player-set seed applies to the next signed start only:
  that start consumes it, and the following round gets a fresh generated seed
  unless the player enters one again. This one-round scope is the kit's own
  choice; the backend does not prescribe it. The shell never reuses a seed on
  its own: it never carries a seed over to another round, and a retry of the
  same round resends the same signed seed (section 5). If the player enters a
  value they used before, that repeat is the player's choice, and the engine's
  fresh `s` and the round ID still keep each round's draw inputs distinct.
  Setting a seed is a player feature, not an integrity control.

### 3. The slot

- The shell takes a usable **finalized** Solana slot with a block and its
  blockhash from its own endpoints. It reuses the Solana read path from RFC-007
  and ADR-013 (the tip check's endpoints and quorum, W-26b). There is no
  requirement to target a future slot.
- The shell may prefetch the slot before `rounds:start`. Before signing, check
  the cached sample against the kit's current finalized head. If it is more than
  five slots old, refresh it. If the freshness check or refresh fails, do not
  sign that cached sample.
- The five-slot check is a freshness heuristic. It does not guarantee that the
  engine accepts the slot, because the engine's finalized head can move past the
  kit's before the start arrives. The engine's window is authoritative. If the
  engine refuses the slot as outside its window, the refusal voids that round
  and cancels the reservation; the shell does not replace the signed start. The
  player can start a new round, which gets a new slot selection and seed choice.
  A retry of the same round resends the identical signed start (section 5).
- Use `slotSource = 1` for a usable kit sample. If the kit cannot obtain one
  (for example, the quorum does not answer or disagrees), use this round's
  `start.fallback` with `slotSource = 2`. If neither is usable, do not sign.
- The engine checks `head − 10 ≤ slot ≤ head + 8`, where `head` is its own
  finalized head. If a slot in that window is ahead of the engine's view, the
  engine waits for its view to reach the slot before checking the finalized
  blockhash. The window keeps the input recent; it is not a security bound.

### 4. The signed start

The shell signs a `PlayerStart` with the session's action key under the
operator's **draw registry** EIP-712 domain:

```text
PlayerStart(bytes32 round,bytes32 session,bytes32 currency,uint128 stake,bytes32 secretHash,bytes32 clientSeed,bytes32 cluster,uint64 slot,bytes32 blockhash,uint8 slotSource)
```

- `round` is the registry encoding of the round ID assigned by the backend, not
  the request's idempotency key. Verify `StartIssued` over that ID. If a
  response for an already tracked bet names a different round, do not sign it.
- Derive `session` from the shell's authenticated session, in the `bytes32` form
  `KeyDelegation.sessionId` uses (its 16 UUIDv7 bytes, left-aligned and
  zero-padded), and `currency` from the original request's `bet.unit`. Check the
  Snapshot's session against the shell's session. The start request body has
  neither a session nor a round ID.
- Compute the expected stake from the original request's base bet (`bet.value`)
  times the cost of the verified package and mode. Use exact `bigint` arithmetic
  on the cost fraction; do not round a fractional base unit. Compare the result
  with `start.stake` as `bigint` and sign the checked amount, not the base bet
  or an unchecked quote. For example, a base bet of `100` and a mode cost of `2`
  require `start.stake = "200"`. Missing evidence, a mismatch, a non-integer
  product, or an amount outside `uint128` means no signature.
- This is the first signature on the book path. Today W-51 says nothing is ever
  signed for a book round, and W-52's evidence bullet says a book round's
  evidence holds no signed action. Adopting this RFC amends W-51, and W-52's
  evidence bullet (which will then hold the signed start, `StartIssued` and the
  receipt), for signed-start book rounds only. W-52's Snapshot checks stay in
  force. W-26's checks 1 to 5 and the re-issue rule still do not apply: a book
  round has no `CreateRoundAuth`. The tip check itself (W-26b) does not gate
  this signature either; section 3's freshness check plays that part. Only its
  endpoints and the `minRpcQuorum` quorum (W-26a, W-26b) carry over, for reading
  the slot. When the slot read fails (fewer than `minRpcQuorum` endpoints
  answer, or the endpoints disagree), section 3's fallback (`slotSource = 2`)
  replaces W-26a's and W-26b's failure ("could not verify the chain"). Where
  W-26a allows `minRpcQuorum` = 1, its degraded indicator and evidence still
  apply to the slot read. The order is: W-53, then W-52's Snapshot checks, then
  `StartIssued`, then the round, session, currency and stake checks above, then
  the seed (section 2), then the slot (section 3), then the signature, only
  while the current time is earlier than the signed deadline (section 1). Any
  failed step means no signature.
- `secretHash` is the verified `start.secretHash`, and `clientSeed` is the
  32-byte seed itself. `cluster` is the pinned Solana cluster's genesis hash.
- `slot`, `blockhash` and `slotSource` identify the chosen finalized block and
  where the sample came from. Only `slotSource` values 1 and 2 are valid.
- `KeyDelegation` remains optional. Without it the signature proves session-key
  authorization, not wallet authorization. The published backend contracts
  supply exact encodings and vectors.

Sign exactly one start for the backend round. Retain the signed request and
verified issuance so retries and reloads cannot replace the seed, slot, or
signature. If the shell cannot recover the signed request or establish that it
never signed for the round, do not sign after reload. Never persist the action
key or play token.

### 5. Submission and receipts

Send `{roundId, playerStart, signature}` to `POST /play/v1/rounds:submitStart`.
On the wire, the `bytes32` fields and signature are hex; `stake` and `slot` are
decimal strings. If a response is lost or the server returns `UNAVAILABLE`, the
start may already have been taken: resend the identical signed request. Retry
`rounds:start` with the same idempotency key and body. A later, different signed
start returns `SECOND_START` without changing the round.

When the Snapshot or problem carries `startReceipt: {startHash, signature}`,
verify its `StartReceived(bytes32 round,bytes32 startHash)` signature under the
draw registry domain with the trusted runtime signer. Match the round and the
EIP-712 digest of the submitted start, not the receipt bytes from a previous
response. Retain the verified receipt. It shows only that the engine
acknowledged that start, not that it accepted or bound the round. The engine can
withhold the receipt. A missing receipt proves nothing. A verified receipt has
no timestamp: it cannot disprove `START_TIMEOUT` or show that the start arrived
by `expiresAt`.

Use the backend's round state to show the outcome. A timeout or network error in
the shell is not a void. The engine cancels the reservation on a pre-bind void
and reveals `s` with the outcome, even for a refusal, failed debit or abandoned
start. A refused start has no second try for that round; surface
`SIGNED_START_FAILED` with the backend's refusal detail when reported.

Measure the reveal deadline from the signed `expiresAt` using the interval
published by the backend. Do not report a missed deadline if no interval is
published. `StartIssued` establishes the reference deadline, not proof of a late
or missing reveal. On-chain confirmation has no deadline under this rule.

### 6. The verify page

For a signed-start book round, the verify page:

1. checks the signed round ID against the requested round and the signed
   currency and stake against the verify record's `bet.currency` and
   `bet.amount` (the reserved stake for a book round). It checks the signature
   against `book.actionKey` under the draw registry domain. It verifies the
   delegation when present, including its action key and session binding. Use
   independently held session context when available. Without it or a verified
   delegation, report the session binding as unverified: the public record does
   not expose a separate session field for every book round;
2. checks that the revealed `s` hashes to the round commitment and that the
   signed `secretHash` equals that commitment;
3. checks the signed cluster against the expected Solana cluster, reads
   `blockhash(N)` at `finalized`, and compares it with the signed value. It
   checks `slotSource` and labels the engine fallback when it is `2`;
4. recomputes
   `SHA-256("RFC021/seed/v1" ‖ roundId ‖ blockhash(N) ‖ s ‖ clientSeed)`, using
   the 14-byte ASCII tag and 32-byte registry round ID, then replays the draw
   and payout with the public kernel bundle;
5. for a draw, compares the recomputed `resultHash` with the on-chain draw
   record when available. The hash is
   `keccak256(abi.encode(roundId, packageHash, drawnIndex, payoutAmount, startHash))`,
   using the published contract's encodings, with `startHash` the EIP-712 digest
   of `PlayerStart`.

Use `signedStart` to verify the accepted draw. A void with a verifiable entry in
`receivedStarts` can show that start's would-be payout, never a settled payout.
Show the client seed and slot when available. Without a published or locally
retained start, the verifier can check the secret commitment but cannot replay
the draw. With a verified `StartReceived`, the player can query the verify API
with its `startHash` to check that the start was published. That check does not
establish timely arrival or acceptance.

The registry record is written asynchronously after the draw; voids use the
existing record path. Confirmation does not gate the result, payout, playback or
next bet. Until the record is available, the on-chain check is pending. A player
can choose to wait for registry confirmation to independently check the record
before trusting the result or continuing play. This verifies the recorded draw,
not whether the operator credited the payout. The Wrapper still shows the
Snapshot's formatted payout; the existing engine/operator settlement trust is
unchanged.

## Alternatives

- **Keep the future-block bind.** No kit change, but book rounds stay slow and
  the backend's proof stays on assumed timestamp bounds.
- **A past slot without a client seed.** Rejected. The engine sees every recent
  block before it commits, so it could choose a secret that loses on all of
  them.
- **A client seed with no slot.** Simpler for the kit. The signed-start contract
  keeps the finalized slot as a public third input.

## Tradeoffs

- **Kit integrity.** The player's signature proves which inputs they signed, not
  when the seed was generated or whether it was unpredictable to the engine. The
  generated-seed ordering relies on the kit the engine serves. Publishing the
  source does not establish which bundle the player ran.
- **One extra Play API request per book round.** The signed-start submission can
  run while the debit reservation is in flight. Measure the full bet-to-result
  path, including any kit Solana reads.
- **More state in the shell.** The signed start and engine evidence must survive
  a retry and reload without signing a replacement.

## Impact

- **`shell`:** client seed selection, slot sampling and freshness, round
  fallback, and storage for one-start-per-round replay and evidence.
- **`signing`:** `PlayerStart` signing and verification of `StartIssued` and
  `StartReceived` under the published draw registry domain and runtime signer.
- **`contracts`:** the published Snapshot, Play API and signed-action contracts
  and vectors.
- **`play-client`:** `rounds:submitStart`.
- **The Wrapper:** signed start, player seed settings, and refusal labels.
- **The verify page:** the checks in section 6.

## Migration considerations

- **Release order:**
  1. The backend publishes the Play API, Snapshot and signing contracts.
  2. The kit vendors them and ships signed-start support.
  3. The backend enables signed-start book games per operator, once that
     operator's Wrapper supports them.
- **Old Wrappers fail closed:** do not enable this flow for an unsupported
  Wrapper. A Wrapper that predates `start` still refuses a Snapshot carrying it.
- The verifier continues to support legacy evidence if it encounters a round
  bound under the future-block mode.

## Decisions

- **Amended by the clean-up (RFC-009, PR-5).** The `block`-rule signed start of
  this RFC (the finalized-slot read, the client seed after `H(s)`,
  `rounds:submitStart`, W-76 to W-80 and the block text of W-81, the tests T-60
  and T-61) is withdrawn with the kit's chain reads; its ids are not reused.
  What stays: `drawRegistryDomain` (W-75), the refusal line for a failed start
  (W-81), and the verify page's checks of old rounds signed under it. The files
  it names (`signed-start-*`, `solana-slot.ts`) no longer exist.
- **2026-12-02, the TPO** (se-client-kit#320): the proposal is accepted for the
  kit and folded into the specs, spec first; the slices (`signing`,
  `play-client`, `shell`, the Wrapper's UI, and the verify page's checks) are
  built later. The release order of Migration considerations stands, and old
  Wrappers fail closed. Now in:
  [The signed start](../../specs/wrapper/the-signed-start.md) (W-75 to W-81);
  the amendments of W-11, W-12, W-22, W-26b, W-27, W-51, W-52, and OQ-5
  ([wrapper.md](../../specs/wrapper.md)); V-3, V-3b, and V-24
  ([verify page](../../specs/verify-page.md)); `submitStart`
  ([the `play-client` request layer](../../specs/client-kit/the-play-client-request-layer.md));
  and the Pages configuration
  ([client-kit.md](../../specs/client-kit.md#the-pages-sites-configuration)).
- **2026-12-02, the TPO, question 1**: the draw registry's domain is pinned by a
  new optional top-level `drawRegistryDomain` (`{ chainId, verifyingContract }`,
  the shape and rules of `registryDomain`: a chain id from 1 to 2^53 - 1, a
  non-zero contract address, no fallback to the config registry or an entropy
  chain) in `PAGES_CHAIN_PINS` and in both sites' `environment-config.json`; an
  `earlierPins` entry may carry one too. It is the field name the backend's
  preview Wrapper document already emits. The trusted signer is the
  configuration's `runtimeSigner`. Now in W-75, V-3, and V-3b; built in both
  validators and the Pages configuration tool.
- **2026-12-02, the TPO, question 2**: reload storage is memory only for now; a
  durable store is a later decision. The signed request, the verified issuance,
  and the receipt live in memory with the round; a reload loses them, and the
  shell then signs no start for a round it held before the reload. The action
  key and the play token are never persisted (W-11, W-12). Now in W-79; built in
  the shell.
- **2026-12-02, the kit (PROVISIONAL, for the human to confirm)**: section 6 is
  built in the verify page as V-24 specifies: items 2 to 4 amend V-19's checks 5
  to 7, items 1 and 5 are a new check 11 ("Signed start"), and the kernel set
  `kernel/public/v1/book-seed` is vendored and replayed. The session binding is
  always reported as not verified (a book round carries no delegation), and the
  on-chain draw record is pending until the page reads the draw registry. The
  checks' labels are drafts for review.
- **2026-12-02, the kit (PROVISIONAL, for the human to confirm)**: no vendored
  contract carries a mode's cost, so the shell takes an optional cost lookup and
  otherwise uses the base mode's cost, 1, which holds under W-50's one-mode
  scope; a priced mode waits for the backend to publish its cost. Now in W-79.
- **2026-12-02, the kit**: the browser suite covers the flow (slice 7; T-61 and
  VT-21,
  [Testing and CI](../../specs/client-kit/testing-and-ci.md#the-e2e-harness)),
  on the vendored `player-start/v1` round, since the e2e suite cannot sign or
  recover (it may not import `signing` and has no Keccak or secp256k1): the
  start's ten fields byte for byte, the seed binding, the slot read and its
  fallback, the receipt, the failures, the one start per round, and check 11.
  The signature's recovery stays with `signing`'s vectors and the shell's unit
  tests, and a kit-sampled start gets no valid receipt in the browser. The run
  found that W-81's refusal line for `SIGNED_START_FAILED` was never shown: the
  read after a void answers idle and the Wrapper drops the round's details.
- **2026-12-02, the TPO**: the refusal shows in the failure alert; a voided
  round is not kept. The Wrapper adds W-81's refusal line, from the problem's
  own `code` and `detail`, to W-42's row of a `SIGNED_START_FAILED` start (slice
  8; T-60, T-61).
- **2026-12-03, se-client-kit#337**: a late start's void (the retryable 503
  `PREPARATION_TIMEOUT` with the detail `START_TIMEOUT`) is kept as the refusal
  after the one resend of a 503, and its alert carries W-81's late-start line.
  The backend drops the detail of every 5xx problem today, so the line shows
  against it once it sends that detail.

- **2026-12-08, amended by
  [RFC-009](./RFC-009-one-player-seeded-start-in-the-kit.md)**: for rounds
  started under the `player-seed` rule set, the book start is the one start of
  every game. The client seed is a hash made before the bet, the slot is gone,
  `StartIssued` and `StartReceived` are replaced by the engine's commitment and
  receipt, and the start goes to a route that needs no session. Question 2
  (memory only) is reversed for the evidence list of
  [ADR-015](../../decisions/ADR-015-the-player-seeded-start-in-the-kit.md); the
  session token and the action key stay in memory. What this RFC decided stays
  for `block` book rounds.

## Unresolved questions

1. ~~**The draw registry's domain and runtime signer.**~~ Decided 2026-12-02
   ([Decisions](#decisions)): `drawRegistryDomain`, with `runtimeSigner`.
2. ~~**Reload storage.**~~ Decided 2026-12-02 ([Decisions](#decisions)): memory
   only for now; a durable store is a later decision.
3. **Refusal labels.** Which of the backend's refusal codes need their own
   player-facing labels? Drafted for review in W-81 (PROVISIONAL): one line for
   a failed check, one for a missed deadline, W-26a's words for no slot, and a
   line each for `SIGNED_START_FAILED`, `START_TIMEOUT`, and `SECOND_START` with
   the code and detail shown as data.
4. **Latency.** Measure the full path from bet to result with both sides built.
