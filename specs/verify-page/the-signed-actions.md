# The signed actions (V-23)

Part of the [Verify page spec](../verify-page.md), section
[Contract](../verify-page.md#contract). Issue #292.

Status: **items 1 to 10 built; item 8 checks the closing rules the vendored
document states, and item 10 the engine's signed close statement
(`closeAuthorization`) when the body carries one.** The rules below follow from
documents the kit already holds (the verify API document, the signing spec, the
vendored signing vectors), from the decisions of 2026-11-30
([Decisions](#decisions-2026-11-30): OQ-SA1, OQ-SA4, OQ-SA7, OQ-SA8, OQ-SA10,
and OQ-SA12), and from what the backend stated that day (the path reading and
the closing rules; its document text is **vendored at the synced version**, and
carries the closing rules in part). Fifteen questions stay
[open](#open-questions), none blocking, each with a recommended answer the build
follows until it is answered. The re-vendor has landed (the synced version): the
verify API document carries the path reading, the closing rules it states, and
`closeAuthorization`, and the five recorded steps bodies are vendored; item 10
uses the close authorization. What still waits is the closing rules the document
does not state, what `resultHash` is computed from, and the signed struct's
field list in the document itself ([Hand-off](#hand-off)). **Built (#292):** the
order, the chain from the recomputed `T_0`, the signatures under the registry
pair check 3 selected, and the transcript head (items 1 to 4, in
`signed-actions-check.ts` and `signed-hash.ts`); the grammar of each text, the
played path, each pick inside the terms, and the replay's agreement (items 5 to
7 and 9, in `signed-grammar.ts` and `signed-path.ts`); the closing rules the
document states, over the losers check 7 derives (item 8, in
`signed-closing.ts`); the close authorization, which fixes the last action, the
payout, and the time-limit flag (item 10, in `signed-close-authorization.ts`);
check 7 reading the signed path when items 5 to 7 match (`fairness-run.ts`);
wired by `later-checks.ts`, shown by `actions-view.ts`, over the `actions`,
`transcriptHash`, and `closeAuthorization` evidence and the replay the body's
reading keeps. **The verdict requires check 10 to match**
([The verdict](#the-verdict)): the V-8 reason `actions-not-checked`, V-6's
wording that the round's key signed the actions (and, only when item 10 matched,
that no later action was dropped), and `payout-not-recomputed`'s text for the
signed path are built. Tests built are listed in
[the test plan](#test-plan-vt-17).

## Why

For a round of more than one step the page recomputes the seed and each played
step's losing options, but takes **which steps and options were played** from
the verify API's own replay (`recomputed.steps`), as it takes a Coin Flip's pick
(V-12 item 7, V-13). The path is therefore the API's claim. The signed actions
(`actions`, `transcriptHash`) are evidence the page already validates and does
not use. Check 10 reads them: it authenticates them, derives the path and the
picks from them, and compares the replay with that derivation, so the path rests
on what the round's action key signed, not on what the API says it replayed.

This spec changes **where the path comes from**. It does not decide a round's
status or payout: check 7 does, over the signed path (#290, V-12 item 7), so a
round of more than one step reaches V-6 when check 10 matches and check 7
recomputed its end, and ends at V-8 otherwise ([The verdict](#the-verdict)).

## What the documents settle

- **The verify API document** (`RoundVerification`, `SignedAction`). `actions`
  is "the accepted signed actions, in order; empty before the close", required;
  each is `sequence` (from 1), `kind` (`action`, `cash_out`, or `cancel`: "the
  EIP-712 type it was signed as", `PlayerAction`, `PlayerCashOut`,
  `PlayerCancel`), `action` (text), `path` (integers 0 to 255), `previous` (a
  `bytes32`: "the transcript head it was signed over"), and `signature` (65
  bytes). `transcriptHash` is optional: "the struct hash of the last signed
  action, `T_last`". The document's `transcript` and `action_signatures` checks
  say what the API itself checks: action n has sequence n and `previous` the
  struct hash of action n − 1 (`readyHash` for the first), and every action
  recovers to the action key `newRound` names. `Commitment.registryChainId` is
  "the chain of the EIP-712 domain the authorization and the actions are signed
  under", so the **actions are signed under the same registry domain as the
  `CreateRoundAuth`** (`registryAddress` is its `verifyingContract`). A book
  round has no actions (V-18). `TermsNode` gives each node's `options` and its
  `next` ("the nodes reachable after surviving this one").
- **The signing spec** ([The cryptography](../client-kit/the-cryptography.md)).
  The three types share
  `(string action,uint8[] path,uint32 sequence,bytes32 round,bytes32 previous)`;
  `round` is the round id's `bytes32` form (the one check 1 binds to the id the
  page asked for); a signature is 65 bytes, `v` 27 or 28, low `s`, and
  `recoverAddress` refuses any other and the zero address; `T_n` is the struct
  hash of the signed message and `T_0` is
  `keccak256(abi.encode(created, seedHash))` (`hashReady`, check 4). `signing`
  already exports everything the check needs (`hashPlayerAction`,
  `hashPlayerCashOut`, `hashPlayerCancel`, `domainSeparator`, `typedDataDigest`,
  `recoverAddress`, `hashNewRound`, `hashReady`, `sameHex`, `actionGrammar`):
  **no new public API of `signing` and no new dependency**, and the page's
  bundle gains no cryptography.
- **The action grammar** (published by the backend's signed-action
  specification, restated in
  [What this spec does not own](../wrapper.md#what-this-spec-does-not-own)): a
  move is `pick row <r> tile <o>`, a cash-out `cash out`, a cancel `cancel`;
  canonical base-10 numbers, one space, rows and tiles from 0; a move's `path`
  is the node ids survived, then the node played, with `r = len(path) − 1`; a
  cash-out's `path` is the node ids survived; a cancel's is empty; the tile goes
  only in the text. The kit's own rule is that a path entry is the Snapshot's
  `config.steps[].index` and is a node id (`round-legality.ts`, `grammar.ts`,
  the `kernel/public/v1/derive` vectors' `path` of node ids).
- **What the backend stated on 2026-11-30 (vendored at the synced version,
  #292).** The backend settled two asks and wrote them into its verify API
  document (`SignedAction.path` and `RoundVerification.status` descriptions).
  **That text is in the vendored document** since the re-vendor at the synced
  version; this spec keeps "the backend stated" for the engine's rules the
  document restates. (1) **The path:** a path entry is a node id; for a pick,
  `path[j]` equals `recomputed.steps[j].node`; a pick signs the node ids
  survived and then the node picked, so its last entry is the node picked now;
  the tile is not in the path but in the action text `pick row <r> tile <o>`
  with `r = len(path) − 1`, and `o` equals `recomputed.steps[j].option`; the
  first node is `nodes[0]` and each next node is in the `next` of the node
  before; a `cash_out` path is the survived node ids only; a cancel has no path.
  (2) **The closing rules.** The vendored document carries one sentence of them,
  in `RoundVerification.status`: "A closed steps round accepts no action after a
  losing pick, a last pick or a cash-out, and a cancel is its only action", with
  a last node being a `TermsNode` whose `next` is empty and a steps round `won`
  on "a surviving last pick or a cash-out". Item 8 checks that sentence and no
  more. W-23 to W-25 and [OQ-8](../wrapper.md#decided-questions) are the
  **shell's signing rules**, not these; "a step left" in
  [Rendering from the Snapshot](../wrapper/rendering-from-the-snapshot.md)
  (W-24) is the Wrapper's offering condition for the cash-out control.
- **What the vendored vectors pin.** `signing.json` holds the worked round's
  four actions and nine `closes` rounds (Cash or Crash with cash-outs, a loss,
  an expired close with actions, an expired close with none, a player's cash-out
  after the deadline, unchecked terms with one action `spin` and an empty path,
  and a `player-cancel`), each action with its struct hash, digest, signature,
  and signer, and each round's `ready`, `lastActionHash`, and `closed`.
  `snapshot/signed-action/` and `snapshot/typed-data/` pin a cash-out, a cancel,
  and a round's three picks (chains from `T_0`). `kernel/public/v1/derive` pins
  the losers along a path of node ids. `signing`'s tests replay all of them.
- **An observation, not a vector.** The two Coin Flip rounds the backend
  recorded (the e2e fixtures `recorded-rounds/*.json`, each the verify API's
  answer as recorded) carry one `action` each. A scratch replay with `signing`
  (not committed) on 2026-11-30 found, for both: the action's `previous` is the
  body's `readyHash`; its signature recovers, under
  `(SuperEngine, 1, registryChainId, registryAddress)` and `round` =
  `newRound.roundId`, to `newRound`'s action key; and `transcriptHash` is its
  struct hash. The verify API's actions therefore recompute with the kit's own
  code as described below.
- **The close authorization (vendored at the synced version).** The verify API
  document's `closeAuthorization` (`CloseAuthorization`: `payout` (an `Amount`),
  `expired`, `resultHash`, `lastActionHash`, `expiry`, `signature`) is "the
  engine's signed EIP-712 `CloseRoundAuth` of the round's close, the signed
  statement of the last action. It is signed under the same registry domain and
  by the same runtime key as `createRoundAuth` (`commitment.adminSigner`). A
  verifier that recovers `signature` to that address and finds `lastActionHash`
  equal to `transcriptHash` (32 zero bytes when there is no action) knows no
  later action was dropped." `lastActionHash` is "the struct hash of the last
  action, `T_last`; 32 zero bytes when the round ended without an action",
  `expired` is "the round closed by its time limit", `payout` is "the payout the
  close authorizes", and `expiry` is "expiry of the authorization, Unix
  seconds". It is absent for a canceled round and for a book round (the recorded
  `steps-cancel` body carries none). The document names the type, the domain,
  and the key; it does **not** list the struct's fields or their types, and does
  not say what `resultHash` is computed from. The struct is the one the signing
  spec and `signing` already hold (`hashCloseRoundAuth`:
  `CloseRoundAuth(bytes32 roundId,uint128 payoutAmount,bool expired,bytes32 resultHash,bytes32 lastActionHash,uint256 expiry)`),
  which the vendored `signing.json` vectors pin for six `closeRound` rounds; and
  the four recorded bodies that carry a close authorization (`steps-cash-out`,
  `steps-expired`, `steps-full-depth-win`, `steps-loss`) each recover, with
  `signing` under their own `(SuperEngine, 1, registryChainId, registryAddress)`
  and `roundId` = `newRound.roundId`, to their `commitment.adminSigner`, with
  `lastActionHash` equal to `transcriptHash`, `payout` equal to the body's, and
  `expired` equal to whether the body has `closeReason` `expired`. So the digest
  is reproducible from the kit's own code and the document's words, and no new
  public API of `signing` is needed ([OQ-SA17](#open-questions) to
  [OQ-SA21](#open-questions)).

## The check (V-23)

**V-23. Check 10, the signed actions.** For a config round (a book round has
none, V-18), once it has ended, the page recomputes, with `signing`, from the
body's `actions`, `transcriptHash`, `commitment`, `seedHash`, `game.terms`,
`recomputed.steps`, and, when it has one, `closeAuthorization`. What is a
mismatch is what the public sources support: items 1 to 10, item 8 over the
closing rules the vendored document states, item 10 over the close
authorization's own words.

1. **The order.** Action k has `sequence` k (from 1, no gap, no repeat). A
   `sequence` below 1 or not a safe integer never reaches the check: the body
   parser refuses it and the whole body is unreadable (V-10); a gap, a repeat,
   or a value above `uint32` does reach it.
2. **The chain.** The first action's `previous` is `T_0`, **recomputed** by the
   page (`hashReady(created, seedHash)`, check 4's own value, never the body's
   `readyHash`), and each later action's `previous` is the struct hash the page
   recomputed for the one before it.
3. **The signatures.** Each action is hashed as its `kind`'s type (`action` as
   `PlayerAction`, `cash_out` as `PlayerCashOut`, `cancel` as `PlayerCancel`)
   over `action`, `path`, `sequence`, `round` (`newRound`'s `roundId` word), and
   `previous`; its digest is under **the registry pair check 3 selected** (the
   current pair, or an earlier pin, V-3b; the current pair when no pair matched,
   as check 3 does); its signature is canonical (the strict `recoverAddress`: no
   normalization of a high `s` or a `v` of 0 or 1, no zero address, W-21) and
   recovers to `newRound`'s action key, by bytes (`sameHex`). A value `signing`
   refuses (a sequence outside `uint32`, a text with a lone surrogate, a
   malformed signature) is a mismatch naming the action's sequence and the
   refused field, never an exception.
4. **The transcript head.** `transcriptHash` equals the last action's recomputed
   struct hash. With no action, see [OQ-SA3](#open-questions).
5. **The grammar.** Each action's text is the canonical text of its kind and
   path: a move matches `pick row <r> tile <o>` with the published number form,
   `r = len(path) − 1`, and a non-empty path; a cash-out is `cash out`; a cancel
   is `cancel` with an empty path. The tile is in the text and never in the
   path. The page reads `r` and `o` with a fixed pattern and **rebuilds the text
   with `actionGrammar`**, requiring byte equality, so no other spelling is read
   as a move. A text outside the grammar (the vectors' `spin`) leaves items 5 to
   9 "not checked", never a mismatch ([OQ-SA5](#open-questions)).
6. **The played path.** The moves (`kind` `action`), in order, counted from 0:
   the pick at row r has a path of r + 1 node ids, the first r of them the
   previous pick's path (the node ids survived) and the last, `path[r]`, **the
   node picked now**; its **played step** is `(node_r, option_r)`, `node_r` =
   `path[r]` and `option_r` the tile `o` of its text. A cash-out's path is the
   last pick's path (the node ids survived only); a cancel has none. The played
   steps are the path the page derives.
7. **A pick inside the terms.** `node_r` is a node of `game.terms.nodes`;
   `node_0` is the first node, `nodes[0]`, and `node_r` is in the `next` of
   `node_{r−1}` ([OQ-SA4](#decisions-2026-11-30); the document's `TermsNode`);
   `option_r` is below that node's `options`.
8. **The closing rules the verify API document states**
   (`RoundVerification.status`: "A closed steps round accepts no action after a
   losing pick, a last pick or a cash-out, and a cancel is its only action";
   `TermsNode.next` is empty for a last node; vendored at the synced version,
   see [What the documents settle](#what-the-documents-settle)). Over the signed
   path and the losers the page derives for it (check 7's StepsDerive, once the
   seed matched), a violation is a **mismatch** naming the sequence:
   - no action follows a losing pick (its option is among its step's losers), a
     last pick (a pick that survives a node with no `next`, which closes the
     round `won`), or a cash-out: the first action after one is the violation,
     and the comparison names it and the action that closed the round;
   - a cancel is the only action of its round: with any other action in the
     list, the cancel is the violation. Its sequence 1 and its `previous` =
     `T_0` are items 1 and 2's, so a cancel alone with another sequence is those
     items' mismatch. This rule reads the list alone and runs without the
     losers.

   A list that stops at a surviving pick is not a violation: the document states
   no rule that a round's actions must end with a closing one. **Item 8 is "not
   checked"** when items 5 to 7 did not match (there is no played path) and when
   check 7 derived no losers for it (check 6 failed, a path too long, V-12 item
   7), except for the cancel rule. When it ran and holds, it is one comparison,
   "matches", and check 10 matches when items 1 to 9 match; a violation makes
   check 10, and the verdict, a mismatch. **The page checks no more than the
   document states.** Any other closing rule is never a mismatch here, and V-6
   says that no other closing rule was checked. Item 8 is **not** run as an
   engine sequence over the vendored `closes` vectors: `cashout-max-depth` is a
   `closeRound` signing vector (schedule `deep-25-to-1`) that fixes a payout and
   the signing bytes, not a sequence the engine accepts, and item 8 calls its
   cash-out at full depth a violation; the tests check those rounds without
   losers, so item 8 is "not checked" for them.
   <!-- TODO(verify page, #292): a later increment (owner: the kit; waits for the backend, which states the remaining closing rules in its verify document). Ask the backend to state its remaining closing rules in the verify API document, then add each as a mismatch of item 8 and lift V-6's sentence. Reason: the vendored document carries one closing-rules sentence, and the page checks only that. -->

9. **The replay agrees.** `recomputed.steps` has as many steps as the page's
   played steps, and step r's `node` and `option` equal `node_r` and `option_r`.
   (`losers` stay check 7's comparison; `survived` and `recomputed.kind` are
   validated and unused, [OQ-SA9](#open-questions).) A body with no `recomputed`
   leaves item 9 "not checked".
10. **The close authorization** (OQ-SA1, OQ-SA17 to OQ-SA21). When the body
    carries a `closeAuthorization`, the page recomputes its digest with
    `signing` (`hashCloseRoundAuth` over `newRound`'s `roundId` word, the
    `Amount`'s base units as `payoutAmount`, `expired`, `resultHash`,
    `lastActionHash`, and `expiry`; the Amount's own decimals and currency are
    not signed) under **the registry pair check 3 selected** (as item 3), and
    makes up to four comparisons, each named for the field it compares:
    - **the signature** recovers (strict `recoverAddress`, as item 3) to the
      pinned runtime signer of that pair, which is the address check 3 recovers
      `createRoundAuth` to and equals `commitment.adminSigner` when check 3
      matches; a value `signing` refuses (a payout above `uint128`, a malformed
      signature) is a mismatch naming the close authorization and the refused
      field, never an exception;
    - **`lastActionHash`** equals the struct hash the page recomputed for the
      list's last action (item 4's value; 32 zero bytes with no action). The
      page compares the recomputed hash, not the body's `transcriptHash`; they
      are equal when item 4 matches;
    - **`payout`**, written in the bet's decimals and currency (the signed
      integer is base units of the round's currency), equals the payout check 7
      recomputed. When check 7 recomputed none (no signed path, an end it does
      not cover, a canceled round), there is nothing to compare: the line says
      so ("not checked") and is not a mismatch. An `Amount` whose own decimals
      or currency differ from the bet's is a mismatch, since they are unsigned;
    - **`expired`** equals whether the body's `closeReason` is `expired` (the
      document: `closeReason` "set when the round closed by its time limit",
      `expired` "the round closed by its time limit"). The signature makes this
      the signed fact check 7's time-limit rule reads.

    **Not compared:** `resultHash` (signed, but the document does not say what
    it is computed from: "not checked", listed) and `expiry` (signed; the page
    has no clock and the document states no rule, so a past expiry is shown as
    signed and never a mismatch). **Completeness** is established when the
    signature and `lastActionHash` match: the engine's close statement names
    this exact last action, so no later action was dropped. A mismatch of any of
    the four is a mismatch of check 10 (V-7). A body with **no
    `closeAuthorization`** (a canceled round, a book round, an older body)
    leaves item 10 absent: the completeness line is shown as "not checked" as
    before, and check 10 is not thereby "not checked" (the label never was a
    reason).

The check is a mismatch if any of items 1 to 10 mismatches; otherwise "not
checked" if any of items 1 to 9 is (the items that ran are listed, as check 9
lists its own); otherwise it matches. Item 8 "matches" only adds one comparison:
check 10 matches when items 1 to 7, 8, and 9 match, and item 10, when the body
carries a close authorization, matches. It depends on neither the kernel version
nor the round's shape, so it runs for a round the page cannot otherwise
recompute (V-8), like check 9. A round that has not ended shows check 10 as "not
checked: the signed actions are published at the round's close" and waits for
the end (A-2, V-8), whatever its `actions` hold; on an ended round a missing
`newRound`, `commitment`, or `seedHash` (so no key, domain, or `T_0`) is a
mismatch naming it, as for checks 2 to 4.

**Check 7 reads the signed path.** When items 5 to 7 matched, check 7's played
path is `(node_r, option_r)` of item 6, and a Coin Flip's pick (A-3, V-12
item 7) is the signed move's `option_0`, not the replay's. The replay's `losers`
are still compared with the page's own StepsDerive. When items 5 to 7 did not
match, check 7 keeps today's behavior (the replay's path, shown as the API's
own) and check 10 carries the failure; the order of derivation is items 5 to 7,
then check 7's derivation ([OQ-SA10](#decisions-2026-11-30)).

**An empty list** (OQ-SA8 decided, OQ-SA16 open). With no action, items 1 to 7
and 9 have nothing to compare, and nothing signed is checked: check 10 is "not
checked" and the round's verdict reason is `actions-not-checked` (V-8; a voided
or refused round is that reason first, as the precedence below says). An empty
list is a legitimate shape, not a mismatch: the document does not say that a
round must carry an action. This holds for a `canceled` round (decided) and,
until the backend states that a result needs a signed move, for a `won` or
`lost` round (OQ-SA16: it then becomes a mismatch). A `canceled` round with a
signed `cancel` is checked as any list. **With a close authorization** whose
`lastActionHash` is not 32 zero bytes (or whose signature does not recover to
the pinned signer), item 10 still runs on the empty list, and the check is a
mismatch: the engine's statement names an action the list does not hold, so the
list was emptied ([OQ-SA20](#open-questions)). When it matches (zero bytes), the
check stays "not checked" as above.

**Limits.** A body of more than 1000 actions is not authenticated: check 10 is
"not checked" with the limit named, the page-side bound that V-12 item 7 sets
for a path (`MAX_PLAYED_STEPS`), since the document bounds neither list and each
action costs a signature recovery on the main thread, where the page may run no
worker (Security). The cost is not measured: a build measures it on
`cashout-max-depth` (25 moves and a cash-out) and records it here. Measured (the
build of items 1 to 4, in Node on the builder's machine, not a browser's main
thread): about 0.8 ms per action, so 1000 actions take about 0.8 s; the limit
stays 1000 (OQ-SA13).
<!-- TODO(verify page, #292): a later increment (owner: the kit). Measure the browser main-thread cost of 1000 actions (about 0.8 s in Node); chunk with an await between batches or show a progress note if real rounds approach the limit. Reason: the recovery loop is synchronous and may jank the page. -->
<!-- TODO(verify page, #292): a later increment (owner: the kit). Measure the same on a browser's main thread (the recovery per action, on a slow device) and confirm or change the page-side limit. Reason: the cost was measured in Node only. -->

### What the page shows

A heading "10. Signed actions: <result>" in V-6's list, in the numeric order of
the checks, and each item's comparison in every case: "matches" or its two
values, or "not checked" with its reason (item 8, the close authorization's
result hash and, when check 7 recomputed none, its payout, and the list's
completeness among them). Then:

- **the statement**, built to [OQ-SA11](#open-questions): "the round's action
  key signed these actions, in this order, each over the one before", with the
  key in full (lowercase, as signed in `newRound`). It is shown **only when
  check 10 "matches"** (items 1 to 10 match). When item 10 also matched, a
  second line follows: "the engine's signed close statement names the last of
  these actions, so no later action was dropped". In every other case (a
  mismatch, a "not checked" for the action limit, an empty list, an action
  outside the grammar, a body with no `recomputed`, no losers for item 8) the
  page shows the failing items and their values, or the reason the check was
  "not checked", and **not** the statement;
- an ordered list of the actions, one line each: its sequence, its kind, its
  text as text, and "signed by the round's key" or the two addresses that
  differ; the actions' `previous` and struct hashes are not listed, their
  comparisons are in the items. **At most 100 rows are rendered** (a render cap,
  `MAX_DISPLAYED_ACTIONS`, OQ-SA14), always, and above it the page says how many
  actions were omitted. The cap is separate from the 1000-action authentication
  limit: a body over that limit is "not checked" and still renders at most 100
  rows;
- the played path as derived (when items 5 to 7 matched): each step's node and
  option, capped the same way;
- the end of the actions, as information and never compared with the round's
  status (the status is check 7's, V-12 item 7) and never as a claim that the
  ending was legal (that is item 8's, and only as far as the document states):
  "the last move lost step j", "a cash-out was signed after j steps", "the last
  step was survived", "a cancel was signed", or "the actions stop with the round
  open: it was closed otherwise (a time limit is the engine's statement)"; shown
  only when the losers it uses were derived.

Every value is text, never markup. The list is an ordered list with no
interaction beyond the page's own controls; the accessibility rules of V-14
apply. The English texts are drafts in `apps/verify/src/messages.ts`, as check
9's are, and are reviewed before the check is offered on production.

### The verdict

- A mismatch of any item makes the round V-7's, naming check 10 and the two
  values compared; it is never V-10.
- A check 10 that is "not checked" on an ended config round keeps the round from
  V-6. Its V-8 reason is a new one, `actions-not-checked` (no retry unless a
  limit or the chain read is the cause) ([OQ-SA12](#decisions-2026-11-30)).
  **Precedence:** a failed check (V-7), then voided, refused, unknown kernel,
  not ended, then `actions-not-checked`, then `payout-not-recomputed`. A round
  of more than one step whose check 10 is "not checked" is therefore
  `actions-not-checked`: the path is what its payout and status would be
  computed over, so the unchecked path is the earlier unchecked statement.
- **A Coin Flip's round** (A-3's shape) reaches V-6 only if check 10 matches
  too, so its pick is the round's signed move: V-13's line "a Coin Flip's pick
  is the replay's too" goes. V-6 says that **the round's key signed the
  actions**, never that the player did, what it checked of the closing rules (no
  action after a losing pick, a last pick, or a cash-out, and a cancel alone),
  and that the **signed list's completeness** (unless item 10 matched, below),
  the close statement's result hash, and any other closing rule were not checked
  ([What it does not say](#what-it-does-not-say)). **When the body carries a
  close authorization and item 10 matched**, V-6 says instead that the engine's
  signed close statement names the last of the actions, so no later action was
  dropped, and drops the completeness sentence; it still says that the result
  hash and any other closing rule were not checked. A round with no close
  authorization (a canceled round, an older body) keeps the completeness
  sentence.
- **A round of another shape** reaches V-6 when check 10 matches and check 7
  recomputed its status and payout over the derived path, its losers, and its
  closing action (#290, V-12 item 7). Otherwise it is V-8: `actions-not-checked`
  when check 10 is "not checked", and `payout-not-recomputed` when check 7
  recomputed no status (an end the vendored steps payout vectors and the verify
  API document do not cover), whose text says that **the played path is the
  round's signed path, checked by check 10**, with the same completeness line
  (or, when item 10 matched, the line that no later action was dropped) and the
  cash-out line, and drops the sentence that the path is the replay's own (V-8,
  V-13, A-3).

### What it does not say

- **Not that the player signed.** The key is the one the signed `newRound` names
  (A-4: the page has no player key to compare it with), and `newRound` is signed
  by the backend, not by the player. The check says "the round's action key
  signed these actions". Only check 9, when the round carries a delegation, ties
  that key to a wallet; without it nothing here shows that a person, and not the
  backend or anyone holding the key, made the moves. The text, V-6's summary,
  and the README say "signed with the round's key" and never "the player
  signed".
- **Not that the list is complete, unless the close authorization says so.** The
  order and the chain stop gaps and reordering inside the list, and
  `transcriptHash` equals the list's own last hash, but both come from the same
  answer: a last action the API leaves out leaves a valid shorter list. What
  fixes the last action is the close's authorization: when the body carries it
  and item 10 matches, the page says no later action was dropped. A round
  **without** a `closeAuthorization` (a canceled round, a book round, an older
  body) keeps the label "completeness not checked" in V-6, V-8, and V-13, and
  the on-chain record (#155) would fix it too.
- **Not every closing rule.** Item 8 checks the sentence the vendored document
  carries (OQ-SA7) and no more: no other closing rule is checked, and what the
  actions end with is information that claims nothing about whether that ending
  was legal.
- **Not when.** The evidence has no signing time and no deadline. A
  `closeReason` of `expired` is the engine's statement, now **signed** in the
  close authorization's `expired` flag (item 10 compares the two); no time or
  deadline is checked, and a close authorization's `expiry` is shown as signed
  and never compared ([OQ-SA2](#open-questions)).
- **Not the result hash.** The close authorization signs a `resultHash` the
  document does not say how to recompute, so the page shows it as not checked
  ([OQ-SA19](#open-questions)).

### Errors and edge cases

| Situation                                                                                       | Behavior                                                                                                                   |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| a sequence gap or repeat, or a changed `previous`                                               | check 10 mismatch (V-7), naming the sequence                                                                               |
| a signature that recovers to another address, a high `s`, a `v` of 0 or 1                       | mismatch naming the sequence; never normalized                                                                             |
| `kind` and the text disagree (`cash_out` with `pick row 0 tile 1`)                              | mismatch (item 5)                                                                                                          |
| a non-canonical text (`pick row 00 tile 1`, `Pick row 0 tile 1`, two spaces)                    | outside the grammar: "not checked" (OQ-SA5)                                                                                |
| `transcriptHash` differs from the last action's hash                                            | mismatch (item 4)                                                                                                          |
| a close authorization whose signature recovers to another address, or is refused                | mismatch (item 10); the page says the signature is not the pinned signer's, never normalizes it                            |
| a `lastActionHash` that is not the last action's struct hash (32 zero bytes with none)          | mismatch (item 10): a later action was added, or the last one dropped                                                      |
| a signed payout or `expired` flag the page recomputed otherwise                                 | mismatch (item 10), naming the field                                                                                       |
| a close authorization with check 7 recomputing no payout                                        | the payout line is "not checked"; the other comparisons run                                                                |
| a past `expiry`                                                                                 | never a mismatch (no clock, no rule in the document)                                                                       |
| no `closeAuthorization` (canceled, book, older body)                                            | item 10 absent; "completeness not checked" stays; check 10 unaffected                                                      |
| an action after a losing pick, a last pick, or a cash-out; a cancel that is not the only action | item 8: a mismatch naming the sequence                                                                                     |
| a cash-out with no pick before it                                                               | not stated by the vendored document: not checked, never a mismatch (the `TODO(#292)` at item 8)                            |
| no losers (check 7 derived none) or items 5 to 7 not matching                                   | item 8 "not checked" (a cancel alone excepted), so check 10 is "not checked"                                               |
| a path that does not extend the previous one, or a node not in `next`                           | mismatch (items 6 and 7)                                                                                                   |
| a tile at or above the node's `options`                                                         | mismatch (item 7)                                                                                                          |
| the replay's steps differ from the signed path                                                  | mismatch naming both (item 9); check 7 reads the signed path                                                               |
| a `won` or `lost` round with no action                                                          | "not checked"; V-8 `actions-not-checked` (OQ-SA16)                                                                         |
| a `canceled` round with no action                                                               | "not checked"; V-8 `actions-not-checked` (OQ-SA8)                                                                          |
| a round that has not ended                                                                      | "not checked", waits for the end (V-8)                                                                                     |
| more than 1000 actions                                                                          | "not checked", the limit named (OQ-SA13); no statement; at most 100 rows shown, the rest counted (OQ-SA14)                 |
| any check 10 result other than "matches" (a mismatch, a "not checked")                          | the heading and every item's comparison or reason, and **not** the statement "the round's action key signed these actions" |
| a book round with `actions`                                                                     | body fails validation (V-10, V-18), as today                                                                               |
| a malformed `actions` field (`sequence` 0, a `path` entry above 255, a bad hex)                 | body fails validation (V-10), as today                                                                                     |

### Security

No new trust and no new input: the page reads the answer it already validates.
Check 10 holds no key and signs nothing, uses `signing` and Web Crypto only,
renders every action's text as text, follows no link, stores nothing, and emits
nothing (the verify page's Security section holds). A signed action is a public
value; none of it is secret.

### Test plan (VT-17)

Built: `signed-actions-check.test.ts` (the worked round and every `closes` round
replay to items 1 to 7 and 9 matching and item 8 "not checked", checked without
losers because they are signing vectors and not engine sequences, except the
`player-cancel` round, a lone cancel, which matches; a cancel signed with
sequence 2 is item 1's mismatch; the unchecked vector's `spin` to items 5 to 9
"not checked"; a swapped order, a changed `previous`, another key's signature, a
high `s`, a `v` of 0 or 1, another kind's type, another round id, another domain
pair, another action key, a `transcriptHash` off by one or absent, a sequence
outside `uint32`, a lone surrogate, a missing input, an empty list, a round not
ended), `signed-actions-limits.test.ts` (lists signed by an ephemeral
`createSigner` key: 250 actions, a failure beyond row 100, 1001 actions),
`signed-closing.test.ts` (item 8 over page-written lists on the `[3, 3, 4]`
board: a list that stops at a surviving pick, picks and a cash-out, a losing
pick or a last pick as the last action, and a lone cancel hold; an action after
a losing pick, after a last pick, and after a cash-out, a cancel after another
action, and a cancel followed by another action are mismatches naming the
sequence; no losers, losers that do not cover the picks, and items 5 to 7 not
matching leave it "not checked"), `recorded-steps-check10.test.ts` (the five
recorded bodies `verify/v1/<case>`, vendored: through the page's own check
functions, check 3 under the body's own registry pair, check 5 and 7's losers
with the body's entropy value as block N's hash, and check 10 match for each,
item 8 ran, and the verdict is `matches` (#290: `recorded-steps-payout.test.ts`)
with checks 2 and 6 as stand-ins, since their inputs come from a local test
stack, and, for the four that carry a close authorization, item 10's four
comparisons match with the completeness label lifted while the canceled body
keeps it; the tampered copies (an action after the cash-out, after the losing
pick, a cash-out after the full depth win's last pick, a cancel after a pick, a
cancel with sequence 2) name item 8 or item 1; and the tampered close statements
(another body's signature, a changed `lastActionHash`, a payout off by one base
unit, a flipped `expired` flag, the time limit stripped from the body, a last
action dropped from the list, the statement removed) name item 10 or keep the
label), `signed-close-authorization.test.ts` (item 10 over lists and close
statements signed by ephemeral `createSigner` keys, each field changed on its
own, once under a valid signature and once after signing: another key's
signature, the pinned signer and never the body's, a changed `lastActionHash`, a
last action dropped, a statement naming no action over a list that has some, a
payout off by one base unit, an `Amount` whose decimals differ, a flipped
`expired` flag, a `closeReason` the statement does not sign, a high `s`, a
payout above `uint128`, a past expiry and a clock far ahead, no payout
recomputed, no close authorization, an empty list with a statement naming an
action), `signed-close-vectors.test.ts` (the six `closeRound` rounds of the
vendored `signing.json`, whose close statements recover to the vector's signer
and name the last action, checked without losers like the other `closes`
rounds), `signed-grammar.test.ts` (item 5: every spelling outside the grammar is
"not checked", a kind and a text that disagree, a row that is not
`len(path) - 1`, a cancel with a path, a cash-out with a tile),
`signed-path.test.ts` (items 6 and 7 on the `[3, 3, 4]` board and the branching
board of the vendored `derive` vectors: a path that does not extend, a first
node that is not `nodes[0]`, a next that is not in `next`, a node the terms
lack, a tile at or above `options`, a cash-out path that is not the last pick's;
and the path check 7 reads), `signed-replay.test.ts` (item 9: a replay that
differs in count, node, or option, no replay; what the actions end with, as a
pure function of the derived losers), `fairness-run-signed-path.test.ts` (check
7 compares the signed path's steps when items 5 to 7 matched and the replay's
otherwise, and a Coin Flip's pick is the signed move's),
`verify-round-actions.test.ts` (the vendored `signed-action/coinflip-cancel`
vector's own signed cancel over the vendored round's `T_0`: the verdict is
"matches", no action is `actions-not-checked`, a bad signature, a wrong
`transcriptHash`, or a replay that disagrees makes it V-7's),
`verify-verdict-actions.test.ts` (the verdict's precedence),
`render-actions.test.ts` (the display, the played path, the 100-row cap with
101, 250, and 1001 actions, the statement only when the check matches, item 8's
comparison, and a violation's two values), `render-close-authorization.test.ts`
(item 10's comparisons, the close statement shown only when it matched and the
completeness label lifted only then), `render-verdict-actions.test.ts` (V-6's
and V-8's texts, with and without the close authorization matched), and the e2e
rows of `verify-page-recorded.spec.ts` (the recorded rounds match with check 10
matching and the statement shown, the completeness label kept since the
recordings carry no close authorization, and a tampered text, signature,
`transcriptHash`, replay option, or an added close authorization the pinned
signer did not sign names check 10) and `verify-page-actions.spec.ts` (the
canned matching round, a round with no signed action, a round of another shape,
a replay that disagrees). The recorded Coin Flip rounds are e2e fixtures and are
not read by the unit tests; the vendored vectors stand in for them there. The
plan below is the whole plan. There is no e2e row of a **matched** close
authorization: the e2e suite holds no signing code and signs nothing (the
recorded rounds carry no close authorization), so a matched statement is covered
by the unit tests over the recorded steps bodies, the six vendored `closeRound`
rounds, and the ephemeral keys. There is no e2e row of a multi-step round with
signed picks: the e2e suite holds no signing code, and the recorded steps
bodies' `randomness_target` and `onchain_record` come from a local test stack
the fake cannot reproduce (checks 2 and 6), so the multi-step path is covered by
the unit tests over the recorded bodies, and the canned other-shape round is
closed by the vendored cancel.

Unit (`apps/verify`), against the vendored vectors, each item with a passing
case and a case per failure:

- items 1 to 4 and 3's refusals against `signing.json`'s worked round and every
  round of `closes` (kinds, `T_0`, struct hashes, signatures, signers,
  `lastActionHash`, the `player-cancel` round, the expired closes, the
  post-deadline cash-out), and `snapshot/signed-action/` and
  `snapshot/typed-data/` for the chains; negatives derived from them (a changed
  `previous`, a swapped order, another kind's type, a high `s`, a `v` of 0 or 1,
  another `round`, another domain pair, another signer, `transcriptHash` off by
  one);
- item 10, over the six `closeRound` rounds of `signing.json` (the vector's
  engine signer as the pinned one: the statement recovers and names the list's
  last action), the four recorded bodies that carry a close authorization (all
  four comparisons match), and lists and statements signed by ephemeral
  `createSigner` keys for the negatives: each field changed under a valid
  signature and after signing, as the `Built` list says;
- items 5 to 7 over page-written action lists on the vendored
  `kernel/public/v1/derive` terms (the `[3, 3, 4]` board and the deep path):
  every spelling that is not canonical, a path that does not extend, a node not
  in `next`, a tile out of range;
- item 8, over page-written action lists only (never over `closes`, whose
  `cashout-max-depth` is a `closeRound` signing vector, not a sequence the
  engine accepts, and whose rounds are tested by items 1 to 4): a mismatch for
  each rule the document states (an action after a losing pick, after the last
  node's survivor, or after a cash-out; a cancel with another action), a cancel
  with a sequence other than 1 as item 1's, and none for a list that stops at a
  surviving pick or a lone cancel; "not checked" with no losers; and the same
  rules over the recorded bodies' actions with an appended action; the
  information about what the actions end with, as a pure function of the derived
  losers;
- item 9 and check 7's path source: a replay that differs in count, a node, or
  an option; a Coin Flip whose replay pick differs from its signed pick;
- the verdict: the Coin Flip recorded rounds (V-6 with check 10 matching and the
  completeness and cash-out lines, the tampered copies naming check 10), a
  multi-step round at `actions-not-checked` for a grammar or limit case and at
  `payout-not-recomputed` for an end check 7 does not recompute, the precedence
  between the two, a `canceled` round and a `won` or `lost` round with no action
  at `actions-not-checked`, a body with no `recomputed` (item 9) at
  `actions-not-checked`, a round that has not ended;
- the display: the statement "the round's action key signed these actions" is
  shown for check 10 "matches" and absent for a mismatch, for each "not checked"
  (the 1000-action limit, an empty list, an action outside the grammar, no
  `recomputed`), with the heading and every item's comparison or reason shown in
  all of them; at most 100 action rows are rendered (a body of 101, 250, and
  1001 actions: the count of omitted actions is stated, and the 1001 case is
  "not checked" for the limit and still renders 100 rows), and a failing item
  beyond row 100 still names its sequence.

The glue bodies take their signatures from the vectors where they fit and
otherwise from an ephemeral `createSigner` key made in the test: no key is
written into a file ([OQ-SA15](#open-questions)). E2e (browser, the fake verify
API): the recorded Coin Flip rounds match with check 10 matching, and a tampered
copy of each (an action's text, its signature, the replay's option) names check
10; a round of another shape (the canned one, closed by the vendored signed
cancel) shows check 10 matching and V-8's text for the signed path; axe on the
round with no signed action (V-14). The canned `canceled` round of the e2e fake
had no action, so it would end at `actions-not-checked`: the harness gives its
matching copy the vendored signed cancel, and `noActionRound` is the copy
without it. No vendored vector is a verify API body, so the bodies are written
by the harness from the vectors, as for the other canned rounds; a recorded
multi-step body is [OQ-SA6](#open-questions)'s ask.

### Hand-off

Built (#292), items 1 to 10: V-23 (the check, its items, its display, the
verdict); **V-6** (check 10 matching, the key's wording, what was checked of the
closing rules, the completeness line unless the close authorization matched, the
line that no later action was dropped when it did, and the line that no other
closing rule was checked); **V-8** (six reasons, the new `actions-not-checked`
and the precedence before `payout-not-recomputed`, and its text for the signed
path); **V-12**'s introduction (check 10 beside check 9) and item 7 (the path
and the pick are the signed ones when items 5 to 7 match); **V-13** (the list's
completeness, unless the close authorization names its last action, and any
other closing rule are not checked, and the pick is the signed move's); A-3 (the
path sentence); the evidence map's `steps` row; and the coverage text (the
spec's "Coverage at launch" and `apps/verify`'s README). No change to `signing`,
`contracts`, or a dependency. A note in the Wrapper's changesets (D-9). Item 8
is built over the closing rules the vendored document states (the `TODO(#292)`
at item 8 keeps the rest); item 10 over the close authorization's own words.

**What is asked of the backend** (listed once; named contracts only). The
backend answered on 2026-11-30 (recorded on issue #292). Landed in the vendored
documents at the synced version: the close authorization (ask 1), the path
reading (ask 2), one closing-rules sentence (ask 3, partly), and the recorded
bodies (ask 4); check 10's item 10 uses the close authorization, and item 8
checks only the closing rules the document carries. Asked of the backend in the
vendored document: the closing rules it does not state (ask 3), and, for item
10, the signed struct's field list and types (the document names
`CloseRoundAuth`, the domain, and the key, and the kit takes the struct from the
signing spec and its vectors) and what `resultHash` is computed from, so the
page can lift the one field it still shows as not checked (ask 5).

1. **The close authorization** (OQ-SA1): in the verify API document (or the
   on-chain record, #155), the signed statement the registry takes at the close
   (`payoutAmount`, `expired`, `resultHash`, `lastActionHash`, its expiry and
   signature under the pinned signer), so the page can fix the last action, the
   payout, and the expiry. **Vendored at the synced version** as the optional
   `closeAuthorization` of `RoundVerification` (`CloseAuthorization`: `payout`,
   `expired`, `resultHash`, `lastActionHash`, `expiry`, `signature`; absent for
   a canceled round): **used by item 10** (the page recovers the signature to
   the pinned signer and compares `lastActionHash`, `payout`, and `expired`).
2. **What a signed path entry means** (OQ-SA4): **settled by the backend
   2026-11-30, document text vendored at the synced version**
   (`SignedAction.path`): the reading in
   [What the documents settle](#what-the-documents-settle).
3. **The closing rules** (OQ-SA7): **settled by the backend 2026-11-30, document
   text vendored at the synced version** (`RoundVerification.status`), which
   carries one sentence of the closing rules, the one item 8 checks: the page
   checks what the document carries, in
   [What the documents settle](#what-the-documents-settle). The backend is asked
   to state the remaining rules in the document (the `TODO(#292)` at item 8).
   The status text (#290) is vendored and used by check 7, not by item 8.
4. **Recorded multi-step verify bodies** (OQ-SA6): a cash-out, a loss, and a
   time-limit close (and a cancel, and a full-depth win). **Vendored at the
   synced version** as the five bodies `verify/v1/<case>` in `contracts`'
   test-only entry (`verifyBodies.v1`), like a vector; their `randomness_target`
   and `onchain_record` checks come from a local test stack and cannot be
   reproduced against a cluster, so a test uses them only where a check's inputs
   are in the body.
5. **The close authorization's struct and its result hash** (OQ-SA19): the
   verify API document names the type `CloseRoundAuth`, the domain, and the key,
   but not the struct's fields and types, and not what `resultHash` is computed
   from. The page signs nothing and takes the struct from `signing` (the signing
   spec's `CloseRoundAuth`, its vectors, and the recorded bodies replay it); the
   backend is asked to state both in the document, so a future change of the
   struct is not found out by a mismatch, and `resultHash` can be recomputed.
   <!-- TODO(verify page, #292): a later increment (owner: the kit; waits for the backend, which states what `resultHash` is computed from and the struct's fields in its verify document). Recompute `resultHash` where the document states how, and show it as matched instead of not checked. Reason: the page signs over it but cannot say what it is. -->

## Decisions (2026-11-30)

Decided 2026-11-30 (TPO); the rules above are written to them. OQ-SA4 and OQ-SA7
were then **settled by the backend** the same day (the document text is
[vendored at the synced version](#what-the-documents-settle)); OQ-SA7 was first
decided as the recommended option, revised, and then settled as below.

- **OQ-SA1. Completeness.** Check 10 shipped labelled "completeness not checked"
  (V-6, V-8, and V-13 said so), and the backend was asked to publish the close
  authorization (ask 1; done at the synced version). **Built (item 10):** the
  page verifies it under the pinned signer, which fixes the last action, and
  compares its payout and `expired` flag. V-6 loses the sentence only when the
  close authorization is present and matched; a round without one keeps the
  label ([OQ-SA17](#open-questions) to [OQ-SA21](#open-questions)). Rejected:
  waiting for it.
- **OQ-SA4. The path reading (settled by the backend, corrected).** A path entry
  is a node id; for a pick, `path[j]` equals `recomputed.steps[j].node`; the
  last entry is the node picked now; the tile is not in the path but in the text
  `pick row <r> tile <o>` with `r = len(path) − 1`, and `o` equals
  `recomputed.steps[j].option`; the first node is `nodes[0]` and each next node
  is in the previous one's `next`; a `cash_out` path is the survived node ids
  only; a cancel has no path. Applied by items 5 to 7 and 9. `shape` stays read
  as A-3 reads it and is not used for the path.
- **OQ-SA7. The closing rules (settled by the backend).** **A violation is a
  mismatch, but only for what the verify API document in `contracts` carries**
  (since the synced version: no action after a losing pick, a last pick, or a
  cash-out, and a cancel is its only action; item 8 is built over that
  sentence). Any other rule is never a mismatch until the document states it
  (the `TODO(#292)` at item 8). W-23 to W-25 are the shell's signing rules and
  are not the source. The vendored `cashout-max-depth` vector is a `closeRound`
  signing vector, not an engine sequence, so VT-17 does not run item 8 over
  `closes`.
- **OQ-SA8. A `canceled` round with no action.** It is "not checked" (nothing
  signed to check) and ends at `actions-not-checked`; it is not a mismatch (the
  document does not say that a round must carry an action). A `won` or `lost`
  round with none is [OQ-SA16](#open-questions).
- **OQ-SA10. Check 7's path.** Check 7 reads the signed path when items 5 to 7
  matched, and the replay's path otherwise.
- **OQ-SA12. The verdict.** `matches` needs check 10 to match; a check 10 that
  is "not checked" on an ended config round gives the new V-8 reason
  `actions-not-checked`, before `payout-not-recomputed`; a round of more than
  one step also needs check 7 to have recomputed its end (#290) for `matches`.

## Open questions

Each is for the human to answer through the question tool. None blocks the
build: the recommended answer is what the build follows until it is answered,
and an unanswered one stays a `TODO`. (OQ-SA1, OQ-SA4, OQ-SA7, OQ-SA8, OQ-SA10,
and OQ-SA12 are [decided](#decisions-2026-11-30).)

- **OQ-SA2. The expiry.** `closeReason: expired` has no deadline or time in the
  evidence. **Recommended: shown as the engine's statement, never checked as a
  time**, and now fixed by the close authorization's signed `expired` flag (item
  10 compares the two; built). Basis: nothing in the document can check a
  deadline, and the authorization's own `expiry` is shown as signed and compared
  with nothing.
- **OQ-SA3. `transcriptHash` with no action.** The document says "the struct
  hash of the last signed action" and the vectors' registry value for none is
  zero. **Recommended: absent is correct; a value with no action is shown, never
  a mismatch,** until the backend states it. Basis: the field is optional and
  the text is silent.
- **OQ-SA5. An action outside the grammar.** The `unchecked` vector signs `spin`
  with an empty path. **Recommended: items 5 to 9 "not checked", the
  authenticity items still run, never a mismatch and never V-6.** Basis: the
  published grammar is the three forms; a game that signs another spelling is
  not one the kit can read.
- **OQ-SA6. Do the vendored vectors suffice?** They pin the signing of every
  action kind, the chain, `lastActionHash`, the losers along a path of node ids
  and the Coin Flip recordings. They do not pin: a verify API body with
  `actions`, a signed path joined to a seed and its losers (no signed round has
  a seed), negative cases for a pick outside the terms, or a multi-step replay.
  **Recommended: enough for items 1 to 5 (replayed), not for 6 to 9 end to end;
  derive the negatives from the vectors, and ask the backend for recorded
  multi-step bodies (ask 4).** Basis: VT-17's plan; AGENTS.md (vectors
  append-only; no vendored vector is a verify body). Until then the multi-step
  e2e rows use harness-built bodies.
- **OQ-SA9. `survived` and `recomputed.kind`.** Compare the page's derived end
  with the replay's `kind` and its `survived` flags, one-sided like OQ-B3?
  **Recommended: no.** Check 7 compares the page's derived end with the body's
  `status` and `payout` (V-12 item 7, #290), not with the replay's `kind`, which
  is `none` for a round closed by a time limit. Basis: OQ-SP2.
- **OQ-SA11. The number and the wording.** One check "10. Signed actions" with
  items (as check 9), not two (the document's `transcript` and
  `action_signatures`) and not a comparison inside check 7; the statement
  "signed with the round's key", never "the player signed". **Recommended: as
  written; the texts are staging drafts, reviewed before production** (as
  V-22's). Basis: the issue asks for "its own check"; 8 is book rounds' and 9 is
  the delegation's; renumbering would churn V-12, V-19, the README, and the
  tests. Affects the wording only.
- **OQ-SA13. The actions limit.** 1000, the path limit's value, or the
  Snapshot's 256 steps plus one closing action? **Recommended: 1000, measured
  first** (the TODO above). Basis: V-12 item 7.
- **OQ-SA14. The display of many actions.** All actions as a list, or a cap?
  **Recommended: an ordered list capped at 100 rows (a render cap,
  `MAX_DISPLAYED_ACTIONS`), then the count of actions omitted, with no
  `<details>`.** Basis: V-14; the page has no inline style or script; the cap
  bounds the page whatever the body holds. The cap is separate from the
  authentication limit of OQ-SA13: the items still run over every action up to
  that limit, and an item that fails names its sequence and values whether or
  not its row is displayed.
- **OQ-SA15. The key in unit tests.** May the verify page's unit tests read the
  signed-action vector's public test key at run time, as the e2e suite and the
  `shell`'s tests may (an AGENTS.md change)? **Recommended: no; take signatures
  from the vectors and sign glue with an ephemeral `createSigner` key.** Basis:
  AGENTS.md names only those two exceptions; no key then enters a file.
- **OQ-SA16. A `won` or `lost` round with no action.** Check 10 is "not checked"
  and the round's reason is `actions-not-checked`: no public document states
  that a result needs a signed move. **Recommended: it becomes a mismatch once
  the backend states it** (the status text of #290 does not). Basis: only
  publicly supported rules are mismatches (OQ-SA7). A Coin Flip round with no
  action already fails check 7 (it has no pick).
- **OQ-SA17. Where the close authorization lives.** An item of check 10 (item
  10), not a separate check number. **Recommended and built: item 10 of
  check 10.** Basis: the close authorization fixes the same signed list check 10
  authenticates, and its comparisons (the last action, the payout, the flag) are
  about that list; a new check 11 would churn V-12, V-19, the README, and the
  tests, and the spec's own numbering gives check 10 "Signed actions" (as
  OQ-SA11 decided one check with items); the absent case then needs no check of
  its own. Rejected: a check 11 (a second "signed actions" heading), a
  comparison inside check 7 (check 7 does not read signatures).
- **OQ-SA18. The key.** The document says the close authorization is signed "by
  the same runtime key as `createRoundAuth` (`commitment.adminSigner`)".
  **Recommended and built: the signature recovers to the pinned runtime signer
  of the registry pair check 3 selected**, never to the body's
  `commitment.adminSigner`. Basis: check 3 already requires `createRoundAuth` to
  recover to that pinned signer and `commitment.adminSigner` to equal it, so
  when check 3 matches the two are the same address, and when it does not the
  verdict is a mismatch already; reading the pinned one keeps the configuration
  the only trust anchor (V-3b: the evidence only selects among the configured
  pairs and never adds a key). The digest is under the same pair as item 3.
- **OQ-SA19. What is compared.** The close authorization signs six fields.
  **Recommended and built:** the signature; `lastActionHash` against the last
  action's recomputed struct hash (zero bytes with no action: the document's
  words); `payout` against the payout check 7 recomputed (the signed integer is
  base units in the bet's decimals and currency; the `Amount`'s own decimals and
  currency are unsigned and a difference from the bet's is named) and, when
  check 7 recomputed none, "not checked" (never a mismatch); `expired` against
  `closeReason` (the document's two descriptions are the same statement).
  **`resultHash` is "not checked"**: the document does not say what it is
  computed from. **`expiry` is never compared** (no clock; no rule in the
  document; a past expiry is not a mismatch), and the signature covers it. The
  fields are one lump of evidence, so each comparison is a line of check 10 and
  any mismatch is check 10's. The struct's field list is not in the document
  either; the kit takes it from the signing spec and the vendored signing
  vectors, and the four recorded bodies replay it (asked of the backend: ask 5).
- **OQ-SA20. A close authorization over an empty list.** With no action, nothing
  signed is authenticated, so check 10 is "not checked"; but a close
  authorization whose `lastActionHash` is not 32 zero bytes (or whose signature
  is not the pinned signer's) says an action existed. **Recommended and built:
  item 10 still runs on an empty list, and a mismatch is a mismatch of check 10;
  a match leaves the check "not checked" and the completeness label** (the list
  was not authenticated by items 1 to 9, so the page does not call it complete).
  Basis: the document says "32 zero bytes when there is no action", so a
  non-zero value is the engine's statement that an action was dropped.
- **OQ-SA21. A body with no close authorization.** A canceled round, a book
  round, and an older body carry none. **Recommended and built: item 10 is
  absent, check 10 is unaffected, and the completeness label stays** in V-6,
  V-8's text, and V-13; V-6 loses the sentence only when the close authorization
  is present and item 10 matched. Basis: the document says it is absent for a
  canceled round and a book round, so absence is a shape and not a fault; making
  it a mismatch (or a "not checked" that keeps V-6 away) would reject every
  canceled round. A close authorization on a book round (the document says there
  is none) is carried and used by no check (a book round has no check 10, V-18).
