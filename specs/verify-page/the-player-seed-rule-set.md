# The player-seed rule set (V-36 to V-41)

Part of the [Verify page spec](../verify-page.md), section
[Contract](../verify-page.md#contract).

This page handles two **rule sets**
([RFC-009](../../rfcs/active/RFC-009-one-player-seeded-start-in-the-kit.md),
[ADR-015](../../decisions/ADR-015-the-player-seeded-start-in-the-kit.md)):
`block`, whose checks 1 to 11 are for old rounds only, and `player-seed`, the
rules of every round the engine starts under the player's seed. A round never
changes rule set. The new rule set has no block read: nothing in this file reads
a chain except the contract record: V-39's one call, and at most two more for a
batched record ([V-47](./the-batched-record.md)).

The page's three sources: the verify API's data for the round (untrusted), the
page's own configuration (V-3), and the **player's evidence**, carried in the
link (V-36).

- **V-36. The link's evidence** (the Wrapper's side is W-98). The verify link
  may carry the round's evidence in its **URL fragment**. The page, at load:
  1. reads the fragment with a new `PageLocation.hash()` and **bounds its size**
     (at most 16 KiB of fragment) **before any decoding**;
  2. decodes it: the fragment is `se.evidence.v1.` followed by the base64url (no
     padding) of an ASCII JSON text (non-ASCII characters as `\u` escapes), and
     validates it **field by field** against a closed list: `roundId`, `fresh`,
     `typed` (at most 64 UTF-8 bytes; empty when nothing was typed), and the
     optional `commitment`, `start`, `receipt`, and `secret` (`s`, present only
     once the engine has revealed it; it is public by then, and the fragment is
     not storage). The parts must name one round, and a `start` must match
     `fresh` and `typed`. An unknown or missing field, a wrong length or type, a
     missing or wrong prefix, or a round id other than the page's refuses the
     evidence as a whole. Reading never throws: the result is `none` (no
     fragment), `unreadable`, or `evidence`, and on `unreadable` the page runs
     as if the link had none and says the evidence was unreadable. The **domain
     and the signer are never taken from the evidence**: they are pinned from
     the page's configuration (V-3, V-3b), whatever the commitment in the link
     says;
  3. **removes the fragment from the address bar** (`history.replaceState`) once
     it has read it, so the link in the address bar no longer holds it and no
     later script or extension reads it from there.

  The fragment **can hold a seed the player typed**. It is the player's own
  data, and the page never sends it: a browser never puts a fragment in a
  request, the page makes no request that carries any part of it, and it writes
  it to no storage (`tools/shared-origin.ts` keeps forbidding storage on this
  page). It holds no session token, action key, or launch code. The encoding is
  defined once, in `signing` (`evidence-fragment.ts`), which the Wrapper's shell
  (that builds the link) and this page both import, so the two cannot drift. A
  link with no fragment is valid: the round is then checked on the engine's data
  alone (V-37, check 19).

- **V-37. The rule set.** A table beside `kernels.ts` maps each rule set to its
  checks: `block` to checks 1 to 11 (V-12, V-19, V-22, V-23, V-24, unchanged,
  including the block read), and `player-seed` to the checks below. The rule set
  comes from **both** sources: the evidence's commitment (a commitment means
  `player-seed`) and the verify data's `startRule`. **If they differ the round
  fails** (V-7), and the page names the disagreement; it never prefers the
  engine's. With no evidence the rule set is `startRule`'s alone. A `startRule`
  the page does not know is shown as not recomputable (V-8), as an unknown
  kernel version is (V-12a). The kernel version still keys the derivations
  (V-12a); a new round-seed tag is a new rule set, not a new kernel version. Old
  rounds are checked from the block value stored with them (V-12, check 6).

- **V-38. The checks of a `player-seed` round.** Each is a named row in the
  result, in this order, with the page's own computation and no input taken from
  the engine's conclusions. Checks 1 to 4 (the body's own consistency, the round
  id, the kernel version, the registry pair of V-3 and V-3b), 7 to 10 apply as
  before where the body carries what they read.

  | Check | Row           | What the page checks                                                                                                                                                                                                                                                                                                          |
  | ----- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | 12    | Commitment    | the commitment's signature is the pinned engine signer's under the registry domain the commitment names (V-3's `registryDomain` or `drawRegistryDomain`, or an `earlierPins` pair, V-3b); its fields are consistent with the body (round, stake, currency, game, version, terms hash, the player's key)                       |
  | 13    | Start         | the signed start is signed by the key the commitment names and names that commitment's digest                                                                                                                                                                                                                                 |
  | 14    | Seed parts    | the hash of the revealed seed parts (`fresh` and the typed text, mixed as the backend's published formula says) equals the seed hash the commitment carries                                                                                                                                                                   |
  | 15    | Receipt       | the receipt's signature is the engine's, it names this start, and its result and `receivedAt` are shown; a late refusal is judged against the commitment's start deadline                                                                                                                                                     |
  | 16    | Secret        | `H(s)` equals the commitment's, and differs from the seed hash                                                                                                                                                                                                                                                                |
  | 17    | Result        | the round seed is recomputed from the round id, `s`, and the player's seed, and the result from it: the whole board for a config game (the kernel's derivation, V-12a), the outcome and payout for a book game (V-19)                                                                                                         |
  | 18    | Refused round | for a refused or cancelled book round, what the round would have paid, computed from `s` (V-6a's wording), so that a refusal by outcome can be seen                                                                                                                                                                           |
  | 19    | Evidence      | every field the player's evidence and the engine's data both carry is equal, and the engine's data carries what the evidence implies; **any difference fails the round**. With no evidence the row says which of checks 12 to 18 could not be run from the player's side, by name, and the verdict is qualified (V-6a's form) |
  | 20    | Record        | V-39, or V-46 and V-47 for a batched record (a demo round: not checked, V-41)                                                                                                                                                                                                                                                 |

  **Sources.** The engine's verify data serves the commitment, the signed
  start(s) (which carry `fresh` and the typed text), the receipts, the revealed
  `s`, and the `openingRecord` (the fields the record hash is computed from). So
  checks 12 to 18 and 20 run on the engine's data alone, including the round
  seed and the result (checks 17 and 18), computed from the engine's copy of the
  start. What the player's evidence adds is the comparison that the engine's
  start is the one the player made: the player's own copies of the seed parts,
  commitment, start, and receipt. Check 19 is that comparison, and check 14 on
  the player's own seed parts is part of it. Check 20 computes the record hash
  from the served `openingRecord` and checks it against the commitment's
  `recordHash` before comparing with the contract. **Without evidence** only the
  evidence-against-engine comparison is "not run from the player's side" (checks
  14 against the player's copy, and 19); the verdict is qualified and names
  them. **This closes V-24's open item**, that nothing bound a book round's key:
  the commitment names it (check 13), and V-24's check 11 now applies to every
  game under this rule set, as checks 12 to 15.

- **V-39. The contract record** (check 20). The page reads the round from the
  contract the commitment's domain names (its chain id and registry address) by
  **one `eth_call`** to the public endpoint V-40 configures, and compares the
  record's hash with the one it computes from the evidence and the engine's
  served record fields. The encoding of the call and the decoding of the answer
  are hand-written against recorded fixtures; no library is added, so the origin
  that renders a player's evidence gains no dependency, and there is no second
  endpoint for a quorum (the record is the engine's public copy, so a differing
  answer is a failure the player can re-check later, not a trust anchor). The
  outcomes:

  | Situation                                                                                               | Row says                                              | Verdict                  |
  | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- | ------------------------ |
  | the record matches                                                                                      | "the record matches"                                  | passes                   |
  | no record yet, and the round is inside the **25 hours** the engine's record signatures live             | "record not written yet"                              | not a failure            |
  | no record, after the 25 hours                                                                           | "no record reached the chain"                         | fails                    |
  | no record of a config round voided or refused with no accepted start, at any time                       | the engine says that nothing was recorded             | not a failure            |
  | no endpoint is configured, the endpoint's chain id is not the domain's, or the endpoint does not answer | "record not checked"                                  | not a failure, qualified |
  | a record that differs                                                                                   | the differing field and both values                   | fails                    |
  | a commitment served without its opening record, or with one that is not well formed                     | that the opening record is missing                    | fails                    |
  | a book round the body calls canceled: only a player cancels a round, and a book round has no cancel     | the round's status                                    | fails                    |
  | a `Canceled` record of a round the body does not call canceled, voided, or refused                      | the record's status and the engine's                  | fails                    |
  | a `Closed` record of a round the body calls canceled, unless it expired before its first move           | the record's status and the engine's                  | fails                    |
  | a `Closed` record of a won or lost round whose body does not hold what the closing hash is made from    | the record's hash, and that the body lacks its values | fails                    |
  | any other record whose hash the page cannot build                                                       | "record not checked"                                  | not a failure, qualified |

  The engine makes a commitment and its opening record together, so no honest
  round has one without the other. The page fails such a body before it asks the
  chain. A round with no commitment, which was refused before it, is "record not
  checked".

  The engine signs a config round's records only after it accepts the start, so
  a round that never started has none. A config round that expired before its
  first move is served as `canceled` with the close reason `expired`, no action,
  and no payout, and its record is `Closed`: its close must have the expired
  flag, no last action, and the bet as its payout.

  The status is compared before the hash, for config and book rounds alike.
  `settledOffChain` excuses no status: it is one unsigned flag. A voided or
  unfinished round on a `Closed` record is not a failure: a player can close a
  round without the engine.

  The 25 hours run from the receipt's `receivedAt` (the commitment's start
  deadline when there is no receipt). The page never retries the call in a loop;
  one read per visit, with V-3's timeout. The answer is untrusted like any other
  read: only an exact match passes.

  A round the registry does not hold, and whose served `records.form` is
  `batched`, is checked against the root its record is in:
  [V-46 to V-48](./the-batched-record.md).

- **V-40. Configuration for the record read.** The environment configuration
  document of the verify site gains an optional field naming the record endpoint
  and its chain id (provisionally **`recordEndpoint`**, `{ url, chainId }`; the
  name is). The URL is `https:` (`http:` on a loopback host in a `local`
  document only, V-3c) with no credentials and no query; `chainId` is an integer
  from 1 to 2^53 - 1. A malformed value refuses the document
  (`invalid-record-endpoint`, at the field). It is optional so a document
  written before it stays valid; without it check 20 says "record not checked".
  Its origin is the one chain connection the page makes, and the field is **not
  in the Wrapper's document**. Its origin is added to the verifier's
  `connect-src` from the configuration, never hard-coded, by the Pages headers
  step (three copies, kept in step,
  [the Pages sites' configuration](../client-kit.md#the-pages-sites-configuration));
  the fields live in the verify page's and the Wrapper's validators, the Pages
  configuration tool's `CHAIN_PIN_FIELDS`, and the config parity test, all with
  closed field lists.

  The document may also carry **`recordRootRegistry`**, the non-zero address of
  the `RecordRootRegistry` contract on the record endpoint's chain (V-47). A
  malformed value refuses the document (`invalid-record-root-registry`, at the
  field). It follows `recordEndpoint`'s rules: optional, the verifier's document
  only, and a chain pin. It adds no origin. Without it a batched record is
  "record not checked".

## A demo round

- **V-41. A demo round** (Fun Mode, ADR-076; the pin is ADR-021). The body's
  `demo` is `true` only for a demo round (absent otherwise: the backend never
  sends `false`). The page reads such a round under the demo rule set, which
  replaces the pins and nothing else:
  - the signer is the document's **`demoSigner`** (V-3d) and the registry
    domain, for a config and a draw round alike, is
    `{ chainId: 0x44454D4F, verifyingContract: demoSigner }`, the demo domain
    the backend signs under (the chain id is ASCII "DEMO", no network's; the
    verifying contract is the demo key's address, so the domain is derived and
    never configured);
  - `earlierPins` do not apply: a demo key is never rotated in;
  - a document with no `demoSigner` pins a signer nobody can sign as, so a round
    marked demo is refused at check 12 and never read under the real pins (the
    body's `demo` flag is not signed);
  - a round the engine does not say is demo is read under the registry pins
    only, so a commitment signed by the demo key fails check 12 on it.

  Check 20 is **not checked**, with the note "Demo round, not recorded on
  chain": a demo round is never written to a registry. It does not qualify the
  verdict (V-38's list of unrun checks leaves it out for a demo round). The
  summary carries a "Mode" row saying "Demo round (play money, not recorded on
  chain)".

## Tests

VT-23 (unit) holds each check of V-38 against the vendored vectors, positive and
negative, the rule-set table (V-37), V-39's outcomes over recorded fixtures, and
V-40's validation. VT-24 holds the fragment's rules (V-36): the bound, field by
field validation, fuzzing, the removal from the address bar, and that no request
carries the fragment. VT-25 is the browser run: the page with and without
evidence, with a missing record, and with a differing record. See the
[test plan](../verify-page.md#test-plan).
