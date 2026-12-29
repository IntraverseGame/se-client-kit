# The batched record (V-46 to V-48)

Part of the [Verify page spec](../verify-page.md), section
[Contract](../verify-page.md#contract). It extends check 20
([V-39](./the-player-seed-rule-set.md)); the choice is
[ADR-026](../../decisions/ADR-026-the-batched-record-check.md).

A round's record reaches the chain in one of two **forms**. In the **per-round**
form the registry holds the round itself (V-39). In the **batched** form the
engine signs a statement of each record, collects many statements in one Merkle
tree, signs the tree's root in a **batch head**, and writes only that root to
the `RecordRootRegistry` contract. A log of heads belongs to one registry
address, so a batched round still names the registry its commitment names.

## Requirements

- **V-46. The chain decides the form.** `playerSeed.records` in the verify body
  carries the round's `form` (`per_round` or `batched`; absent means
  `per_round`), its statements, and its proofs. The page reads the registry's
  `getRound` first, whatever the body says:
  - **the registry holds a record, in any status, and the form is `batched`:**
    the check fails, with the right hash too. The form is fixed when the round
    is created, and the engine signs no per-round authorization for a batched
    one;
  - **the registry holds a record, and the form is not `batched`:** V-39
    applies, and the served statements, proofs, and `records.close` are ignored.
    The closing hash of a `Closed` config round is built from the
    `closeAuthorization` alone;
  - **the registry holds none, and the form is not `batched`:** V-39 applies
    unchanged;
  - **the registry holds none, and the form is `batched`:** V-47 applies;
  - **the registry gives no usable answer** (no endpoint, another chain, no
    answer): the served statements and proofs are still checked against the
    signatures and hashes (V-47, items 1 to 3), and one that is wrong fails the
    check. Otherwise the check is "record not checked". It never passes without
    the chain.

  An unknown `form`, an unknown `kind`, a proof of more than 14 hashes, or more
  than four statements or proofs does not validate: the body is unreadable
  (V-10).

- **V-47. The checks of a batched record.** Each hash is the page's own; none is
  taken from a conclusion of the engine.
  1. **Statements.** A `RecordStatement` has a kind, the round, and an evidence
     hash, and there is at most one of each kind. The page rebuilds the evidence
     hash of each and compares it:

     | Kind         | Config round                                                                                             | Book round                                |
     | ------------ | -------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
     | 1 `created`  | the hash of the opening record                                                                           | the same                                  |
     | 2 `ready`    | `created` and the seed hash                                                                              | none: a book round that carries one fails |
     | 3 `closed`   | `ready`, the payout, the expired flag, the last action's hash, and the result hash, from `records.close` | the closing hash of V-39                  |
     | 4 `canceled` | `ready` and the hash of the signed cancel                                                                | `created`                                 |

     The signature recovers, strictly, to a signer of the **signer set**: the
     pinned engine signer, and that of each `earlierPins` pair with the same
     registry domain. `closed` on a round that is not won or lost, and
     `canceled` on one that is not canceled, voided, or refused, fail: so does
     either on a round that has not ended, and so do both together. A won or
     lost config round with a `closed` statement fails when `records.close` is
     absent or lacks the expired flag or the last action's hash. A book round's
     `records.close` has neither: its payout and result hash must be the
     round's. The seed hash is the one check 17 derived; before that it is the
     served `records.seedHash`, which check 17 compares with its own. A `ready`
     statement with neither fails. The signed cancel is the round's only action:
     first in sequence, over `ready`, with a signature that recovers, strictly,
     to the opening record's action key. The page hashes it itself, and builds
     no `canceled` hash from any other cancel: in this form no contract call
     checks the player's signature.

  2. **Paths.** The leaf is
     `keccak256(0x00 || abi.encode(uint8 version, uint8 kind, bytes32 roundId, bytes32 evidence))`
     with version 1. Each level is the Keccak-256 of the pair in ascending
     order, so a path needs no sides; a tree of one leaf is that leaf. The path
     leads from the leaf of a served statement to the proof's root. Kind 5
     (`proof`) is in the leaf format and is refused here.
  3. **Heads.** The proof's log is the round's registry domain, its sequence
     number and root are the head's, and the head's signature recovers to a
     signer of the set. A statement and its head may have different signers of
     the set. `leafIndex` is below the head's `leafCount`, and the path has at
     most `ceil(log2(leafCount))` hashes: no leaf of a tree is deeper, and an
     odd level adds none. `leafIndex` and `rootTransaction` are shown, and prove
     nothing: a path does not fix a position.
  4. **The records owed** are the ones the round's state calls for. The page
     needs the statement of each, and the leaf of the last one on chain:

     | State                                                                                                             | Records owed                               |
     | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
     | config, won or lost, or expired before or after a move                                                            | `created`, `ready`, `closed`               |
     | config, canceled; or voided or refused, with a statement                                                          | `created`, `ready`, `canceled`             |
     | config, voided and settled off chain                                                                              | `created`, `ready`                         |
     | config, voided or refused with no accepted start, or voided by staff, with no statement and not settled off chain | none                                       |
     | config, not ended                                                                                                 | `created`, and `ready` once it has started |
     | book, won or lost                                                                                                 | `created`, `closed`                        |
     | book, voided or refused                                                                                           | `created`, `canceled`                      |
     | book, not ended                                                                                                   | `created`                                  |

     A round that owes none is not checked, and the page words it as what the
     engine says. After an accepted start only staff can void a config round,
     and it can do so before the opening statements are signed: the page cannot
     tell that round from one whose records are withheld. Any other round with
     an accepted start owes its records. So does a book round's commitment, and
     withheld ones are late and then fail.

     A config round that expired before its first move is served as `canceled`
     with the close reason `expired`, no action, and no payout. Its `closed`
     statement must have the expired flag, no last action, and the bet as its
     payout, and a `canceled` one fails.

     A book round has no cancel, so one served as `canceled` fails, in both
     forms and before any chain read.

     `settledOffChain` belongs to a config round that staff voided (the void
     reasons `ROOT_LOST` and `STAFF_CANCELLED`) and that has no `canceled`
     statement. On any other round it fails: it would hide a missing cancel.

  5. **The root.** One `rootOf(address,bytes32)` call to the
     `RecordRootRegistry` that `recordRootRegistry` pins (V-40), for the last
     leaf's proof. The root must be stored, not void, and have the head's
     sequence number and leaf count.
  6. **The terms.** For a config round, one `gameTerms(uint32,uint32)` call to
     the registry. Its answer must be the commitment's terms hash: in this form
     no contract call of the round compares the two.

  A visit makes at most three calls, one read each, with V-3's timeout.

  | Situation                                                                                                                                      | Row says                                  | Verdict                        |
  | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- | ------------------------------ |
  | the root of the last leaf is on chain, and items 1 to 6 hold                                                                                   | "the record matches", with the batch      | passes                         |
  | that root was posted after the window                                                                                                          | the same, with a caveat that it was late  | passes                         |
  | a record owed has no statement, inside its window                                                                                              | "record not written yet"                  | not a failure                  |
  | the last has a statement and no proof, inside the window                                                                                       | "record signed, not in a batch yet"       | not a failure                  |
  | it has a proof whose root is not on chain, inside the window                                                                                   | "record in a batch, not on chain yet"     | not a failure                  |
  | any of these three after the window                                                                                                            | "no record reached the chain"             | fails                          |
  | a statement, path, head, root, sequence number, leaf count or index, or terms hash that differs, or `settledOffChain` where item 4 allows none | the differing field and both values       | fails                          |
  | the root is void                                                                                                                               | "the root was voided"                     | fails, in or out of the window |
  | no `recordRootRegistry`, a call with no usable answer, or a hash the page cannot build                                                         | "record not checked"                      | not a failure, qualified       |
  | a round that owes no record                                                                                                                    | the engine says that nothing was recorded | not a failure                  |

  A hash the page cannot build stops a pass and hides no failure: the root is
  read first, and a missing or void root is reported as such.

  **The window** is V-39's 25 hours, for each record owed. For `created` and
  `ready` it runs from the receipt's `receivedAt` (the start deadline when there
  is no receipt). For `closed` and `canceled` it runs from `records.endedAt`.
  That time is not signed, so it counts as no later than 24 hours, the longest
  time limit a game can have, after the start of the window of `created`: the
  engine chooses the start deadline, so an accepted round's deadline bounds
  nothing. Without an end time the window is that of `created`.

- **V-48. A declared incident.** The body's `recordIncident` (`kind`, `chain` or
  `pipeline`; `declaredAt`; `endsAt`) says that the engine has declared a delay
  in writing records. The page shows it beside check 20. It is the engine's
  claim: it changes no status, no window, and no verdict. The status page lists
  the current ones ([V-49](./the-verifier-status.md)).

## Security

- The served form is untrusted. It can turn a pass into nothing: `batched` on a
  round the registry holds fails, and `per_round` on a batched round fails after
  the window.
- A statement or a head alone passes nothing. A pass needs the root on chain, at
  an address only the configuration names.
- The page does not check who signed the head stored on chain, and a registry's
  owner can block or void roots, which the page then shows as a missing or
  voided record.
- The page does less than the document's steps for a `RecordProof` in three
  places:
  - It does not compare the head's hash with `headHashAt`: item 3 needs a pinned
    signer on the head, and item 5 its root, sequence number, and leaf count on
    chain.
  - It reads one root, that of the last record owed (item 5). An earlier record
    owed needs its statement and no proof. Any other proof served is checked as
    items 2 and 3 say, and its root is not read. So a pass does not say that an
    earlier record is in a batch, or that the root of its batch is on chain or
    in force.
  - Each of its calls (`getRound`, `rootOf`, and, for a config round,
    `gameTerms`) reads the latest block when it is made, not a finalized one and
    not one block for all. So a pass can come before the root is final, and the
    answers can be of different blocks.
- The page is stricter than the document's step for a round the registry holds:
  the document checks its record there whatever `records.form` says, and the
  page fails one whose form is `batched` (V-46).
- Signers come from the configuration only (V-3, V-3b). An address in the body
  is never used as one.
- A demo round is not checked (V-41), whatever form it carries.

## Tests

VT-29 (unit) holds every row of V-47's table, the leaf and head hashes against
the vendored vectors, and the attacks: a forged statement or head, a signer
outside the set, a wrong path, sequence number, or leaf count, a proof of
another log, kind 5, a void or unknown root, a round the registry already holds,
a served end time after its bound, in the future, or missing, each call with no
answer, a leaf index or a path outside the batch, a missing earlier statement,
`settledOffChain` on a round that cannot have it, and a hash the page cannot
build. `batched-verdict.test.ts` runs the whole page over a signed win and a
signed cancel. VT-30 is the browser run. See the
[test plan](../verify-page.md#test-plan).
