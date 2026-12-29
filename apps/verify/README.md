# `@intraverse/se-client-verify`

The SuperEngine verify page: paste a round id and see the round recomputed in
your browser from its public evidence, without taking the verification service's
word for the result.

**Status:** pre-release. It is an application, not an npm package, and is never
published on its own: it ships inside the Wrapper's release, under `verify/`. It
holds the page's checks, its states (the form, checking, matched, mismatched,
not recomputable, not found, the service's errors, the service being
unreachable, and a configuration error), and their accessible view and its HTML
page, built on the recomputation that rests on the SuperEngine fairness kernel,
kernelVersion 1. It reads the verify API (`GET /verify/v1/rounds/{roundId}`) as
the vendored verify API document defines it, and it uses none of the answer
until the answer validates against that document.

## What it checks at launch, by game shape

The page recomputes every check end to end for a round of one step with two
options, such as Coin Flip, and, for a round of more steps (Cash or Crash and
similar), whenever its signed actions end it in a way the kernel's published
steps payout vectors and the verify API document cover. It does not claim more:
a round whose end they do not cover never reads "matches"; public text about the
page says the same. The table lists the checks the page performs for each shape;
whether each one matches depends on the round's evidence and outcome (for
example, an invalid signature makes check 3 report a mismatch, for a Cash or
Crash round as for any other).

| Game shape                        | Checks performed                                                                                                                                                                                                                                                                                                                                                                                                                               | Shown as "not checked"                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One step, two options (Coin Flip) | checks 1 to 7; check 10 (the signed actions: their order, their chain, the round's key's signatures, the transcript head, the grammar of their texts, the path they play, each pick inside the game's terms, the replay's agreement with that path, the closing rules the verify API document states, and, when the body carries it, the engine's signed close statement: its signature, the last action, the payout, and the time-limit flag) | none for a round that carries its evidence, except check 9 when its wallet notice is newer than the page's copy, and, for a round with no close statement, that the list of signed actions is complete, and any other closing rule                                                                                                                                                                |
| Another shape (Cash or Crash)     | checks 1 to 4 and 6; check 5 (commitment and reveal); check 7's seed, each played step's losing options, and its status and payout, over the signed path; check 10                                                                                                                                                                                                                                                                             | check 7's payout and won, lost, or cashed-out status for an end the vectors and the document do not cover (a cash-out with no survived pick, a time limit beside a closing action, a list that stops at a surviving pick with no time limit); that the list of signed actions is complete for a round with no close statement, any other closing rule, and a close statement's result hash (#292) |
| Book round                        | checks 1 and 5 to 8 when the body carries the mode's table (check 8 includes the payout and the won or lost label), checks 1 and 5 to 7 otherwise                                                                                                                                                                                                                                                                                              | check 8 (the draw, the table's commitment, the payout, and the won or lost label) when the body carries no table (a table of more than 250,000 rows comes with its commitments only); check 8 does not apply to a canceled round (no row was drawn)                                                                                                                                               |

In every row, check 6 is not a match: the page takes the round's stored block
value and says it did not check it against the chain (a match then lists check 6
as not run).

For another shape the page recomputes each played step's losing options from the
seed and the game's terms, over the steps the signed actions play, and compares
them with the verify API's replay of the round; which steps were played, and
which option was taken in each, is what the round's key signed (check 10
compares the replay with it). It then recomputes the round's status and payout
from the terms, the signed path, the closing action, and the bet the backend
signed, as the vendored steps payout vectors and the verify API document state
them: a losing pick is lost and pays 0, a cash-out or a surviving last pick is
won and pays the schedule's payout, and a time limit after a surviving pick pays
the schedule's payout, won at or above the bet and lost below it. Such a round
can read "matches". The payout is the game's full payout, never the credit (the
winnings only) that a free-bet round shows in the Snapshot, and the page says
so. An end the sources do not cover is not recomputed: the round is "not
recomputable", never "matches". For a book round the page recomputes the table's
Merkle root, entry count, and total weight from `book.table`, redraws the row
from the revealed seed, and recomputes the payout and the won or lost label from
that row's multiplier; a `won` or `lost` book round whose body carries no table
is "not recomputable" (a canceled book round has no check 8 and is not held to
this).

## Rounds started under the player's seed

A round the engine started under the player's seed (rule set `player-seed`) has
checks of its own, 12 to 20, beside checks 1, 9, and 10: the signed commitment
(12), the player's start (13), the seed parts (14), the engine's receipt (15),
the secret (16), the result recomputed from the round id, the secret, and the
player's seed, with no block read (17), what a refused or cancelled drawn round
would have paid (18), the player's own evidence against the engine's data (19),
and the registry record (20). The page takes the rule set from the verify data's
`startRule` and from the evidence; if they differ the round fails, and a rule
set it does not know is "not recomputable". The player's evidence comes in the
link's fragment: it is read once, bounded and validated, removed from the
address bar, kept in memory only, and never sent. Without it, checks 14 and 19
run on the engine's data alone and a match says which checks could not be run.
Check 20 reads the registry through the record endpoint the configuration names
(`recordEndpoint`); without one it is "not checked". For a round the registry
does not hold, and whose record is in a signed batch, it also checks the
engine's signed statement, the Merkle path, and the signed batch head, and reads
the root from the `RecordRootRegistry` contract the configuration names
(`recordRootRegistry`). It makes at most three `eth_call`s and reads no other
chain. A round started under a block is checked from the block value stored with
it: check 6 says the page did not check that value against the chain and links
the block in a public explorer.

Checks 2 to 4 do not apply to a book round (it has no signed creation
authorization and no ready evidence). Check 9 (the wallet link) appears for a
config round whose player linked a wallet, and never for a book round. Closing
rules of the signed actions that the verify API document does not state are not
checked (item 8 of check 10 checks the part it states).

**The signed actions** (check 10) are authenticated for a config round that has
ended, by the page's own recomputation: action k has sequence k; the first
action's `previous` is the ready hash the page recomputes, and each later one's
is the struct hash of the one before; each signature is canonical and recovers,
under the registry the signature check selected, to the round's action key; and
`transcriptHash` is the last action's struct hash. The page then reads what the
actions play: each text is the canonical `pick row <r> tile <o>`, `cash out`, or
`cancel` (a text outside that grammar leaves the check "not checked", never a
mismatch), the path is the node ids survived and then the node picked, each pick
is a node of the game's terms reachable from the one before with a tile below
its options, the verify API's replay plays the same steps, and the closing rules
the document states hold over the losing options the page recomputed (no action
follows a losing pick, a last pick, or a cash-out, and a cancel is the only
action of its round). Up to 1000 actions are authenticated and 100 rows are
listed. When the body carries the engine's signed close statement, the page
recovers its signature to the pinned runtime signer, finds its last action equal
to the last signed action (32 zero bytes with none), and compares its payout and
time-limit flag with what it recomputed; its result hash and its expiry are
shown, not compared. When these match, the page says the round's key signed the
actions, never that the player did, that the engine's close statement names the
last of them so no later action was dropped (without a close statement, that it
did not check that the list is complete), and that it did not check any other
closing rule. A round whose signed actions are not checked (no signed action, a
text outside the grammar, more than 1000 actions, no replay in the answer) is
"not recomputable", never "matches"; a mismatch of any item makes the round a
mismatch.

**A "matches" says what it did not authenticate.** A config round that matches
has its path, picks, or cancel from the signed actions (check 10 matched), so it
reads the plain "matches". A canceled book round has no signed action, so its
"matches" is headed "This round matches its evidence, but its cancellation is
not authenticated". The payout of a Coin Flip round is computed from the bet the
backend signed in `newRound`, and the bet the verify API reports must equal it
(amount and currency), or check 7 fails.

Text the verify API supplies (a notice, a signed action's text, a mode, a
check's detail) is shown with control and bidirectional characters written as
`[U+XXXX]`.

## What it recomputes

For every round it can read, a book round aside (below), the page runs these
checks on what the round carries (a round that has not ended, or that was voided
or refused, lacks some evidence, and the page then shows those checks as not
checked):

- **Round id.** The round's `bytes32` id is the one you asked for.
- **Entropy target.** The round was bound, before the block existed, to block N
  of the entropy chain the signed creation authorization names.
- **The backend's signature.** The round's creation was signed by the configured
  signer under the configured registry domain, over the same secret commitment
  the round reveals. The page's configuration may also list earlier pairs of
  registry domain and signer, for rounds closed before a change of either; such
  a round must match one pair exactly, and the check says it is an earlier one
  and names it. Nothing in the verification service's answer can add a pair.
- **Ready evidence.** The ready hash binds the round to its seed commitment.
- **Block N.** The page does not read the chain. It shows block N's number and
  the block value stored with the round, says it did not check that value
  against the chain, and links the block in a public explorer (Solana only). A
  round with no stored value has this check and check 7 not checked.

And, for a round of any shape, under kernelVersion 1:

- **Commitment and reveal.** `roundSecretHash` is the SHA-256 of the revealed
  round secret's 32 bytes, and `seedHash` is the SHA-256 of the revealed seed's
  32 bytes.
- **Seed and losing options.** The seed is the SHA-256 of block N's 32-byte hash
  followed by the round secret's 32 bytes, and it must equal the revealed seed.
  Each step the round played has its losing options drawn from the seed with
  Keccak-256 (StepsDerive), over the number of options and losers of the game's
  terms for that step; they must equal the ones the verification service's
  replay of the round lists. A step's node and which option was taken are the
  signed actions' own when check 10 reads them (a Coin Flip's pick too), and the
  replay's otherwise. A `canceled` round's seed and losing options are
  recomputed and shown; a `canceled` round that carries neither reveal shows
  these two checks as "not checked".

And, for a round of one step with two options only:

- **Outcome and payout.** The player's pick against the losing option must give
  the round's status (`won` or `lost`). For `won` and `lost`, the payout follows
  from that outcome: 0 for a loss, and for a win the payout the kernel gives
  from the game's terms (its house edge and multiplier cap) and the bet,
  computed in whole base units; it must equal the round's payout. The bet is the
  one the backend signed in the round's creation (its amount and currency): the
  bet the verification service reports must equal it, or the check fails and no
  payout is derived from the reported bet.

And, for a round of more steps, over its signed path:

- **Status and payout.** How the signed actions end the round gives its status
  and payout, from the game's terms (house edge and multiplier cap) and the bet
  the backend signed, in whole base units: a losing pick is `lost` and pays 0; a
  cash-out after at least one survived pick, or a surviving pick of a last node,
  is `won` and pays the kernel's schedule payout after the survived nodes; a
  time limit after a surviving pick of another node pays that payout, `won` at
  or above the bet and `lost` below it; a cancel is `canceled`. They must equal
  the round's status and payout, and the bet the verification service reports
  must equal the signed one. The payout is the game's full payout, never the
  credit.

A round whose actions end it in another way (a cash-out with no survived pick, a
time limit beside a closing action, a list that stops at a surviving pick with
no time limit), a book round aside, is reported as not recomputable once it has
ended and no check failed: "This round's payout and status were not recomputed".
The page shows the checks above, says its payout and its won, lost, or
cashed-out status are not recomputed (check 7 says why), and shows the result
and the payout labelled as the verification service's.

A book round, whose outcome is a row drawn from a mode's table, has the same
numbering with different checks. The page compares the round id with the one you
asked for, recomputes the round secret's commitment, takes block N's stored
value (check 6, not checked against the chain), and recomputes the seed (the
SHA-256 of block N's hash followed by the round secret). A round that has not
ended, or that was voided or refused, lacks some evidence, and the page then
shows those checks as not checked, as it does for a `canceled` round that
carries neither reveal. The entropy target, the backend's signature, and the
ready evidence do not apply: such a round has no signed creation authorization
and no ready evidence, and the page says so.

**The draw** (check 8, book rounds only) does not apply to a `canceled` round,
which drew no row. When the verify API's answer lists the mode's table (every
row, in table order; the row's position is its index), the page recomputes the
table's commitment (the Merkle root, the entry count, and the total weight) from
the rows, and redraws the row from the revealed seed over the rows' weights,
with the kernel's weighted draw; it compares the redrawn row and its multiplier
with the drawn row, and the commitment with the answer's. A difference is a
mismatch, and so is a table that cannot have been committed as listed (for
example a multiplier that is not a whole number of hundredths of the bet). A
table of more than 250,000 rows comes with its commitments only, and the check
is then not checked. When the answer carries both the verify API's recorded and
redrawn rows, the page also compares those with each other, never as a result of
its own: a disagreement is a mismatch. The page also recomputes the payout, the
floor of the bet over the mode's cost (a whole number of base bets) times the
redrawn row's multiplier over 1000, and compares it and the won or lost label
(won when the multiplier is above 0, even if the payout rounds to 0; lost only
at 0) with the answer's; a bet that is not a whole number of base bets is a
mismatch. The payout is the game's full payout, not the credit, and the
verification service knows nothing of a free-bet grant. A `won` or `lost` book
round whose checks all match reads "This round matches its evidence"; without
the table it reads "This round's payout and result were not recomputed", and its
result and payout are shown as the verify API reports them.

**The wallet link** (check 9) appears for a round whose player linked a browser
wallet to the session: the wallet signed a statement that the session's key acts
for it, with a notice the wallet showed. The page checks that the notice's text
hashes to the hash the wallet signed, that the signature recovers to the wallet
and is in its canonical form, that the key it names is the round's action key,
and that its expiry is after the time the engine accepted it. It then looks the
notice up, by its hash, in this page's own copy of the published notices,
retired ones included: a notice it holds must have the same id and text, and a
notice newer than this page's copy is shown as not checked, never as a mismatch.
The check does not wait for the round's end, and it shows the wallet, the notice
as text, its status in the list, and the times as dates in your browser's
locale. A book round never has one. The page accepts exactly the fields and
check names the vendored verify API document defines: an answer with any other
field, at any level, is one it cannot read.

SHA-256 comes from the browser's Web Crypto, and Keccak-256 from
`@intraverse/se-client-signing`. Every derivation is keyed on the round's kernel
version: a round of a version this page does not implement is reported as not
recomputable, and nothing is derived for it. The derivations replay the kernel's
public vectors.

## The verifier status page

At `/verify/status` the page shows a report by SuperEngine. SuperEngine runs a
process that keeps recomputing settled rounds from their public data, and this
is that process's own report: the browser recomputes nothing on this page, and
the page says so. To check a round without trusting the report, open the round's
page. The status page reads `GET /verify/v1/status` about every 30 seconds while
it is visible. It never shows the round page's green "matches" look: a reported
result is not a result of your browser.

- A count of zero is shown as a clean result only while the process reports
  `ok`, at least one round was checked, and its last full check ended no more
  than 48 hours ago by your clock. The zero is the process's own count of open
  mismatches, and its report does not say how a mismatch is closed. The page
  shows when that check ended next to the result, and the counts of rounds
  checked and not checked below it. While its first full check runs, when it is
  behind, or when some rounds cannot be checked, the page says the result is not
  complete.
- "Report made" is when the process made the report. The page shows it and does
  not judge its age. The delays the engine declared in writing records are
  listed too, and change no result.
- What the process covers is shown as its own sentence, labeled as its own
  words. The page does not know which kinds of round the process covers, so a
  result says nothing about a kind that sentence leaves out. The longest wait
  for a check is shown in every state, and the page judges nothing by it.
- A mismatch says that a round's public evidence does not recompute, not why.
  Each listed round links to its own page, which recomputes it in the browser,
  only when its id is a round id in its canonical form, lowercase and exactly as
  given; any other id, an uppercase or padded one included, is plain text. The
  round's page runs its own checks, so it can come to another result than the
  report: the process may check something that page does not, or the report may
  be out of date.
- An error, no answer, or an answer the page cannot read is "Status
  unavailable", never a number, and the last answer is taken down.

## What it shows without checking

The page labels as not checked the binding of the payout terms (the signed
`payoutTermsHash` is not tied to the terms the payout is computed from), a
payout on a round that did not end `won` or `lost`, the round's player key
(`newRound.actionKey`, which the page has no player key to compare with), a
wallet link's acceptance time (the engine's statement) and session (the page has
no session to compare it with), and, when the evidence carries them, the
record's transaction, a ZK proof's status, and links from the evidence, which
are shown as text. The vendored verify API document has no field for the proofs
or such links today: its check for the proofs is "not available yet".

The page holds no key, no token, and no session, and it never loads the code
that holds the player's key.

## More

- [The verify page](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/verify-page.md)
  in the kit specification

Contributing: see
[CONTRIBUTING.md](https://github.com/IntraverseGame/se-client-kit/blob/main/CONTRIBUTING.md).
