# The signed start

Part of the [Wrapper spec](../wrapper.md), section
[Contract](../wrapper.md#contract).

Status: **accepted from
[RFC-008](../../rfcs/active/RFC-008-signed-start-for-book-rounds.md)**
(se-client-kit#320; the backend's player-seeded book start decision, ADR-068),
its question 1 decided on 2026-12-02 (W-75), **and replaced by
[RFC-009](../../rfcs/active/RFC-009-one-player-seeded-start-in-the-kit.md) and
[ADR-015](../../decisions/ADR-015-the-player-seeded-start-in-the-kit.md)**:
every round, book and config, starts under one rule, the **player-seed** rule
(W-82 to W-90 below), and W-98 and W-99 are its link and rules. The shell reads
no chain. The `block` rule set's requirements (W-76 to W-80, and W-81's block
text), its slot, its client seed, and its tip check are **withdrawn** with the
kit's chain reads (see **Withdrawn ids**, below); their ids are never reused.

## The rule

- **W-82. The rule** (RFC-009, ADR-015). A round runs under one rule, from the
  start to the result, and never changes it. The rule is read from the Snapshot
  the bet's answer carries, which is `se.snapshot/2`; the shell validates it
  with its schema (an unknown version is refused, W-28), and a Snapshot of
  another version, `se.snapshot/1` above all, is refused: the kit starts no
  round under the rules it withdrew. The bet always carries the seed hash of
  W-83. A game kind does not choose a rule: a config game and a book game start
  the same way, W-83 to W-90.

- **W-75. The draw registry's trust anchor** (RFC-008 question 1, decided
  2026-12-02). The shell checks the engine's commitment (W-84) and receipt
  (W-86) and signs the start (W-86) under the operator's **draw registry**
  EIP-712 domain: `name` and `version` as for every SuperEngine domain
  ([What this spec does not own](../wrapper.md#what-this-spec-does-not-own)),
  and the `chainId` and `verifyingContract` the environment configuration pins
  in the optional top-level **`drawRegistryDomain`**
  ([Configuration](../wrapper.md#configuration)). Its shape and rules are those
  of `registryDomain`: `chainId` an integer from 1 to 2^53 - 1, and
  `verifyingContract` a non-zero address; a malformed one refuses the document
  (`invalid-domain`, at `drawRegistryDomain`). The trusted runtime signer is the
  configuration's `runtimeSigner` (a demo round's, its `demoSigner`, W-102). The
  domain is never taken from a Snapshot, never derived from `registryDomain`,
  and has no default: a configuration without `drawRegistryDomain` signs no
  start of a real book round (a demo book round is checked against `demoSigner`
  and the demo domain, W-102), and a Snapshot carrying a commitment under it
  fails the round as W-84's failures do. The field is optional so that documents
  written before it stay valid. The verifier's `earlierPins` entries may carry
  it too ([verify page](../verify-page.md), V-3b).

- **W-81. The backend's refusal, shown as data** (the rule W-86 to W-88 apply).
  A timeout or a network error in the shell is not a void: the round's state is
  the backend's. The backend's answer to a start is a line with the code, and
  the detail when present, after it as data (as text, in monospace), never
  translated into a claim about fairness: in the round's details and in the
  start's failure alert, first, before W-42's row's message and its `requestId`.
  The detail is backend text, at most 4096 characters (the validator's bound),
  wrapped in its element. The kit branches on the code, and on the detail only
  where it is exactly `START_TIMEOUT`. The line goes with the problem, so it
  never names an earlier start in a later round:

  | Refusal                                                      | Line                                           |
  | ------------------------------------------------------------ | ---------------------------------------------- |
  | `SIGNED_START_FAILED` (its detail the engine's refusal code) | "The engine refused this start:"               |
  | `START_TIMEOUT`, as the code or as the detail                | "The engine's deadline for this start passed:" |
  | `SECOND_START`                                               | "This round already had another start:"        |
  | any other code                                               | "The engine answered this start:"              |

  Any other problem's alert line is W-42's row alone.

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
  the same seed. The optional seed editor stays in the menu. Keep the byte-limit
  guidance and validation error readable beside the field and group its actions
  together. Distinguish the editable draft from the seed actually set for the
  next bet; editing the field alone does not set it. The menu is built again
  while it is open when a round ends: the field then keeps the focus, and the
  draft if the seed set has not changed since it was typed; opening the menu
  again forgets the draft.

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
     field). **A demo round** (`context.mode` is `"demo"`, W-102) is signed by
     the configured `demoSigner` under the demo domain instead, `chainId`
     0x44454D4F and `verifyingContract` that `demoSigner`, derived from the one
     pin (ADR-021) and never from a Snapshot; the start receipt is checked under
     the same pair. With no `demoSigner` configured a demo round fails this
     check (`signer`), and a round with `mode` absent is held to the real pins
     whatever key signed it;
  2. the round is the one the Snapshot names, and the stake, currency, game, and
     game version are the ones the bet asked for (the stake is the bet's value
     times the verified mode's cost, in exact `bigint` arithmetic). **The game
     and its version**: the kit has no independent source of the game's identity
     (the redeem gives `gameOrigin` and `gamePath` only), so the shell compares
     them with an expectation the embedder supplies when there is one; otherwise
     it pins the session's first committed `{ gameId, gameVersion }` and refuses
     any later commitment that differs (a session plays one game version;
     OQ-24). For a book game the terms hash is the package hash the shell
     verified (W-52);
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
  200 body is not an answer: it falls through to the poll. The recovery stops
  after **15 s** (`BET_RECOVERY_MS`) of elapsed time from its start, measured
  with the injected clock's `now()`, not a sum of its waits (RFC-011 section B):
  each wait is cut to the time left, and each read is bounded by the recovery's
  end, at which the shell aborts the read through the platform `AbortController`
  (the transport stops the request and its retries, W-43) and stops waiting for
  it at once. A recovery that ends so leaves the bet's fate unknown, as one that
  reads another round does: the failure shows and the seed stays.

  **The wait for a commitment.** When the bet's answer has no commitment (the
  engine has not finished the reserve), the shell polls the round's Snapshot for
  it, first after 0.5 s and then at most every 2 s, for at most **30 s** from
  the answer (the shell's `COMMITMENT_WAIT_MS`). The newest round, and the one
  round of a page without overlap, still take up a commitment that shows after
  the wait (W-86). With overlapping book rounds (W-100), the Snapshot read shows
  only the session's newest round, so a round that is not the newest (the last
  in bet order among the rounds the page holds: a later bet not yet answered
  does not count, a later round that has ended does) and whose commitment has
  not been seen is **given up** as soon as it is both no longer the newest and
  past the wait, whichever comes later: nothing is signed for it, it is no
  longer in flight, the page says so, and the engine cancels it at its deadline.
  A given-up round is never signed, even if its commitment shows later.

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
  changed copy fails W-84. The evidence is the one exception to the rule that
  nothing is kept (ADR-015, decision 2).

  With overlapping book rounds (W-100), the record of every round in flight is
  never evicted, not only the last one's, and neither is the record of a round
  whose result has not shown yet (it waits in the bar's queue, or the bar has
  not said it showed it; RFC-011 section H), so a shown result always has its
  verify link's evidence. Such records are never more than the depth, below the
  store's cap of 20 rounds. The seed of a bet whose fate is unknown (W-84) and a
  signed start with no receipt are never evicted either, take no place of the
  depth, and count toward the cap of 20 rounds and the byte cap, so many bets of
  unknown fate can fill the store. A bet is refused `evidence-full` when the
  store cannot make room for its record: the count cap or the byte cap would be
  passed with no record that may leave, or storage refuses the write (RFC-011
  section H). The closed list of keys is unchanged.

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
  answer. When the receipt is accepted (1) and the answer's `draw` and `payout`
  pass the `snapshot` package's `validateStartResult` (both members present; an
  answer without either waits for the read), the shell shows the result and the
  payout as the answer's `formatted`, and the round is over for the Wrapper (the
  answer carries no `status`: the result is `won` when `payout.value` is above 0
  as a `BigInt` and `lost` at 0, and is worded by W-31's rules, with the stake
  from the shell's own start and, for a free bet, from the credit alone, which
  the shell tells by the `grantId` it sent): **the next bet unlocks then**,
  without waiting for any read. For a game that declared `reveal` (W-38,
  ADR-019), the Wrapper shows none of this: the bar waits for the read, which
  the game is sent and reveals (W-101), so the bar never shows a result before
  the game. Until the read lands: the balance is told as updating (W-34), the
  next bet's limits are the `rounds:start` Snapshot's `bet`, the game plays the
  draw back and the verify link appears when the read lands (W-55, W-39: both
  need its reveal), and the shell, not the Wrapper, owns the read (W-35's poll
  is not started for it). The shell reads the Snapshot through its session in
  the background (the answer carries no balance and no `roundSecret`) and
  repeats it with W-35's backoff until it holds a Snapshot of the round whose
  `status` is `won` or `lost`; it stops on a typed error or when the session
  ends, with no "taking longer than expected" notice. Once a next bet made
  another round the session's, it makes no further read of the round (the engine
  shows the next one); a read already in flight is still checked, is not taken
  as the session's latest (the next round stays open for `round-exists`), and
  reaches the UI only if it shows the round over. A result that comes after the
  start was answered (a commitment that came after the start stopped waiting,
  W-84) is told to the UI, and to a run of autoplay, at once, as a read of the
  round, not after the shell's read. If it never lands, W-87's checks do not run
  and the player is not told; the verify page covers it, as for an ended round
  with no `s`. A next bet may already be in flight when a check fails (W-88). If
  the receipt is not accepted or the result does not validate, the round waits
  for the read as before. For a config game the shell reads `seedHash` from the
  Snapshot, computes the transcript root `T_0` from the commitment's record hash
  and `seedHash` (W-15), and plays on with the existing signed-action chain
  (W-20 to W-24). While a config start has no receipt, the page says that a
  reload abandons the round. After the deadline with no receipt the shell stops
  resending and reads the round before the page shows anything (book and config
  alike). No receipt proves nothing about the outcome: the engine may have
  accepted the start and every answer been lost (RFC-011 decision 21, decided
  2026-12-14). The refused state's line "The start did not arrive in time; the
  round is cancelled and your stake is returned." shows only for a signed
  receipt that refuses the start as late (`late`, or `not open` after the
  deadline) or when that read shows a config round `canceled`. A book round
  never shows `canceled`, so for it only a signed late receipt claims the
  refund; a read that shows the session `idle` proves nothing for it and is
  treated as a failed read. A read that shows the round over otherwise shows its
  result. When the read fails, or shows the round not over with no receipt, the
  shell marks the round `endedAtReceipt` and the page shows decision 19's state
  instead: "Round over" and "Result not shown here — open the verify link to
  check it.", with the round id and verify link, no amount, and the balance as
  updating (W-34); it claims no refund. A later read that shows the round
  `canceled` or over replaces that state. This holds with overlap and without (a
  change for pages without overlap, which showed the refund line on any deadline
  with no receipt).

  With overlapping book rounds (W-100), each round's result is its own start's
  answer, released to the UI and the game in bet order (a `reveal` game's
  released result held in the bar until the game releases it or its 10 s
  deadline passes, W-101); a round with no commitment that is both no longer the
  newest and past W-84's 30 s wait is given up, with nothing signed, and a
  commitment that shows later is not taken up for it. The newest round takes a
  late commitment up, as above. A book round whose receipt is accepted while the
  answer has no valid `draw` and `payout` waits for the read only while it is
  the newest: one that is not, or stops being it (a newer bet's round is held),
  ends for the page at its receipt, since no read can show it, and is released
  in bet order with no amount (W-100, part 3). A round whose start deadline
  passes with no receipt proves nothing about its outcome. Whether it is the
  newest is decided at the deadline, before any read: one that is not ends the
  same way at once, "Round over" with no refund line, leaves flight, and is not
  read, so a later round's result is not held behind a read that cannot show it;
  the newest stays in flight until its read lands and is then shown as above
  (the refund line, its result, or "Round over", by what the read shows), even
  if a newer bet's round is held meanwhile (RFC-011 section F, decision 21).
  Only a signed receipt that refuses the start as late keeps the refund line for
  a round that is not the newest.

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
  beyond W-59's details. When a book round's result came from the start's answer
  (W-86), the first read whose `status` is `won` or `lost` is also checked
  against it: a `payout` (value or currency) or draw `index` that differs from
  the answer is a failure (the status is not compared: the answer has none). A
  read still at `starting` is not a mismatch; it is read again (W-86). A field
  the read lacks is not compared (W-29: nothing is inferred from an absent
  field), so an answer that gave `won` against a `lost` read with no `payout`
  member is not flagged; the verify page covers it.

  With overlapping book rounds (W-100), a round shown from its start's answer
  may never have a Snapshot that reveals `s` on the page: its reveal check is
  then left to the verify page, as for a read that never lands, and the player
  is not told otherwise.

- **W-88. The failed-round state.** A round that fails W-84's commitment check,
  W-86's receipt check, or W-87's reveal or agreement check puts the page in a
  state that: shows "This round failed its check" with what refused it as data
  (W-81's rule: no claim about fairness); offers the round's **verify link**,
  with its evidence (W-98), and the evidence download; takes **no further bet in
  this page** until it is reloaded or relaunched; and sends **one message on the
  operator channel** for the round, `se.operator/2`'s "a round failed its check"
  ([ADR-016](../../decisions/ADR-016-the-operator-protocol-se-operator-2.md),
  W-49b's amendment). The message names no round and carries no id, token, key,
  seed, amount, or evidence. A round is reported at most once. The state uses
  W-46's alert and W-45 to W-48's rules (focus, live region, contrast,
  keyboard); its words are PROVISIONAL (OQ-20). A round that fails once a next
  bet made another round the shell's (W-86's read of an earlier round landing
  late) is the round the state names, with its own check and verify link, not
  the round shown: the Wrapper takes it from the shell's `onRoundFailed` event,
  since the reads it gets carry checks of the current round only.

  With overlapping book rounds (W-100), a failed check also gives up every round
  in flight that has not been signed: none of them is signed afterwards, even if
  its commitment shows. A round already signed is still followed: its resend,
  its receipt check, and its result, so a stake already committed is not left
  without its answer. No bet goes after it, as above.

- **W-89. The session-ended page.** After a reload, or when the operator revokes
  the session or it expires (W-40a), the page says the session has ended and
  shows, for each round in the evidence store, its **verify link** (W-98) and
  the evidence download. The list shows on the session-ended card (both the
  ended and the lapsed session), under its heading and the relaunch control and
  outside the card's alert region (W-57): a section headed "Rounds kept in this
  browser", one entry per kept round: its round id over its controls (the copy
  control, the verify link, the download), which stack full width on a narrow
  card and share one compact row where the card has room (a card listing kept
  rounds is up to 34rem wide); a long list scrolls inside it, never the page;
  the bar keeps only the menu (decided by the human, 2026-12-11). Each link is
  the player's own copy, so the page may show a round id here, unlike W-40a's
  notice, which named no round. The page **resends a kept book start that has no
  receipt**, with the same bytes and W-86's rules, until a receipt arrives or
  its start deadline passes, so the round completes without a session. It does
  not resend a config start: the round cannot be played without the action key,
  which is gone, and the engine ends it by its rules. It signs nothing and
  starts no round.

- **W-90. A new launch resends first.** A launch in a tab whose store holds
  evidence first resends each kept book start that has no receipt and waits for
  its receipt or its start deadline, showing "Finishing your last round" while
  it waits; then it **deletes the finished evidence**: every record except a
  book start that has no receipt and whose start deadline has not passed (a
  resend that failed leaves it owed); only then does it redeem the launch code
  and boot. The launch shows none of the earlier evidence, so the next person on
  a shared device sees nothing of a finished round. A start that cannot be
  delivered by its deadline is dropped with the rest.

- **W-97. Withdrawn** with the `block` rule set (RFC-009 step 4): the
  `refuseOldRuleStarts` setting is gone and its refusal is the only behaviour
  (W-82). The id is not reused.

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

## Withdrawn ids

W-76 (the issuance), W-77 (the client seed), W-78 (the slot), W-79 (the signed
start under the `block` rule), W-80 (submission and receipts under it), and the
`block` text of W-81 are withdrawn with the kit's chain reads (RFC-009 step 4,
ADR-015 decision 7); W-97 is withdrawn above. A round started under the `block`
rule is still verified from its stored value, by the verify page
([verify page](../verify-page.md)), and the Wrapper starts none. No withdrawn id
is reused.

## Tests

Row T-57 of the [test plan](../wrapper.md#test-plan) covers W-75's configuration
field. The rows for the player-seed rule are T-62 (`signing`'s seed and hashes,
W-83), T-63 (the commitment check, W-84), T-64 (the evidence store, W-85), T-65
(the start, the receipt, and the resend, W-86), T-66 (the reveal check and the
failed-round state, W-87, W-88), T-67 and T-68 (the browser runs, W-85 to W-90),
and T-69 (the link's evidence, W-98), on the test plan's table. The verify
page's are VT-23 (unit), VT-24 (the fragment), and VT-25 (browser). T-58 to T-61
were the `block` start's and are withdrawn with it.
