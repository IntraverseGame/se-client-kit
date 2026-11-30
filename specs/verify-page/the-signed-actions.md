# The signed actions (V-23)

Part of the [Verify page spec](../verify-page.md), section
[Contract](../verify-page.md#contract). Issue #292.

Status: **items 1 to 4 built; items 5 to 9 specified, not built.** The rules
below follow from documents the kit already holds (the verify API document, the
signing spec, the vendored signing vectors), from the decisions of 2026-11-30
([Decisions](#decisions-2026-11-30): OQ-SA1, OQ-SA4, OQ-SA7, OQ-SA8, OQ-SA10,
and OQ-SA12), and from what the backend stated that day (the path reading and
the closing rules; its document text is **vendored at the synced version**). Ten
questions stay [open](#open-questions), none blocking, each with a recommended
answer the build follows until it is answered. The re-vendor has landed (the
synced version): the verify API document carries the path reading, the closing
rules, and `closeAuthorization` (read and kept, used by no check), and the five
recorded steps bodies are vendored. What still waits is building item 8 over the
closing rules and using the close authorization ([Hand-off](#hand-off)). **Built
(#292, items 1 to 4):** the order, the chain from the recomputed `T_0`, the
signatures under the registry pair check 3 selected, and the transcript head, in
`apps/verify/src/signed-actions-check.ts` (wired by `later-checks.ts`, shown by
`actions-view.ts`), over the `actions` and `transcriptHash` evidence the body's
reading now keeps; the
[staging of the verdict](#staging-while-items-5-to-9-are-not-built) is below.
Items 5 to 9 are shown "not checked" and are not built. Tests built:
`signed-actions-check.test.ts`, `signed-actions-limits.test.ts`,
`verify-round-actions.test.ts`, `render-actions.test.ts`, and the e2e rows of
`verify-page-recorded.spec.ts` ([the test plan](#test-plan-vt-17)).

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
status or payout: for a round of more than one step those wait for the backend's
publication (#290, decided by the backend's TPO: the multi-step payout schedule
and the status table, no date), so such a round still ends at V-8 until both
land ([The verdict](#the-verdict)).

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
  (2) **The closing rules (the engine's acceptance rules):** a cash-out is
  accepted only when the round is not terminal and at least one pick has
  survived; a cash-out never has "no step left" (when the last node survives,
  that pick itself closes the round `won` and nothing after it is accepted); a
  losing move is always the last action (round lost, payout 0); a last pick and
  a cash-out are final; a cancel is the only action of its round (sequence 1,
  `previous` = `T_0`); an expired round has no closing action (with no action it
  is refunded; with a survived pick it is a cash-out of the last survived path,
  whose last action is a surviving pick). W-23 to W-25 and
  [OQ-8](../wrapper.md#decided-questions) are the **shell's signing rules**, not
  these; "a step left" in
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

## The check (V-23)

**V-23. Check 10, the signed actions.** For a config round (a book round has
none, V-18), once it has ended, the page recomputes, with `signing`, from the
body's `actions`, `transcriptHash`, `commitment`, `seedHash`, `game.terms`, and
`recomputed.steps`. What is a mismatch is what the public sources support: items
1 to 7 and 9.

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
8. **The closing rules** (the engine's acceptance rules, as the backend stated
   them on 2026-11-30; vendored at the synced version, see
   [What the documents settle](#what-the-documents-settle)). Against the losers
   the page derives for the signed path (check 7's StepsDerive, once the seed
   matched), a violation is a **mismatch** naming the sequence:
   - a cash-out has at least one pick before it, every pick before it survived,
     and it is not preceded by a round-ending action;
   - a cash-out never has no step left: a pick that survives a node with no
     `next` closes the round `won`, and no action follows it;
   - a pick that loses (its option is among its step's losers) is the last
     action;
   - a cash-out is the last action, and so is a last pick;
   - a cancel is the only action of its round: sequence 1, `previous` = `T_0`,
     and nothing else in the list.

   An expired round has no closing action, so a list that stops at a surviving
   pick is not a violation (it was closed by its time limit, the engine's
   statement; with no action it was refunded). **The verify API document with
   this statement is vendored (the synced version), but item 8 is not built yet:
   it is shown "not checked", is never a mismatch, and does not change the
   check's result** (as check 9's item 5 does not; the text it shows today, "the
   closing rules are not yet in the vendored verify document", is no longer true
   and is replaced by the build of item 8). It is "not checked" too when check 7
   derived no losers (check 6 failed, a path too long, V-12 item 7). It is
   **not** run as an engine sequence over the vendored `closes` vectors:
   `cashout-max-depth` is a `closeRound` signing vector (schedule
   `deep-25-to-1`) that fixes a payout and the signing bytes, not a sequence the
   engine accepts, and item 8 may call its cash-out at full depth a mismatch.
   <!-- TODO(verify page, #292): a later increment (owner: the kit). Build item 8 (the closing rules) now that the vendored document carries them: turn item 8 from "not checked" into the mismatch check above, and replace its shown reason. Reason: the statement is vendored (the synced version), and the page does not check it yet. -->

9. **The replay agrees.** `recomputed.steps` has as many steps as the page's
   played steps, and step r's `node` and `option` equal `node_r` and `option_r`.
   (`losers` stay check 7's comparison; `survived` and `recomputed.kind` are
   validated and unused, [OQ-SA9](#open-questions).) A body with no `recomputed`
   leaves item 9 "not checked".

The check is a mismatch if any of items 1 to 7 and 9 mismatches (and, once item
8 is built, item 8); otherwise "not checked" if any of them is (the items that
ran are listed, as check 9 lists its own); otherwise it matches, with item 8
shown "not checked" beside the items that matched until it is built. It depends
on neither the kernel version nor the round's shape, so it runs for a round the
page cannot otherwise recompute (V-8), like check 9. A round that has not ended
shows check 10 as "not checked: the signed actions are published at the round's
close" and waits for the end (A-2, V-8), whatever its `actions` hold; on an
ended round a missing `newRound`, `commitment`, or `seedHash` (so no key,
domain, or `T_0`) is a mismatch naming it, as for checks 2 to 4.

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
list is a legitimate shape, not a mismatch: the backend stated that an expired
round with no action is refunded (vendored: the closing rules above). This holds
for a `canceled` round (decided) and, until the backend states that a result
needs a signed move, for a `won` or `lost` round (OQ-SA16: it then becomes a
mismatch). A `canceled` round with a signed `cancel` is checked as any list.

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
values, or "not checked" with its reason (item 8 and the list's completeness
among them). Then:

- **the statement**, built to [OQ-SA11](#open-questions): "the round's action
  key signed these actions, in this order, each over the one before", with the
  key in full (lowercase, as signed in `newRound`). It is shown **only when
  check 10 "matches"** (items 1 to 7 and 9 match, with item 8 "not checked"
  until it is built). In every other case (a mismatch, a "not checked" for the
  action limit, an empty list, an action outside the grammar, a body with no
  `recomputed`) the page shows the failing items and their values, or the reason
  the check was "not checked", and **not** the statement;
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
  status (the status of a round of more than one step is #290's) and never as a
  claim that the ending was legal (item 8): "the last move lost step j", "a
  cash-out was signed after j steps", "the last step was survived", "a cancel
  was signed", or "the actions stop with the round open: it was closed otherwise
  (a time limit is the engine's statement)"; shown only when the losers it uses
  were derived.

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
  **Precedence:** not ended, unknown kernel, voided, refused,
  `actions-not-checked`, `payout-not-recomputed`. A round of more than one step
  whose check 10 is "not checked" is therefore `actions-not-checked`: the path
  is what its payout and status would be computed over, so the unchecked path is
  the earlier unchecked statement.
- **A Coin Flip's round** (A-3's shape) reaches V-6 only if check 10 matches
  too, so its pick is the round's signed move: V-13's line "a Coin Flip's pick
  is the replay's too" goes. V-6 says that **the round's key signed the
  actions**, never that the player did, and that the **signed list's
  completeness** and the **closing rules** were not checked
  ([What it does not say](#what-it-does-not-say)).
- **A round of another shape** stays V-8 until #290 lands: `actions-not-checked`
  when check 10 is "not checked", and otherwise `payout-not-recomputed`, whose
  text says that **the played path is the round's signed path, checked by check
  10**, with the same completeness and closing-rules lines, and drops the
  sentence that the path is the replay's own (V-8, V-13, A-3). Its status and
  payout stay "not checked". When #290 lands and check 10 matches, the status
  and payout are recomputed from the derived path, its losers, the cash-out, and
  the status table the backend publishes, and that round can reach V-6; this
  spec does not state that rule.

### Staging while items 5 to 9 are not built

Items 1 to 4 are built; items 5 to 9 are not, so check 10 cannot yet "match"
(that needs items 1 to 7 and 9). **Check 10's own status is therefore "not
checked" while items 1 to 4 match**, with each of items 1 to 4's comparison
shown (a failing item names its sequence and values, and the first failing
action of an item is the one shown; when all match, the last), and items 5, 6,
7, and 9 listed "not checked: this page does not check it yet", item 8 as above,
and the line that the list's completeness is not checked. A mismatch of an item
1 to 4 (a bad signature, a broken chain, a wrong transcript hash, a refused
value, a missing `newRound`, `seedHash`, or `created` on an ended round) is a
**mismatch** of check 10 and makes the round V-7's, as above. The page shows the
statement "the round's action key signed these actions…" only when check 10
"matches", so **it is not shown until items 5 to 7 and 9 are built** (the view
renders it for a result that matches, and its tests exercise that path).

**The verdict ignores a check 10 that is "not checked" until then, and says
so.** The rules under [The verdict](#the-verdict) (a "not checked" check 10 is
V-8's `actions-not-checked`; a Coin Flip's round reaches V-6 only if check 10
matches too; V-6 says the round's key signed the actions) apply once items 5 to
9 are built. Until then, applying them would turn every Coin Flip round that
reads "matches" today into V-8, because check 10 cannot yet match, only for
items not yet built. So today: a check 10 mismatch makes the verdict a mismatch
(V-7); any other check 10 result (not checked: an empty list, more than 1000
actions, a round not ended, or items 1 to 4 matching with 5 to 9 unbuilt) does
not turn the verdict into V-8, `actions-not-checked` is not a reason yet, V-6
does not yet say the key signed the actions, and `payout-not-recomputed` keeps
its text that the path is the verify API's own replay. The "matches" is
**qualified** instead (V-6a): a won or lost round says in its heading that the
player's pick is not authenticated, and a canceled round says the same of its
cancellation unless check 10 authenticated a signed cancel (a `cancel` the
round's key signed, the round's only action, items 1 to 4 matching;
`hasSignedCancel`). An empty list for a canceled round is therefore qualified
and not yet V-8's `actions-not-checked` (OQ-SA8 stays decided for when items 5
to 9 are built). The comparisons and every row of check 10 are shown in all of
these cases.
<!-- TODO(verify page, #292): a later increment (owner: the kit). Build items 5 to 9; then V-8 requires check 10 to match (the `actions-not-checked` reason, V-6's wording that the round's key signed the actions, and `payout-not-recomputed`'s text for the signed path). Reason: until items 5 to 7 and 9 are built check 10 cannot match, so requiring it would turn every Coin Flip round that matches today into "not recomputable" for items not built. -->

### What it does not say

- **Not that the player signed.** The key is the one the signed `newRound` names
  (A-4: the page has no player key to compare it with), and `newRound` is signed
  by the backend, not by the player. The check says "the round's action key
  signed these actions". Only check 9, when the round carries a delegation, ties
  that key to a wallet; without it nothing here shows that a person, and not the
  backend or anyone holding the key, made the moves. The text, V-6's summary,
  and the README say "signed with the round's key" and never "the player
  signed".
- **Not that the list is complete.** The order and the chain stop gaps and
  reordering inside the list, and `transcriptHash` equals the list's own last
  hash, but both come from the same answer: a last action the API leaves out
  leaves a valid shorter list. What fixes the last action is the close's
  authorization. The verify API carries it now (`closeAuthorization`, vendored
  at the synced version), but the page does not check it; the label lifts with
  the completeness build ([OQ-SA1](#decisions-2026-11-30)); the on-chain record
  (#155) would fix it too. V-6, V-8, and V-13 say so.
- **Not the closing rules, until item 8 is built.** Item 8 is "not checked"
  until item 8 is built; the statement is vendored at the synced version
  (OQ-SA7): the page shows what the actions end with and claims nothing about
  whether that ending was legal.
- **Not when.** The evidence has no signing time and no deadline, so a
  `closeReason` of `expired` is the engine's statement
  ([OQ-SA2](#open-questions)).

### Errors and edge cases

| Situation                                                                                                                                                           | Behavior                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| a sequence gap or repeat, or a changed `previous`                                                                                                                   | check 10 mismatch (V-7), naming the sequence                                                                               |
| a signature that recovers to another address, a high `s`, a `v` of 0 or 1                                                                                           | mismatch naming the sequence; never normalized                                                                             |
| `kind` and the text disagree (`cash_out` with `pick row 0 tile 1`)                                                                                                  | mismatch (item 5)                                                                                                          |
| a non-canonical text (`pick row 00 tile 1`, `Pick row 0 tile 1`, two spaces)                                                                                        | outside the grammar: "not checked" (OQ-SA5)                                                                                |
| `transcriptHash` differs from the last action's hash                                                                                                                | mismatch (item 4)                                                                                                          |
| a cash-out with no pick before it or after a round-ending action; a cash-out with no step left; an action after a losing move; a cancel that is not the only action | item 8: "not checked" until the document is vendored, then a mismatch naming the sequence                                  |
| a path that does not extend the previous one, or a node not in `next`                                                                                               | mismatch (items 6 and 7)                                                                                                   |
| a tile at or above the node's `options`                                                                                                                             | mismatch (item 7)                                                                                                          |
| the replay's steps differ from the signed path                                                                                                                      | mismatch naming both (item 9); check 7 reads the signed path                                                               |
| a `won` or `lost` round with no action                                                                                                                              | "not checked"; V-8 `actions-not-checked` (OQ-SA16)                                                                         |
| a `canceled` round with no action                                                                                                                                   | "not checked"; V-8 `actions-not-checked` (OQ-SA8)                                                                          |
| a round that has not ended                                                                                                                                          | "not checked", waits for the end (V-8)                                                                                     |
| more than 1000 actions                                                                                                                                              | "not checked", the limit named (OQ-SA13); no statement; at most 100 rows shown, the rest counted (OQ-SA14)                 |
| any check 10 result other than "matches" (a mismatch, a "not checked")                                                                                              | the heading and every item's comparison or reason, and **not** the statement "the round's action key signed these actions" |
| a book round with `actions`                                                                                                                                         | body fails validation (V-10, V-18), as today                                                                               |
| a malformed `actions` field (`sequence` 0, a `path` entry above 255, a bad hex)                                                                                     | body fails validation (V-10), as today                                                                                     |

### Security

No new trust and no new input: the page reads the answer it already validates.
Check 10 holds no key and signs nothing, uses `signing` and Web Crypto only,
renders every action's text as text, follows no link, stores nothing, and emits
nothing (the verify page's Security section holds). A signed action is a public
value; none of it is secret.

### Test plan (VT-17)

Built for items 1 to 4: `signed-actions-check.test.ts` (the worked round and
every `closes` round replay to a match; a swapped order, a changed `previous`,
another key's signature, a high `s`, a `v` of 0 or 1, another kind's type,
another round id, another domain pair, another action key, a `transcriptHash`
off by one or absent, a sequence outside `uint32`, a lone surrogate, a missing
input, an empty list, a round not ended), `signed-actions-limits.test.ts` (lists
signed by an ephemeral `createSigner` key: 250 actions, a failure beyond row
100, 1001 actions), `verify-round-actions.test.ts` (the vendored
`signed-action/coinflip-cancel` vector's own signed cancel over the vendored
round's `T_0`: the verdict stays "matches", a bad signature or a wrong
`transcriptHash` makes it V-7's), `render-actions.test.ts` (the display, the
100-row cap with 101, 250, and 1001 actions, the statement only when the check
matches), and the e2e rows of `verify-page-recorded.spec.ts` (the recorded
rounds show items 1 to 4 matching, and a tampered text, signature, or
`transcriptHash` names check 10). The recorded rounds are e2e fixtures and are
not read by the unit tests; the vendored vectors stand in for them there. The
plan below is the whole plan; items 5 to 9 and their rows are not built.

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
- items 5 to 7 over page-written action lists on the vendored
  `kernel/public/v1/derive` terms (the `[3, 3, 4]` board and the deep path):
  every spelling that is not canonical, a path that does not extend, a node not
  in `next`, a tile out of range;
- item 8, over page-written action lists only (never over `closes`, whose
  `cashout-max-depth` is a `closeRound` signing vector, not a sequence the
  engine accepts, and whose rounds are tested by items 1 to 4): "not checked"
  before the document is vendored, and after it a mismatch for each rule (a
  cash-out with no pick before it, after a loss, after the last node's survivor,
  or after another cash-out; an action after a losing move; a cancel with
  another action or not at sequence 1), and none for a list that stops at a
  surviving pick or an empty list; the information about what the actions end
  with, as a pure function of the derived losers;
- item 9 and check 7's path source: a replay that differs in count, a node, or
  an option; a Coin Flip whose replay pick differs from its signed pick;
- the verdict: the Coin Flip recorded rounds (V-6 with check 10 matching and the
  completeness and closing-rules lines, the tampered copies naming check 10), a
  multi-step round at `actions-not-checked` for a grammar or limit case and at
  `payout-not-recomputed` with the new text when check 10 matches, the
  precedence between the two, a `canceled` round and a `won` or `lost` round
  with no action at `actions-not-checked`, a body with no `recomputed` (item 9)
  at `actions-not-checked`, a round that has not ended;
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
API): the recorded Coin Flip rounds match with check 10 shown, and a tampered
copy of each (an action's text, its signature, the replay's option) names check
10; a Cash or Crash round built by the harness (its actions signed with the
vector's public test key, which the e2e suite may read at run time) shows check
10 matching and V-8's text for the path; axe on both (V-14). The canned
`canceled` round of the e2e fake has no action, so it now ends at
`actions-not-checked`: the harness gives its matching copy a signed cancel, or
its rows change. No vendored vector is a verify API body, so the bodies are
written by the harness from the vectors, as for the other canned rounds; a
recorded multi-step body is [OQ-SA6](#open-questions)'s ask.

### Hand-off

To the implementer: V-23 (the check, its items, its display, the verdict);
**V-6** (check 10 matching, the key's wording, the completeness line, and the
closing-rules line until item 8 is built); **V-8** (six reasons, the new
`actions-not-checked` and the precedence before `payout-not-recomputed`, and its
text for the path); **V-12**'s introduction (check 10 beside check 9); **V-13**
(which has no line for the list's completeness today: add that the list's
completeness is not checked, and the closing rules until item 8 is built, and
drop "a Coin Flip's pick is the replay's too"); A-3 (the path sentence); the
evidence map's `steps` row; and the coverage text (the spec's "Coverage at
launch" and `apps/verify`'s README). Expected: `apps/verify` check module (a new
file; no `index.ts`), its tests and fixtures, `messages.ts`, the e2e harness
rows (including the canned `canceled` round's signed cancel), the README table,
and a note in the Wrapper's changesets (D-9). No change to `signing`,
`contracts`, or a dependency. The build of items 1 to 4 waits for nothing; items
5 to 7 and 9 apply the path reading the backend stated; item 8 is built after
the re-vendor of the synced version, which carries the backend's text (the
`TODO(#292)` at item 8).

**What is asked of the backend** (listed once; named contracts only). The
backend answered on 2026-11-30 (recorded on issue #292). Landed in the vendored
documents at the synced version: the close authorization (ask 1), the path
reading (ask 2), the closing rules (ask 3), and the recorded bodies (ask 4); the
kit keeps check 10 "completeness not checked" and item 8 (the closing rules)
"not checked" until the builds that use them.

1. **The close authorization** (OQ-SA1): in the verify API document (or the
   on-chain record, #155), the signed statement the registry takes at the close
   (`payoutAmount`, `expired`, `resultHash`, `lastActionHash`, its expiry and
   signature under the pinned signer), so the page can fix the last action, the
   payout, and the expiry. **Vendored at the synced version** as the optional
   `closeAuthorization` of `RoundVerification` (`CloseAuthorization`: `payout`,
   `expired`, `resultHash`, `lastActionHash`, `expiry`, `signature`; absent for
   a canceled round): the page validates and keeps it, and no check uses it yet.
2. **What a signed path entry means** (OQ-SA4): **settled by the backend
   2026-11-30, document text vendored at the synced version**
   (`SignedAction.path`): the reading in
   [What the documents settle](#what-the-documents-settle).
3. **The closing rules** (OQ-SA7): **settled by the backend 2026-11-30, document
   text vendored at the synced version** (`RoundVerification.status`): the rules
   in [What the documents settle](#what-the-documents-settle). The status table
   (#290) is separate and still awaited.
4. **Recorded multi-step verify bodies** (OQ-SA6): a cash-out, a loss, and a
   time-limit close (and a cancel, and a full-depth win). **Vendored at the
   synced version** as the five bodies `verify/v1/<case>` in `contracts`'
   test-only entry (`verifyBodies.v1`), like a vector; their `randomness_target`
   and `onchain_record` checks come from a local test stack and cannot be
   reproduced against a cluster, so a test uses them only where a check's inputs
   are in the body.

## Decisions (2026-11-30)

Decided 2026-11-30 (TPO); the rules above are written to them. OQ-SA4 and OQ-SA7
were then **settled by the backend** the same day (the document text is
[vendored at the synced version](#what-the-documents-settle)); OQ-SA7 was first
decided as the recommended option, revised, and then settled as below.

- **OQ-SA1. Completeness.** Check 10 ships labelled "completeness not checked"
  (V-6, V-8, and V-13 say so), and the backend was asked to publish the close
  authorization (ask 1; done at the synced version). Now that it is published, a
  later increment verifies it under the pinned signer, which fixes the last
  action, the payout, and `expired`. Rejected: waiting for it.
- **OQ-SA4. The path reading (settled by the backend, corrected).** A path entry
  is a node id; for a pick, `path[j]` equals `recomputed.steps[j].node`; the
  last entry is the node picked now; the tile is not in the path but in the text
  `pick row <r> tile <o>` with `r = len(path) − 1`, and `o` equals
  `recomputed.steps[j].option`; the first node is `nodes[0]` and each next node
  is in the previous one's `next`; a `cash_out` path is the survived node ids
  only; a cancel has no path. Applied by items 5 to 7 and 9. `shape` stays read
  as A-3 reads it and is not used for the path.
- **OQ-SA7. The closing rules (settled by the backend).** They are the engine's
  acceptance rules (item 8): a cash-out needs a survived pick and a round that
  is not terminal; a cash-out never has no step left; a losing move, a last
  pick, and a cash-out are final; a cancel is the only action of its round; an
  expired round has no closing action. **A violation is a mismatch, but only
  once the verify API document in `contracts` carries the statement** (it does,
  since the synced version); until item 8 is built it is "not checked" (the
  `TODO(#292)` at item 8). W-23 to W-25 are the shell's signing rules and are
  not the source. The vendored `cashout-max-depth` vector is a `closeRound`
  signing vector, not an engine sequence, so VT-17 does not run item 8 over
  `closes`.
- **OQ-SA8. A `canceled` round with no action.** It is "not checked" (nothing
  signed to check) and ends at `actions-not-checked`; it is not a mismatch (the
  backend stated that an expired round with no action is refunded). A `won` or
  `lost` round with none is [OQ-SA16](#open-questions).
- **OQ-SA10. Check 7's path.** Check 7 reads the signed path when items 5 to 7
  matched, and the replay's path otherwise.
- **OQ-SA12. The verdict.** `matches` needs check 10 to match; a check 10 that
  is "not checked" on an ended config round gives the new V-8 reason
  `actions-not-checked`, before `payout-not-recomputed`; a round of more than
  one step still needs #290 for `matches`.

## Open questions

Each is for the human to answer through the question tool. None blocks the
build: the recommended answer is what the build follows until it is answered,
and an unanswered one stays a `TODO`. (OQ-SA1, OQ-SA4, OQ-SA7, OQ-SA8, OQ-SA10,
and OQ-SA12 are [decided](#decisions-2026-11-30).)

- **OQ-SA2. The expiry.** `closeReason: expired` has no deadline or time in the
  evidence. **Recommended: shown as the engine's statement, never checked**, and
  fixed by OQ-SA1's authorization (`expired`) once published. Basis: nothing in
  the document can check it.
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
  **Recommended: no, until #290,** because the end of a round with a time limit
  or a credited loss is the status table's. Basis: the TPO's #290 decision.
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
  the backend states it** (with the status table, #290). Basis: only publicly
  supported rules are mismatches (OQ-SA7). A Coin Flip round with no action
  already fails check 7 (it has no pick).
