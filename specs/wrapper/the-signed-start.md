# The signed start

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

**Amended 2026-12-08 by
[RFC-009](../../rfcs/active/RFC-009-one-player-seeded-start-in-the-kit.md) and
[ADR-015](../../decisions/ADR-015-the-player-seeded-start-in-the-kit.md).** The
kit handles two **rule sets**, `block` and `player-seed`. Every game kind (book
and config) starts under `player-seed` with one flow, W-82 to W-90 below, and
W-97 to W-99 are its settings, link, and rules. The text from "A **signed-start
book round**" to the end of W-81 is the `block` rule set, kept as it was, **for
old rounds only**; it is deleted with the kit's chain reads (ADR-015, decision
7). The status paragraph above describes what was built under `block`.

## The two rule sets

- **W-82. Rule sets and the choice between them** (RFC-009, ADR-015). A round
  runs under the rule set it started under and never changes it. The rule set is
  read from the Snapshot the bet's answer carries: `se.snapshot/2` is
  `player-seed`, `se.snapshot/1` is `block`, and the shell validates each with
  its own schema, dispatching on the document's `schema` member (an unknown
  version is refused, W-28). `player-seed` runs W-83 to W-90; `block` runs the
  section
  [The `block` rule set (old rounds only)](#the-block-rule-set-old-rounds-only)
  and W-26 to W-26b unchanged. The bet always carries the seed hash of W-83, as
  the engine decides the rule set; a `block` answer leaves the seed unused and
  the shell drops it. `refuseOldRuleStarts` (W-97) decides whether a `block`
  answer is accepted at all. A game kind does not choose a rule set: a config
  game and a book game start the same way under `player-seed`.

  How W-75 to W-81 read under `player-seed`:

  | Id   | Under `player-seed`                                                                                                                                                                                         |
  | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | W-75 | The trust anchor is unchanged in kind and now serves both game kinds: the commitment and the receipt are checked, and the start is signed, under the domain of the registry the round is recorded in (W-84) |
  | W-76 | Replaced by the commitment (W-84); `StartIssued` is not used                                                                                                                                                |
  | W-77 | Replaced by the seed made before the bet (W-83)                                                                                                                                                             |
  | W-78 | No slot is read or signed; nothing is read from a chain                                                                                                                                                     |
  | W-79 | Replaced by the signed start of W-86 (`PlayerSeedStart`)                                                                                                                                                    |
  | W-80 | Replaced by W-86's sessionless route, receipt check, and resend rules                                                                                                                                       |
  | W-81 | The outcome, refusal, and failure lines are W-86 to W-88's; the backend's refusal is still shown as data, never as a claim about fairness                                                                   |

## The `player-seed` rule set

- **W-83. The seed, made before the bet.** Before it sends a bet, the shell
  takes `fresh`: 32 bytes from `crypto.getRandomValues` (the session's
  `seedRandom` option, for tests). If the player has set a seed (a typed text of
  1 to 64 UTF-8 bytes), the player's seed `p` is the mix of the typed bytes and
  `fresh` under the backend's published tag and layout; with none, `p` is
  `fresh`. The **seed hash** is the tagged hash of `p` (a different tag from
  `H(s)`'s). The formulas, tags, and byte layouts are the backend's, vendored as
  vectors (`kernel/public/v1`'s `round-seed` file and the `player-start/v2` set)
  and implemented in `signing`
  ([The cryptography](../client-kit/the-cryptography.md)); the shell imports
  them and writes none. The shell stores `fresh` and the typed text in the
  evidence store (W-85) **before the bet leaves**, and sends only the seed hash
  in the bet (`playerSeedHash`, W-22). A typed seed applies to the next bet
  only: that bet consumes it, and the next round gets fresh bytes unless the
  player sets one again. The shell never reuses `fresh`. The round's details
  show both parts of the seed after the round, "yours" and "generated" (W-59). A
  bet with no answer is settled by W-84's recovery, never by a second bet with
  the same seed.

- **W-84. The commitment check.** The Snapshot of the bet's answer carries the
  engine's signed **commitment** for the round, on every game. It names the
  round, the record hash that opens the round, `H(s)`, the seed hash, the action
  key, the currency, the stake, the game and its version, the terms hash, and
  the **start deadline** (whole Unix seconds). Before the shell signs anything
  for the round, it MUST verify, and the round does not proceed past the first
  failure:
  1. the signature is the configured `runtimeSigner`'s (W-21's canonical
     signature rules) over the commitment's EIP-712 digest under the **registry
     domain the round will be recorded in**: `registryDomain` for a config game,
     `drawRegistryDomain` for a book game (W-75's rules; the domain is pinned in
     the configuration, never taken from a Snapshot, never derived from another
     field);
  2. the round is the one the Snapshot names, and the stake, currency, game, and
     game version are the ones the bet asked for (the stake is the bet's value
     times the verified mode's cost, in exact `bigint` arithmetic, W-79's
     `block` rule for the cost's source applies). **The game and its version**:
     the kit has no independent source of the game's identity (the redeem gives
     `gameOrigin` and `gamePath` only), so the shell compares them with an
     expectation the embedder supplies when there is one; otherwise it pins the
     session's first committed `{ gameId, gameVersion }` and refuses any later
     commitment that differs (a session plays one game version; OQ-24). For a
     book game the terms hash is the package hash the shell verified (W-52);
  3. the key it names is **this session's action key**;
  4. the seed hash it carries is the one the shell sent;
  5. `H(s)` differs from the seed hash (the shell refuses a commitment in which
     they are equal);
  6. the start deadline is in the future by the shell's clock (the injected
     clock, to the whole second), which leaves time to send the start.

  For a book game the terms hash is checked against **every** later Snapshot of
  the round too: a package hash that differs from the commitment's terms hash
  fails the round as `terms` (W-52's "changed round", W-88).

  A failed check puts the page in the failed-round state (W-88), signs nothing,
  and stores no start. **The page never proceeds without a valid commitment.**
  The shell stores the valid commitment in the evidence store (W-85) before it
  signs the start. The record hash it carries is kept, never recomputed by the
  shell; recomputing it from the record's fields is the verify page's check
  (V-38). **A bet with no answer** (a timeout or a lost response): the shell
  does not bet again. It polls the Snapshot (W-35), first after 0.5 s. If a
  round appears whose commitment carries this bet's seed hash, it continues from
  check 1; the seed is dropped from the store only when a poll reads `idle` (no
  round was made) or the engine's refusal is one that stores nothing. An invalid
  200 body is not an answer: it falls through to the poll.

- **W-85. The evidence store** (the exception of ADR-015, decision 2). The shell
  keeps a round's evidence behind a port it owns: the Wrapper injects an adapter
  over the tab's `sessionStorage` and, when storage is blocked, the round still
  runs with the evidence in memory; a full store, or a write storage refuses,
  refuses the bet (below). The evidence is a closed list, per round: `fresh`,
  the typed text, the commitment, the signed start, the receipt, the round id,
  and `s` once the engine has revealed it (public from then on), with the game
  kind (`book` or `config`) stored beside the commitment; the kind picks the
  book starts to resend (W-89, W-90) and is not part of the verify link's
  fragment (W-98). **The session token, the action key, the launch code, the
  delegation, and any key material or token-derived value are never stored**; no
  other storage (`localStorage`, IndexedDB, cookies, the Cache API) is ever
  written. The store's keys are named, so a scan can allow exactly them: one key
  per round, `se.evidence.v1.` followed by the round id, and one index key,
  `se.evidence.index.v1`, listing round ids oldest first; each value is JSON
  holding only the closed list. The order of writing is: the seed before the bet
  (W-83), the commitment before the start is signed, the signed start before it
  is first sent, then the receipt, then `s` as soon as it is revealed (before
  W-87's check, so a failed round's link shows what the player saw). **Size
  cap**: the store holds at most a fixed number of rounds and bytes (OQ-19),
  each record counted as at least the size reserved for it. The open round and
  any round with a start that has no receipt are never evicted; finished rounds
  leave oldest first. If a write would pass the cap and nothing may be evicted,
  or storage refuses the write, **the bet is refused** with a message (W-99's)
  and no reserve is sent. A reload keeps the evidence and ends the session: the
  action key is gone, so a config round in play is abandoned (the engine ends it
  by its rules); the page says so before the first bet (W-99). Game code runs on
  another origin and cannot read the store; the commitment is signed, so a
  changed copy fails W-84. This replaces `block`'s "memory only" for the
  evidence (W-79's reload storage paragraph).

- **W-86. The start, the receipt, and the resend.** After W-84 passes, the shell
  signs **one** `PlayerSeedStart` with the session's action key under the same
  domain: it names the round, the commitment's digest, `fresh`, and the typed
  bytes (the player-seed rule set's second message, vendored as
  `player-start/v2`). The key custody refuses a second one for a round
  (`round-exists`), and the shell never signs a replacement. It stores the
  signed start (W-85) and then sends it, with the **same bytes every time**, to
  `POST /play/v1/rounds/{roundId}/start` (`play-client`'s `submitPlayerStart`,
  [the request layer](../client-kit/the-play-client-request-layer.md)): **no
  `Authorization`, no cookie-bearing credentials mode**, so the request proves
  itself and needs no session. The shell resends after a network error, a
  timeout, any `429` or `503` (with or without a problem body), honouring
  `Retry-After` clamped to a maximum and never waiting less than 250 ms between
  sends, until it holds a receipt or the **start deadline** (the commitment's)
  has passed; the stop is the shell's, not `play-client`'s. An answer that is
  not a signed receipt (an unsigned `404` or `409`, any other problem) is no
  receipt: the shell keeps resending until the deadline, and shows the problem
  as data (W-81's rule). **The receipt check**: the shell verifies the engine's
  signature under the same domain, and that the receipt names this round and
  this start (its start digest is the one the shell signed). The receipt's
  `result` is then: accepted (1): the round runs; late (2): the refused state,
  with the verify link and the line "The start did not arrive in time; the round
  is cancelled and your stake is returned." (the round rules, W-99); seed
  mismatch (3), second start (4), or not open (5) with a `receivedAt` at or
  before the start deadline: the failed-round state (W-88), since the engine's
  own signed answer contradicts the start the shell sent; not open (5) after the
  deadline: the refused state, as late. The shell stores the verified receipt
  (W-85). **After the receipt**: for a book game the result is in the same
  answer; the shell shows it, then reads the Snapshot through its session (the
  answer carries no balance). For a config game the shell reads `seedHash` from
  the Snapshot, computes the transcript root `T_0` from the commitment's record
  hash and `seedHash` (W-15), and plays on with the existing signed-action chain
  (W-20 to W-25). While a config start has no receipt, the page says that a
  reload abandons the round. After the deadline with no receipt the shell stops
  resending, reads the round, and shows "The start did not arrive in time"
  (W-81's line); the engine returns the stake.

- **W-87. The reveal check.** When the engine reveals `s`, the shell checks
  `H(s)` against the commitment's `secretHash`; a mismatch is a failure. It then
  recomputes the round seed from the round id, `s`, and `p`, for both game
  kinds. For a config game it compares the round seed's hash (`hashRoundSeed`)
  with the Snapshot's `seedHash`; a mismatch, or a missing `seedHash` once `s`
  is revealed, is a failure. For a book game the outcome and payout
  recomputation stays with the verify page, since the shell holds no package
  table. An ended round with no `s` is **not** flagged by the shell, because the
  Snapshot publishes no reveal interval; the verify page covers it. A failure
  puts the page in the failed-round state (W-88); a matching check shows nothing
  beyond W-59's details.

- **W-88. The failed-round state.** A round that fails W-84's commitment check,
  W-86's receipt check, or W-87's reveal check puts the page in a state that:
  shows "This round failed its check" with what refused it as data (W-81's rule:
  no claim about fairness); offers the round's **verify link**, with its
  evidence (W-98), and the evidence download; takes **no further bet in this
  page** until it is reloaded or relaunched; and sends **one message on the
  operator channel** for the round, `se.operator/2`'s "a round failed its check"
  ([ADR-016](../../decisions/ADR-016-the-operator-protocol-se-operator-2.md),
  W-49b's amendment). The message names no round and carries no id, token, key,
  seed, amount, or evidence. A round is reported at most once. The state uses
  W-46's alert and W-45 to W-48's rules (focus, live region, contrast,
  keyboard); its words are PROVISIONAL (OQ-20).

- **W-89. The session-ended page.** After a reload, or when the operator revokes
  the session or it expires (W-40a), the page says the session has ended and
  shows, for each round in the evidence store, its **verify link** (W-98) and
  the evidence download. Each link is the player's own copy, so the page may
  show a round id here, unlike W-40a's notice, which named no round. The page
  **resends a kept book start that has no receipt**, with the same bytes and
  W-86's rules, until a receipt arrives or its start deadline passes, so the
  round completes without a session. It does not resend a config start: the
  round cannot be played without the action key, which is gone, and the engine
  ends it by its rules. It signs nothing and starts no round.

- **W-90. A new launch resends first.** A launch in a tab whose store holds
  evidence first resends each kept book start that has no receipt and waits for
  its receipt or its start deadline, showing "Finishing your last round" while
  it waits; then it **deletes the finished evidence**: every record except a
  book start that has no receipt and whose start deadline has not passed (a
  resend that failed leaves it owed); only then does it redeem the launch code
  and boot. The launch shows none of the earlier evidence, so the next person on
  a shared device sees nothing of a finished round. A start that cannot be
  delivered by its deadline is dropped with the rest.

- **W-97. `refuseOldRuleStarts`.** An optional boolean of the environment
  configuration (the Wrapper's and the Pages tool's documents, closed field
  lists, `false` when absent). When true, a bet answered under `block` (an
  `se.snapshot/1` round in `starting`) is refused: the shell signs nothing for
  the round, shows the refused state ("This game is not available right now."
  PROVISIONAL, OQ-20), and leaves the round to the engine's start deadline. When
  false, a `block` answer runs the `block` rule set. The setting is the kit's
  half of the rollout's second step, switched with the engine's rule per
  environment; no environment turns it on in the change that adds it.

- **W-98. The verify link's evidence, and the download.** The round's **verify
  link** (W-39) carries the round's evidence in its **URL fragment**, which a
  browser never sends to a server: the evidence of W-85's closed list (`fresh`,
  the typed text, the commitment, the signed start, and the receipt, and `s`
  once the engine has revealed it: it is public by then, and the fragment is not
  storage), encoded as `se.evidence.v1.` and the base64url of ASCII JSON by one
  module that both the shell and the verify page import, at most 16 KiB (V-36
  defines the encoding and its reading rules). **The fragment can hold a seed
  the player typed.** It is the player's own data, it **never leaves the
  browser**, and the verify page **removes it from the address bar** once it has
  read it (V-36). It never holds the session token, the action key, or the
  launch code. The evidence download (W-27) is a file with the same content as
  the fragment, written from the browser on the player's click and never sent
  anywhere. The link and the file are shown for every ended round, and in W-88's
  and W-89's states.

- **W-99. The round rules, as the player reads them.** Before the first bet the
  Wrapper shows, reachably (a control in the menu, W-57), in plain words: the
  start deadline (the commitment's, five minutes), that a start that arrives
  after it is refused and the round is cancelled and the stake returned; that a
  reload abandons a round in play (the key is lost; the engine ends it by its
  rules); and that the last round may still be being paid, in which case the bet
  is refused with a message and nothing is reserved (the backend's problem for
  "the last round is still being paid" and for a missing seed hash are mapped in
  [the request layer](../client-kit/the-play-client-request-layer.md)). The kit
  states the rule itself and names no backend document. The words are
  PROVISIONAL (OQ-20).

## The `block` rule set (old rounds only)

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

**Amended 2026-12-08 (RFC-009).** The rows for the `player-seed` rule set are
T-62 (`signing`'s seed and hashes, W-83), T-63 (the commitment check, W-84),
T-64 (the evidence store, W-85), T-65 (the start, the receipt, and the resend,
W-86), T-66 (the reveal check and the failed-round state, W-87, W-88), T-67 and
T-68 (the browser runs, W-85 to W-90), and T-69 (`refuseOldRuleStarts` and the
link's evidence, W-97, W-98), on the test plan's table. The verify page's are
VT-23 (unit), VT-24 (the fragment), and VT-25 (browser). The rows above are the
`block` rule set's and keep running for old rounds.
