# Verify page

A static page that takes a round id, reads the round's public evidence from the
verify API, and **recomputes** the round in the player's browser: it shows
whether the evidence is consistent and whether the outcome follows from it, and
it does not take the API's word for either. The kit builds it (decided by the
backend's TPO, 2026-10-18); the backend owns only the API it reads.

Status: **specified; partly built.** Built, in `apps/verify`
([What is built](#what-is-built)): the derivations of checks 5 and 7 under the
SuperEngine fairness kernel, kernelVersion 1, keyed on the kernel version, and
the raw `keccak256` they take from `signing`; the quorum read of check 6, for an
EVM and for a Solana entropy source (RFC-007 section 4, with its base58 decoder,
VT-13 and VT-14); checks 1 to 4; the rules on which reveals a round carries; the
configuration read (V-3); the page's states, their view, and its accessibility
(V-4 to V-14); the verify API read, built to the vendored verify API document
(`GET /verify/v1/rounds/{roundId}`) and confined to its own modules; the page's
HTML and module entry (`index.html`, `src/main.ts`, mounting at `#verify-root`),
and the build and release (V-15 to V-17); and the e2e fake of the verify API
with its browser rows VT-5 to VT-8
([The e2e fake](#the-e2e-fake-of-the-verify-api-built)). The verify API document
is vendored into `contracts` (`schemas/verify.v1.openapi.yaml`, with its
generated types); what it does not yet carry (the on-chain record and the
proofs) is still marked `TODO(verify API)`, deferred again to #155 until the
backend's on-chain anchoring lands (no date). The request is `play-client`'s
`getRoundVerification` (A-1). Its four design decisions were made by the human
on 2026-10-18, and five more on the kernel derivations on 2026-10-19
([Decisions](#decisions)). **Book rounds** (#156,
[Book rounds](#book-rounds-v-18-to-v-21), V-18 to V-21) are built: their seven
questions were decided by the human on 2026-10-29
([Decisions](#decisions-book-rounds-156)). The kernel's public vectors for the
weighted draw, the book draw and its payout, `roundSecretHash`, and Coin Flip's
payout are vendored (the contract's source): check 5 replays
`kernel/public/v1/round-secret-hash`, and check 7 recomputes a Coin Flip round's
payout, replaying `kernel/public/v1/coin-flip-payout` (OQ-B8 to OQ-B10, decided
by the human on 2026-10-29). A book round's payout and its won or lost label are
checked by check 8 from the page's own redraw (#291). The verify API document
carries the mode's table (`book.table`, its rows, for a table of at most 250,000
rows), and the kernel's `kernel/public/v1/book-table-commitment` set is
vendored: check 8 redraws the row from the seed over the rows and recomputes the
table's `merkleRoot`, `entryCount`, and `totalWeight` from them, replaying
`weighted-draw`, `book-draw`, and `book-table-commitment` (OQ-B8, OQ-B11). **The
key delegation** (slice S7 of #220,
[The key delegation](#the-key-delegation-v-22), V-22) is specified and built
with the wallet delegation: check 9 and its display
(`apps/verify/src/key-delegation-check.ts`, `delegation-view.ts`), and the
body's reading closed to the vendored document, which since that change accepts
exactly `RoundVerification.keyDelegation` and the check name `key_delegation`
(The evidence; `verify-readers.ts`' `shape` refuses a field no reader names, and
`CHECK_NAMES` is the document's list). **The signed actions** behind a played
path (#292, [The signed actions](#the-signed-actions-v-23), V-23, check 10) are
specified, with open questions; items 1 to 10 of check 10 are built (item 8 over
the closing rules the vendored verify API document states, item 10 over the
engine's signed close statement when the body carries one). **The steps payout**
(#290, [V-12](#what-the-page-recomputes-v-12-v-13) item 7) is built: check 7
recomputes a multi-step config round's status and payout over its signed path,
replaying `kernel/public/v1/steps-payout`, with six open questions, each with
the answer the build follows ([Decisions](#decisions-the-steps-payout-290)). **A
signed-start book round** (RFC-008, se-client-kit#320,
[V-24](#a-signed-start-book-round-v-24)) is built: checks 5 to 7 amended and a
new check 11, the signed start, replaying the vendored
`kernel/public/v1/book-seed` and `player-start/v1` vectors; its labels are
provisional, and the on-chain draw record stays pending.

## Purpose

- Let anyone, player or not, paste a round id and see the round recomputed: the
  minimum is "paste the round ID, see it recomputed".
- Give the Wrapper's verify link (W-39) a destination the kit controls, built
  and released with the same rules as the Wrapper (reviewed source, reproducible
  build, SRI, a strict policy).

## Coverage at launch (#249)

The page recomputes every check end to end for a round of one step with two
options, such as Coin Flip, and, since #290, for a config round of more steps
(Cash or Crash and similar) whose signed actions end it in a way the vendored
`kernel/public/v1/steps-payout` vectors and the verify API document cover. For
Cash or Crash it performs checks 1 to 4 and 6, check 5 (commitment and reveal),
and check 7: the seed, each played step's losing options (StepsDerive over the
game's terms and the signed path), and the round's status and payout, recomputed
from the terms, the signed path, the closing action, and the signed bet (a
losing pick is `lost` and pays 0, a cash-out or a surviving last pick is `won`
and pays the schedule's payout, and a time limit after a surviving pick pays the
schedule's payout, `won` at or above the bet and `lost` below it; V-12 item 7),
so such a round can read "matches" (V-6). Where the actions end the round in
another way (OQ-SP2 and OQ-SP3: a cash-out with no survived pick, a time limit
that contradicts the closing action, a list that stops at a surviving pick of a
round with no time limit), the status and the payout stay "not checked" and the
verdict is V-8's `payout-not-recomputed`. The played path is the round's signed
path (#292: check 10, V-23, authenticates the signed actions, in order, in their
chain from the recomputed `T_0`, and by the round's action key, derives the path
and the picks from them, and compares the verify API's replay with it, and
checks that no action follows a losing pick, a last pick, or a cash-out and that
a cancel is alone, and, when the body carries the engine's signed close
statement, that it names the last action, the payout, and the time-limit flag;
check 7 recomputes the losers over the signed path; the page says the list's
completeness only when that statement matched, and that any other closing rule
is not checked). For a book round it performs checks 1 and 5 to 7, checks 2 to 4
do not apply (it has no signed creation authorization and no ready evidence),
and check 8 (the draw) is recomputed when the body carries the mode's table: the
table's `merkleRoot`, `entryCount`, and `totalWeight` from its rows, and the
drawn row from the seed over their weights. A table of more than 250,000 rows
comes with its commitments only, and check 8 is then "not checked"; for a
canceled round it does not apply (no row was drawn). Check 8 also compares the
round's payout and its won or lost label with what the redrawn row's multiplier
gives (#291), so an ended `won` or `lost` book round can read "matches" when
every check ran and matched; without the table (check 8 "not checked") it stays
at V-8's book reason. Whether a performed check matches depends on the round's
evidence and outcome. Check 9 for a Coin Flip round is "not checked" when its
wallet notice is newer than the page's copy. Any public text, the app's README
included, states this coverage and never says every round is independently
verifiable; the README carries the table. Decided by the human: the public claim
is worded to this coverage, and the page is not extended first. The follow-up is
the closing rules of the signed actions that the verify API document does not
state (#292: item 8 of check 10 checks the part it states). Every payout the
page recomputes is the game's full payout, never the credit (the winnings only)
that a free-bet round shows in the Snapshot: the verify read knows nothing of a
free-bet grant (#291, #290), and the page says so.

**The headline says what is not authenticated** (V-6a, from the audit of
2026-11-30). A canceled book round has no signed action, so its V-6 reads
"matches" with a stated qualification: its cancellation is not authenticated. A
config round reaches V-6 only with check 10 matching.

## Scope

In scope, for the first release:

- the page at `<verifyBaseUrl>/rounds/{roundId}` and at `<verifyBaseUrl>/` (no
  round id);
- config rounds of the Coin Flip game (the only game of the first release), in
  the states below, and config rounds of any shape for checks 5 and 7's seed and
  losing options, with their status and payout recomputed over the signed path
  where the kernel's steps payout vectors and the verify API document cover how
  the round ended (#290);
- book rounds (`playback`, W-50): the checks the kit can recompute from the
  verify API's body, with the draw and the table's commitment recomputed from
  `book.table`, and the payout and the won or lost label compared with what the
  redrawn row gives ([Book rounds](#book-rounds-v-18-to-v-21), #156, #291);
- recomputation with the kit's own code (`signing`, the round id and its
  `bytes32` form, the pinned values of the environment configuration) and a
  quorum read of the entropy chain;
- its build, its place in the Wrapper's release artifact, and its tests.

Out of scope:

- the verify API itself and its response body (the backend's, by name: the
  verify API document);
- a book round's payout and won or lost label when the body carries no
  `book.table`: shown, never claimed as checked (V-19); the table's
  `merkleRoot`, `entryCount`, and `totalWeight` are recomputed by check 8 from
  `book.table` (V-19), and shown as the server reports them;
- the on-chain record (`proofs.record`) read against the registry, and ZK proof
  verification: shown when present, never claimed as checked (a later increment,
  like W-27's deferred evidence check);
- any key, token, or session: the page has none (see [Security](#security)).

## Boundary

- **The kit owns:** the page's source, its build and release, what it recomputes
  and how it shows the result, its tests, and the e2e fake of the verify API.
- **The backend owns:** `GET /verify/v1/rounds/{roundId}`, a public,
  unauthenticated read, and its response body (the verify API document). It
  serves no HTML.
- **The deployment owns:** the Wrapper's hosting origin, so the page's
  production URL; carrying out the edge rules of V-2, which are decided; and the
  RPC providers the configuration lists.
- **Consumes:** the verify API document (vendored into `contracts` with its
  generated types, as
  [the contracts package](./client-kit/the-contracts-package.md) describes); the
  Snapshot schema's `RoundId` and `RoundIdBytes32` definitions; the environment
  configuration document the Wrapper reads
  ([wrapper.md](./wrapper.md#configuration)).

## Contract

### Vocabulary

- **Round id:** the Snapshot's `roundId`, a UUIDv7 in canonical lowercase text
  (the Snapshot schema's `RoundId`).
- **Evidence:** the round's public fields the verify API returns: the document's
  `RoundVerification`, in the page's own names
  ([The evidence](#the-evidence-from-the-verify-api-document)). Where this spec
  names a field of the evidence (`newRound`, `randomnessProof`, `fairnessProof`,
  `config.steps`), it is the page's name for it, and that section maps it to the
  document's field.
- **Recomputed:** every check of
  [What the page recomputes](#what-the-page-recomputes) that applies to the
  round ran in the browser and passed.

### The URL and where the page is served (V-1, V-2)

- **V-1.** The page is a set of static files under the path `/verify/` of the
  origin that serves it. `verifyBaseUrl` (the environment configuration's field)
  is that origin plus `/verify`, with no trailing slash. In preview the page is
  served next to the built Wrapper, on the Wrapper's origin, and `verifyBaseUrl`
  is the Wrapper's origin plus `/verify` (decided by the backend's TPO,
  2026-10-18, and recorded in the backend's documentation, which names
  `verifyBaseUrl` as this configuration field). On staging the page lives on its
  own site, the verifier's Pages project (TPO, 2026-10-27;
  [client-kit.md](./client-kit.md#how-the-wrapper-reaches-the-superengine-origin)),
  not on the Wrapper's origin: `verifyBaseUrl` is the verifier site's origin
  plus `/verify`, and a round's page is
  `https://<verifier host>/verify/rounds/{roundId}`. That site serves the page
  for every path that is not a file, so this URL loads it; a path outside
  `/verify/` (such as `/rounds/{roundId}`) loads the page too, but it is not
  under `verifyBaseUrl`, so the page shows the empty form.
  <!-- TODO(hosting, #133): deferred to #133 (owner: the deployment). The production verifier site's origin, so production's `verifyBaseUrl`; a configuration value, never written in this repository. Reason: ADR-008 deploys staging only; production is to come. -->
  A round's page is `<verifyBaseUrl>/rounds/{roundId}`, the round id in the
  path, in its canonical form. The Wrapper's verify link builds exactly this URL
  (W-39).
- **V-2.** The page has one HTML file, `verify/index.html`, and its assets are
  referenced by absolute path under `/verify/` (the page's policy forbids
  `<base>`, and a relative path would resolve under `/verify/rounds/`). The host
  serves `verify/index.html` for every path under `/verify/rounds/`, so a
  round's URL needs a rewrite rule, not a file per round.
  - **The edge rules are decided** (the backend's TPO, 2026-10-18). On the
    Wrapper's origin, `/verify/v1/` stays the backend's: the edge routes it to
    the verify API. The edge rewrites `/verify/rounds/*` to
    `/verify/index.html`. The page's files use only other paths under `/verify/`
    and never `/verify/v1/`.
  - On staging's verifier site there is no rewrite rule: Pages serves the same
    page, copied to the site's root, for every path that is not a file
    (`/verify/rounds/*` included), with the page's headers, and the site's API
    proxy forwards `/verify/v1/` to the verify API
    ([client-kit.md](./client-kit.md#the-pages-api-proxy)).
  - The rewritten path is served with the same headers as the page (this spec's
    rule, V-16 and Security).
  - **The verify API is read from the page's own origin only** (D-10, decided by
    the TPO, 2026-10-27): it sends no CORS headers on any surface, so
    `verifyApiBaseUrl` is always the page's own origin plus `/verify/v1`, a read
    that needs no CORS. In preview the edge routes `/verify/v1/` on the
    backend's origin; on the Pages sites each site's API proxy forwards it
    ([client-kit.md](./client-kit.md#the-pages-api-proxy)). A cross-origin
    `verifyApiBaseUrl` is not supported: the configuration's validation refuses
    it (V-3a).
  <!-- TODO(hosting, #133): deferred to #133 (owner: the deployment). The same `/verify/v1/` route and `/verify/rounds/*` serving, with the page's headers, on production's sites. Reason: ADR-008 deploys staging only (done there by each site's proxy and Pages' fallback); production is to come. -->

### Configuration (V-3)

- **V-3.** The page reads the same environment configuration document as the
  Wrapper, from the same origin, and validates it with the same schema before it
  reads anything else (the one field apart is `earlierPins`, V-3b). The
  Wrapper's optional `autoplay` (RFC-005, W-61) is validated by the same rule,
  so the two judge a document alike (`invalid-autoplay`), and the page does not
  use it; so are the Wrapper's optional `signingPageOrigin` and
  `acceptPendingNotices` (the wallet delegation, W-62 to W-63; its codes
  `invalid-signing-page-origin`, `signing-page-same-site`,
  `overlapping-origins`, `invalid-accept-pending-notices`, and
  `pending-notices-in-production`, judged against the page's own origin as the
  Wrapper judges them against its own), which the page validates and does not
  use: the Wrapper's site serves the page with the Wrapper's document, which
  carries them. An invalid document shows the configuration-error state and the
  page makes no request. It uses `runtimeSigner`, `registryDomain`,
  `earlierPins`, and `entropyChainId` as the trust anchor (as W-26 does,
  `earlierPins` apart), and the optional `drawRegistryDomain` (W-75), validated
  by the Wrapper's rule (`invalid-domain` at `drawRegistryDomain`) and kept, as
  the anchor of a signed-start book round's check 11 (V-24); `rpcEndpoints`,
  `minRpcQuorum`, and `environment` for the chain read (V-12, check 6);
  `entropyChainKind` by the Wrapper's rule, its cross-check with each source's
  key and `entropyChainId` and the production cluster rule
  (`production-cluster`) included ([wrapper.md](./wrapper.md#configuration);
  ADR-013), keeping each source's kind and, for a `solana` source, its cluster's
  genesis hash, which the page pins in code as the shell does
  (`apps/verify/src/solana-clusters.ts`; check 6 reads a `solana` source with
  them, below); and the verify API's base from a field of its own,
  **`verifyApiBaseUrl`** (D-4): an absolute URL under `playApiBaseUrl`'s rule
  (`https:`, or `http:` on a loopback host in a `local` document only, no
  credentials, query, or fragment) whose path ends with `/verify/v1`, with no
  trailing slash. The page will read `<verifyApiBaseUrl>/rounds/{roundId}`. The
  field is required (D-4), never derived or defaulted, and its origin is the
  page's own (V-3a). The field is part of the one configuration schema: the
  Wrapper's validator accepts it and does not use it
  ([wrapper.md](./wrapper.md#configuration)), and refuses a document without it
  (`invalid-verify-api-base`). Before this change the Wrapper refused it as an
  unknown field, so **the Wrapper's acceptance of the field ships before, or in
  the same release as, any configuration document that carries it**; and, the
  field being required, the configuration document of every environment is
  updated in that same release, since the Wrapper that accepts the field refuses
  a document without it.
  - **Amended 2026-12-08
    ([RFC-009](../rfcs/active/RFC-009-one-player-seeded-start-in-the-kit.md),
    [ADR-015](../decisions/ADR-015-the-player-seeded-start-in-the-kit.md)).**
    For a `player-seed` round the page reads no entropy chain: the commitment is
    checked under `registryDomain` or `drawRegistryDomain` (or an earlier pair,
    V-3b), and the one chain read is the contract record's, through a new
    optional field, the record endpoint and its chain id
    ([V-40](./verify-page/the-player-seed-rule-set.md)). `rpcEndpoints`,
    `entropyChainKind`, `entropyChainId`, `minRpcQuorum`, and `tipLagMargin`
    serve `block` rounds' check 6 only, and are removed in the step that deletes
    the kit's chain reads.
- **V-3a. The verify API base is on the page's own origin.** The verify API
  sends no CORS headers, so a same-origin read is the only one (V-2, D-10). Both
  validators refuse a document whose `verifyApiBaseUrl` has an origin (scheme,
  host, and port) other than the origin of the page that reads it: the verify
  page's validator compares it with the page's `location.origin`, and the
  Wrapper's with its own (the SE origin), each given to the validator by its
  caller, never read inside it. The refusal is the field's own,
  `invalid-verify-api-base` at `verifyApiBaseUrl`, naming the field and never
  the value. Every configuration document sets the field to the page's own
  origin plus `/verify/v1` (staging's are written so by the Pages deploy, from
  each site's own origin). The verify page's header policy
  (`verifyContentSecurityPolicyFor`) is built from a validated document only, so
  the origin it names for the verify API is always the page's own.
- **V-3b. Earlier pairs of the registry domain and the signer (the backend's
  decision, 2026-11-03).** A change of `registryDomain` or `runtimeSigner` must
  not make the rounds closed before it unverifiable, so the verifier site's
  document may carry **`earlierPins`**: a list of
  `{ registryDomain: { chainId, verifyingContract }, runtimeSigner }`, with no
  end time. A document without the field means an empty list, and the page boots
  as before.
  - Each entry holds exactly those fields, each under the rule of the current
    `registryDomain` and `runtimeSigner`, and may also hold a
    `drawRegistryDomain` (exactly `{ chainId, verifyingContract }`, under the
    current `drawRegistryDomain`'s rule; W-75, decided 2026-12-02). An entry
    that is the current pair, or that repeats another entry (addresses compared
    without case), is refused; the draw domain is part of the pair, so an entry
    is the current pair only when its draw domain is the current one too, or
    both have none. The page's issue is `invalid-earlier-pins`, at `earlierPins`
    for a value that is not a list and at `earlierPins.<index>` for an entry,
    naming the index and never a value.
  - The pins stay the trust anchor. An earlier pair comes only from this
    document, never from the round's answer, whose domain and signer only select
    among the pairs the document holds (V-12, check 3).
  - Only the verifier's document carries the field, and only the page reads it.
    It is the one exception to the one schema: the Wrapper's validator refuses
    it as any field outside its schema, `unknown-field`
    ([wrapper.md](./wrapper.md#configuration)), and the Wrapper binds and checks
    a round only under the current pair (W-26). The Pages sites' configuration
    tool writes it to the verifier's document only
    ([client-kit.md](./client-kit.md#the-pages-sites-configuration)). A verify
    page opened on the Wrapper's own site reads the Wrapper's document, so it
    fails check 3 for a round the verifier's site accepts under an earlier pair;
    the Wrapper's verify link opens the verifier's site.
  - A leaked or revoked key's pair is simply not listed. A listed pair stays
    accepted until it is removed, so one whose key later leaks is removed. The
    page has no special handling for it, and the rounds it signed fail check 3
    on purpose.
  - The list covers check 3 only. A change of an entropy chain still fails the
    earlier rounds' checks 2 and 6, which read the pinned chain.
- **V-3c. Loopback `http:` in `local` only, and two rules the page adds.**
  Loopback `http:` is read in a `local` document only, for every URL field (the
  RPC endpoints, `playApiBaseUrl`, `verifyBaseUrl`, `verifyApiBaseUrl`, and the
  origins), as the Wrapper's and the shell's readers do (`preview` and
  `production` accept `https:` only). The page's readers add two rules. A URL
  whose text holds a `?` or `#`, even a lone trailing one, is refused, since the
  parser's serialization keeps it. And `shared-provider` also covers two
  endpoints of one source with the same origin (scheme, host, and port),
  whatever their names and paths, besides the same name or the same URL
  (compared without case), so a provider cannot be counted twice by a second
  path or key on its host. The Wrapper's validator keeps its own rule for the
  names and URLs.

### The page's states (V-4 to V-11)

The page is in exactly one of these states. Each has a heading, a text that says
what happened, and, where the player can act, one control.

- **V-4. No round id.** At `<verifyBaseUrl>/` (or a `/rounds/` path with no id)
  the page shows a form with one labeled text field and a submit control. The
  input is trimmed of surrounding white space and its hexadecimal letters are
  lower-cased (UUID text is case-insensitive); the result MUST match the
  Snapshot schema's `RoundId` pattern, read from the vendored schema in
  `contracts`, not retyped. A value that does not match keeps the form, with an
  error text tied to the field ("this is not a round id") and no request. A
  value that matches navigates to `<verifyBaseUrl>/rounds/{roundId}`. A
  `/rounds/` path whose id does not match shows the form with the same error and
  the path's text in the field, and makes no request.
- **V-5. Loading.** While the API read or the chain read (V-12, check 6) is in
  flight, the page shows the round id and "checking this round", announced
  politely. A request times out after 15 s (as W-43's SHOULD). A read that a
  newer one replaces (a new submit, a retry, back or forward to another round or
  to the form) is aborted, not just ignored: its API request and, once the round
  is found, its chain requests (V-12, check 6) end, and nothing of it is shown,
  not even an error. An abort is never V-10 or V-11, never a failed or
  unverified check, and never an endpoint that disagreed or did not answer; a
  chain request that times out is still "no answer" (D-1).
- **V-6. Recomputed and matches.** Every applicable check passed. The page shows
  the round id, its shape ("one step, two options"; the page names no game), the
  result (`won` or `lost`, or `canceled` with its reason), and the payout as the
  evidence's `formatted` string (for `won` and `lost`, the payout check 7
  recomputed, OQ-B9 and #290, or, for a book round, the payout check 8
  recomputed, OQ-B12, labelled as the game's full payout, never the credit; a
  payout on any other round is labeled "not checked"), then the list of checks,
  each with what was compared and "matches". It says plainly what was **not**
  checked (V-13). Only a round of one step with two options, a config round of
  more steps whose status and payout check 7 recomputed (V-12 item 7, #290), or
  a book round whose checks all ran and matched (V-20), can reach it, and a
  `won` or `lost` config round only with checks 5 and 7 run: a round whose end
  check 7 did not recompute ends at V-8 (A-3). A config round's V-6 also needs
  check 10 to match (V-23: items 1 to 10; a book round has no check 10), and
  then says that the round's key signed the actions (the page never says the
  player did, and shows that statement only when check 10 matches), what it
  checked of the closing rules (item 8: no action after a losing pick, a last
  pick, or a cash-out, and a cancel alone), **either** that the engine's signed
  close statement names the last of the actions, so no later action was dropped
  (only when the body carries the close authorization and item 10 matched),
  **or** that the signed list's completeness was not checked (a round with no
  close authorization), and that no other closing rule was checked and, with the
  close authorization, that its result hash was not checked. A canceled book
  round has no check 10, so its V-6 is qualified (V-6a).
- **V-6a. A canceled book round's matches is qualified (the audit of
  2026-11-30).** A book round carries no signed action (V-18), so nothing
  authenticates its cancel. Its V-6 reads "This round matches its evidence, but
  its cancellation is not authenticated" and says that no cancel signed by the
  round's key was found, so the page does not establish that the player canceled
  it (`unsigned: "cancel"`). The qualification is the headline's own words,
  never only a note below the checks, and the checks and the summary are shown
  as for V-6. A config round has none: it reaches V-6 only with check 10
  matching, which authenticates its path, picks, or cancel (V-23), and its
  headline is V-6's plain "This round matches its evidence". A failed check is
  V-7 before any of this, and V-8's reasons stay as they are.
- **V-7. Mismatch.** At least one check failed. The page says "this round does
  not match its evidence", names every failed check with the two values it
  compared, and shows no result as established. A mismatch is a result, not an
  error: the API answered and the page could read the answer. When the only
  failure is the chain read (check 6: too few endpoints answered, or they
  disagree), the page says instead "this round could not be verified against the
  chain", names that check, and offers to check again; it still shows no result
  as established.
- **V-8. Not recomputable.** The API returned the round, but the page cannot
  recompute it, for one of six reasons (the fourth is `actions-not-checked`):
  - the round has not ended (`won`, `lost`, and `canceled` are the ended
    statuses): the page shows what it could check, says the rest waits for the
    round's end, and offers to check again;
  - the round's kernel version is one this page does not know (V-12a): the page
    says it cannot recompute rounds of that kernel version, names it, runs no
    derivation, and offers no retry;
  - the round was voided or refused (A-5): the page says so, and offers no retry
    (below);
  - the round is a config round that has ended, of a known kernel version, whose
    check 10 is "not checked" (a round with no signed action, an ended body with
    no `recomputed`, an action outside the grammar, more than 1000 actions,
    V-23): the page shows the checks it ran, says the signed actions were not
    checked and why, and offers no retry unless the chain read is the cause. The
    reason is `actions-not-checked`. **Precedence:** a failed check (V-7), then
    voided, refused, unknown kernel, not ended, then `actions-not-checked`, then
    `payout-not-recomputed`, so a round of more than one step whose check 10 is
    "not checked" is `actions-not-checked`: the path is what its payout and
    status would be computed over, so the unchecked path is the earlier
    unchecked statement; a failed check still makes the verdict V-7;
  - the round is a config round that has ended, of a known kernel version, whose
    check 10 matched, and either a `won` or `lost` one whose check 5 or 7 is
    "not checked" (a played path too long to derive, V-12 item 7) or one whose
    end check 7 did not recompute (V-12 item 7, #290: the signed actions end it
    in a way the vendored steps payout vectors and the verify API document do
    not cover, OQ-SP2 and OQ-SP3): the page has recomputed checks 1 to 4 and 6,
    check 5, and check 7's seed and each played step's losing options (and 9 for
    a round with a key delegation, V-22), but not its payout or its won, lost,
    or cashed-out status. Its heading says "This round's payout and status were
    not recomputed"; its text says so, that check 7 says why, that the steps and
    options played are the round's signed path, checked by check 10 (V-23), and
    that the signed list's completeness (unless the close authorization named
    its last action, in which case it says that no later action was dropped) and
    any other closing rule were not checked; the result and the payout are shown
    labelled as the verify API's, never as established; and it offers no retry.
    The reason is `payout-not-recomputed`. A round that has not ended, or of an
    unknown kernel version, is that reason first (not ended, unknown kernel),
    and a failed check still makes the verdict V-7;
  - the round is a `won` or `lost` book round that has ended (V-20) with check 8
    "not checked" (a canceled book round has no check 8 and reaches V-6, V-6a),
    that is, a body without the table (a kernel version the page does not
    implement is the unknown-kernel reason first): the page shows the checks it
    ran, the result and the payout as the verify API reports them, says the
    payout and the won or lost result are not checked (nor the draw and the
    multiplier), and offers no retry. A book round never reaches this state with
    a failed check (that is V-7). The reason is `book-payout`.

  A **voided** round (`idle` with a `voidReason`) and a **refused** round
  (`idle` with a `rejectCode`, refused before any money moved) will never be
  played, so they are not "not ended": the page's heading says "This round was
  voided" or "This round was refused", the text says it will not change and
  there is nothing to wait for, there is no "check again", and it shows the
  checks that could be made. It shows only that wording: the `voidReason` and
  the `rejectCode` are the backend's codes and are not shown. A failed check
  still makes the verdict V-7, before this.

- **V-9. Not found.** The API answered that it has no such round: `404`, with an
  `application/problem+json` body whose `code` is `NOT_FOUND`. The page says so,
  shows the id it looked for, and offers the form. It branches on the status,
  not on the body.
- **V-10. API error.** The API answered with an error (any other 4xx or 5xx), or
  with a body that does not validate against the verify API document's schema,
  as the page validates it (The evidence). The page says the verification
  service could not answer, offers to try again, and claims nothing about the
  round. A body that fails validation is never partly used. The document's
  errors are `400` (`INVALID_ARGUMENT`: the round id is not a UUIDv7 in
  lowercase, which the page's own check (V-4) keeps from being sent), `429`
  (`RATE_LIMITED`, with `Retry-After`), `500` (`INTERNAL`), and `503`
  (`UNAVAILABLE`), each an `application/problem+json` body with a `code` and a
  `retryable` hint; the page treats every one of them alike and does not read
  the body, so a `code` added later changes nothing.
- **V-11. API unreachable.** No answer: offline, DNS, TLS, timeout, reset, or a
  request the policy blocked. The page says it could not reach the service, says
  so distinctly when the browser reports being offline, and offers to try again.

A configuration error (V-3) is its own state, like the Wrapper's. When the
document could not be fetched (a network failure or a timeout) or could not be
read (a non-success status, or a body that is not JSON), the state offers "try
again", which reads the configuration again and then shows what the address asks
for; when the document was read and is invalid, it offers no control (the same
document would fail again). A failure of the checks themselves (an exception in
the page's own code) is shown as V-10, never left on V-5.

### What the page recomputes (V-12, V-13)

The page validates the evidence, then runs the checks below in the browser, and,
for a round that carries a wallet's key delegation, check 9
([The key delegation](#the-key-delegation-v-22), V-22), and check 10 for the
signed actions of a config round
([The signed actions](#the-signed-actions-v-23), V-23; item 8, the closing rules
the vendored document states). Checks 1 to 4 use the published `CreateRoundAuth`
definitions and `signing`; checks 5 and 7 use **the SuperEngine fairness kernel,
kernelVersion 1**, part of the public fairness contract (decided by the
backend's TPO, 2026-10-18); the rules below are written in this spec's words,
and the kernel's vectors pin them (VT-2).

**The kernel's vectors.** The kernel's public vector bundle (synced from the
contract's source, and `book-table-commitment` later, at the commit
`contracts.lock.json` records; the first four sets are byte for byte as first
vendored) is vendored into `contracts`, on the test-only entry as
`kernelVectors.v1`, 203 vectors in nine sets. The verify API lists them, in this
order, as `kernel.vectorSets` (later sets are appended; the page does not read
the list):

- `kernel/public/v1/seed`:
  `Seed(blockValue, secret) = SHA-256(blockValue || secret)` and
  `SeedHash(seed) = SHA-256(seed)`, with the length errors of both inputs (check
  5's `seedHash` and check 7's seed);
- `kernel/public/v1/shuffle-draw`: ShuffleDraw on its own, each draw with the
  counter it was accepted at, and the input errors. Its description states the
  rule (below);
- `kernel/public/v1/steps-derive`: StepsDerive over ShuffleDraw, each step's
  losers with the draws behind them, and the input errors (check 7's outcome);
- `kernel/public/v1/derive`: the step losers along a path of a config model's
  nodes, each step depending only on the seed, its index, and its `(n, k)`. Coin
  Flip's `(2, 1)` at step 0 is covered by the chains of `n = 2, k = 1`;
- `kernel/public/v1/round-secret-hash` (9 vectors):
  `roundSecretHash(secret) = SHA-256(secret)` over the secret's 32 raw bytes,
  any other length refused as `secret-length` (check 5);
- `kernel/public/v1/coin-flip-payout` (7 vectors): Coin Flip's payout schedule
  from its terms (`houseEdgeWad`, `maxMultiplierMilli`) and a bet, with its
  input errors (check 7's payout, OQ-B9; every vector replayed);
- `kernel/public/v1/weighted-draw` (59 vectors): WeightedDraw, the draw over a
  book table's weights in table order, with its input errors;
- `kernel/public/v1/book-draw` (38 vectors; check 8's payout of a base bet is
  replayed from every vector that has one, and its payout errors too): a book
  round's Draw over a table of `(weight, multiplierMilli)` rows, then its payout
  `floor(bet × multiplierMilli / 1000)`, with the input errors of both;
- `kernel/public/v1/book-table-commitment` (9 vectors): the commitment to a book
  table's rows in row order (`id`, `weight`, and `payoutMultiplier` in
  hundredths of the base bet): each row's leaf, the Merkle root, `entryCount`,
  and `totalWeight`, and the refusal of a table of no rows (`table-empty`).

The page replays all three book sets: `weighted-draw` (every vector, the input
errors included), `book-draw` (every vector: `index`, `r`, `acceptedAtCtr`,
`multiplierMilli`, and, for the base bet, `payout`, and the draw's input errors;
the three vectors whose error is the payout's, `bet-out-of-range` and
`payout-too-large`, are replayed for their draw, which succeeds, and for the
payout's refusal, OQ-B12), and `book-table-commitment` (every vector,
`table-empty` included).

A book round's payout is recomputed by check 8 (OQ-B12); a Coin Flip round's
payout is recomputed by check 7 (OQ-B9).

- **V-12a. Kernel version.** The page keys its derivations (checks 5 and 7) on
  the round's kernel version, which the verify API's response carries as
  `kernel.version` (an integer from 1; `kernel` also names the kernel and lists
  its public vector sets, which the page does not use; the Snapshot has no such
  field). A round whose kernel version is not one the page implements is shown
  as not recomputable (V-8): the page never applies one kernel version's
  derivation to a round of another, and never guesses. Checks 1 to 4 and 6 do
  not depend on it.
  - **Amended 2026-12-08 (RFC-009, ADR-015).** The kernel version still keys the
    derivations. A new round-seed tag means a new **rule set** (`block` or
    `player-seed`), chosen by the evidence and `startRule`
    ([V-37](./verify-page/the-player-seed-rule-set.md)), never a new kernel
    version.

- **V-12. The checks, for a config round** (check 7's status and payout for a
  one-step, two-option round only, A-3).
  1. **Round id.** `newRound.roundId` is the round id's `bytes32` form (the 16
     UUIDv7 bytes, left-aligned and zero-padded: the Snapshot schema's
     `RoundIdBytes32`), and the id is the one the page asked for.
  2. **Entropy target.** `newRound.randomnessTarget` equals
     `keccak256(abi.encode(bytes32 source, uint256 entropyChainId, uint256 blockNumber))`
     from `randomnessProof.source` and `blockNumber`, with the `entropyChainId`
     the environment configuration pins for that source (`signing`'s
     `hashRandomnessTarget`; a source the configuration does not list fails).
     This binds the round to block N of the entropy chain before the block
     existed.
  3. **The backend's signature.** `created = keccak256(abi.encode(newRound))`
     (`signing`'s `hashNewRound`), the EIP-712 digest of
     `CreateRoundAuth(bytes32 created,uint40 prepareWindow,uint256 expiry)`
     under the **configured** `registryDomain`, a canonical signature that
     recovers to the configured `runtimeSigner` (`signing`'s
     `hashCreateRoundAuth` and `recoverAddress`), as W-26 checks 2 and 4. The
     signed `newRound.roundSecretHash` equals `randomnessProof.roundSecretHash`:
     the commitment was fixed before the block. The configured pair is the one
     the round's `domain` and `signer` together equal: the current pair first,
     then each pair of `earlierPins` (V-3b); the digest and the recovery are
     under that pair, and the recovered signer must be that pair's. A round that
     mixes two pairs, the domain of one and the signer of another, equals
     neither, and with no pair equal the comparisons and the failure are against
     the current pair. A round that passes under an earlier pair gets the same
     verdict as one under the current pair, and the check's detail says it was
     signed under an earlier registry and signer and names them (chain id,
     address, signer), from the configuration. If it fails under one, the detail
     says it was checked under them, and claims no signature.
  4. **Ready evidence.** `fairnessProof.readyHash` equals
     `keccak256(abi.encode(created, seedHash))` (`signing`'s `hashReady`), as
     W-26 check 5.
  5. **Commitment and reveal.** Under kernel version 1, each commitment is the
     SHA-256 of its revealed value's raw 32 bytes (the `Hash32` hex decoded,
     never its text): `roundSecretHash = SHA-256(roundSecret)` and
     `seedHash = SHA-256(seed)`, with `randomnessProof.roundSecret` and
     `fairnessProof.seed` the reveals. The page computes SHA-256 with Web Crypto
     (`crypto.subtle.digest`), no library. A `won` or `lost` round always
     carries both reveals; their absence is a mismatch. A `canceled` round may
     carry them and is not guaranteed to: when it carries neither, checks 5 and
     7 are shown as "not checked" (V-13), and the round can still reach V-6 on
     the checks that apply. Check 5 does not depend on the round's shape: it
     runs for any ended config round of a known kernel version.
  6. **Block N.** The page reads block `blockNumber`'s hash from the entropy
     chain itself (D-1), with a **quorum**, under W-26a's and W-26b's rules: it
     asks at least `minRpcQuorum` of the configuration's `rpcEndpoints` for the
     round's source, each for `eth_chainId` and `eth_getBlockByNumber` at
     `blockNumber` as a quantity, with `false` (no transaction bodies), each
     call with the 15 s timeout. The check passes only if no endpoint reports
     another chain id than the pinned `entropyChainId`, at least `minRpcQuorum`
     endpoints answered, and every answering endpoint returned the same hash;
     the first failure in that order is the one shown, and the page never drops
     an outlier or picks a side. When `randomnessProof.blockValue` is present
     (it is optional) it MUST equal the hash the quorum agreed on; when it is
     absent, the agreed hash is the one check 7 uses. A local or preview
     configuration with one endpoint and `minRpcQuorum` 1 is W-26a's exception:
     the page shows a non-dismissable "chain check not independent
     (development)" indicator beside the check. The read is the page's own
     small, read-only JSON-RPC module, never `shell` (the tip check is not
     public API, and the page holds no credential). **Built** (D-1):
     `apps/verify/src/chain-read.ts` (`readBlockHashByQuorum`, with `fetch` and
     the timers injected, and `resolveBlockValue` for the optional
     `blockValue`). It asks every configured endpoint of the source; an endpoint
     answers only with a 32-byte hash for block N itself, and an endpoint that
     gave a block but no chain id, or a chain id but no valid hash for block N,
     fails the read (W-26b: it cannot be shown to agree), so the failures are,
     in order, `other-chain`, `too-few`, `no-chain-id`, `no-block`, and
     `hash-mismatch` (completeness before content, as W-26b puts identity before
     content); an endpoint that said nothing at all within the timeout only
     counts toward `too-few`. A configuration the Wrapper refuses at boot
     (`minRpcQuorum` below 1, below 2 in `production`, or more than the
     endpoints) or an `entropyChainId` that is not a non-negative safe integer
     is refused as `config` and nothing is asked. The page trusts the validated
     configuration for provider independence (V-3); the module does not recheck
     it. W-26b's second pass at `h_low` and its lag margin do not apply: check 6
     reads one fixed block N, not a moving tip. **The page calls it** for every
     round (`block-check.ts`): it shows each endpoint's answer (chain id and
     block hash) and, for W-26a's exception, the degraded indicator beside the
     check; when the read fails, check 6 is "could not be verified" and check 7
     is not checked (it has no agreed block hash), except that an ended round
     missing a required reveal is a mismatch first (`verify-round.ts`,
     `book-checks.ts`); the seed is recomputed only from a hash check 6 agreed
     on. The block number is `entropy.block`, an `int64` in the document: the
     page reads a JSON integer as `bigint`, and a value that is not a safe
     integer (above 2^53 − 1, which `JSON.parse` would already have rounded)
     fails the body's validation. **A Solana source** (RFC-007 section 4; built:
     `chain-read-solana.ts`, `solana-call.ts`, `solana-answers.ts`,
     `base58.ts`). Check 6 picks the read by the source's kind
     (`block-check.ts`): a source of kind `solana` is read as follows, an `evm`
     one as above, so a document that lists both (an `evm` source beside a
     mainnet-beta one during its switch) reads each round with its own
     `entropy.source`'s kind and endpoints only. N is a **slot**.
     - **The calls**, to every configured endpoint of the source, both at once,
       each a JSON-RPC 2.0 POST of one call: `getGenesisHash` with `[]`, and
       `getBlock` with
       `[N, { "commitment": "finalized", "encoding": "json", "transactionDetails": "none", "rewards": false, "maxSupportedTransactionVersion": 0 }]`
       (the engine's options exactly). Each is sent as the Wrapper's tip-check
       calls are: no credentials, no cache, no referrer
       (`referrerPolicy: "no-referrer"`), and no redirect (`redirect: "error"`);
       only an HTTP 200 carrying a JSON-RPC 2.0 response is an answer, and a
       JSON-RPC error keeps its integer `code`, never its message. Each call has
       W-43's 15 s timeout on the injected clock and its own abort; the caller's
       signal ends every request of the read, the skip path's too, and the read
       rejects with an `AbortError`, as above. The EVM read sends each call with
       the same options (no credentials, cache, referrer, or redirect), accepts
       only an HTTP 200 as an answer, and, as the Solana read does, reads at
       most 1 MiB of an answer (`rpc-body.ts`): a declared or streamed size past
       it, or a body that is not JSON, is no answer.
     - **base58** (`base58.ts`, RFC-007 section 5; no library, ADR-013):
       `decodeBase58Bytes32` never throws; Bitcoin's alphabet
       (`123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz`); a text
       that is not a string of 32 to 44 characters, or has a character outside
       the alphabet, is refused before any arithmetic; each leading `1` is one
       zero byte and the rest a base-58 integer, big-endian with no leading zero
       byte; anything but exactly 32 bytes is refused. The encoding of 32 bytes
       is then unique.
     - **The genesis hash** is a string of 32 to 44 base58 characters, compared
       with the cluster's pinned genesis hash (V-3) as text: equal is "this
       cluster", another well-formed one "another cluster", anything else no
       answer.
     - **An endpoint's value for N.** (1) **A block at N**: the `getBlock`
       result is an object whose `blockhash` and `previousBlockhash` each decode
       from base58 to exactly 32 bytes, whose `blockTime` is an integer (null or
       missing is refused, as the engine refuses it), and whose `parentSlot` is
       a non-negative safe integer below N; the value is that `blockhash`,
       written as `0x` and 64 lowercase hex. (2) **N skipped**: `getBlock`
       answered -32007 or -32009; the endpoint is then asked, in order,
       `getBlocksWithLimit` with `[N, 1, { "commitment": "finalized" }]`, whose
       result must be an array of exactly one non-negative safe integer `M`,
       `M > N` (an empty array is no value yet; `M ≤ N` is a ledger gap), then
       `getBlock` at `M` with the same options, read as in (1) with `M` for N,
       whose `parentSlot` MUST also be below N (at or above N, the endpoint has
       a block in `[N, M)` it did not report: a ledger gap), and a -32007 or
       -32009 for `M` is a ledger gap too. The value is `M`'s `blockhash`, shown
       with "slot N was skipped; the value is the block at slot M". The skip
       path is sequential, each call with its own 15 s timeout; a timeout ends
       that endpoint's answer and the calls after it never start, so the worst
       case is 45 s. (3) **No value**: -32004, -32001, -32014, or -32019 on
       `getBlock` at N or at M is "not available", shown as "this provider does
       not serve slot N" (a neutral text, since -32014 and -32004 may also mean
       not yet; decided by the human on 2026-11-20); a null result, any other
       error, a timeout, a status other than 200, a result the readers refuse,
       or an empty `getBlocksWithLimit` is "no answer".
     - **The quorum**, in this order, the first failure shown: `config` (as
       above, nothing asked; a slot above 2^53 − 1 too); `other-chain` (an
       endpoint, answering or not, reported another cluster's genesis hash);
       `ledger-gap` (an endpoint that gave the pinned genesis hash saw a ledger
       gap, shown even with too few values, so a gap is never hidden behind
       `too-few`); `too-few` (fewer than `minRpcQuorum` endpoints gave a value);
       `no-chain-id` (an endpoint gave a value but no genesis hash); `no-block`
       (an endpoint gave the pinned genesis hash but no value); `hash-mismatch`
       (the values differ, compared as 32-byte values; two endpoints that
       disagree on whether N was skipped give two values). The notes say
       "genesis hash" for "chain id" and "slot N" for "block N", and
       `ledger-gap`'s is "An endpoint's ledger has a gap at slot N.".
     - **The rest is as for an EVM source**: `entropy.value`, when present, MUST
       equal the agreed value, and when absent the agreed value is the one check
       7 uses, as the 32 bytes of block N (the seed is
       `SHA-256(value ‖ roundSecret)`, unchanged), the comparison then labelled
       "block value (chain)" and the note "The evidence carries no block value;
       the chain's is used." ("block hash" for an EVM source); the one-endpoint
       degraded indicator; a book round whose `entropy.chainId` differs from the
       pinned cluster number is a mismatch (V-19); when the read fails, check 7
       is not checked, except that an ended round missing a required reveal is a
       mismatch first; for a round that has not ended, `too-few` and `no-block`
       wait for its end and every other failure, `ledger-gap` included,
       surfaces.
     - **Old rounds** (Q14): a provider that no longer holds slot N gives no
       value, so a round older than the shallower provider's history fails as
       `too-few` (or `no-block`), and on an ended round check 6 is "could not be
       verified", with V-7's chain wording and "check again": it fails closed,
       check 7 is not checked (it has no agreed block hash; an ended round
       missing a required reveal is a mismatch first), and the round never
       reaches V-6 on it.
  7. **Seed and outcome.** Under kernel version 1:
     - **The seed** is `SHA-256(blockValue || roundSecret)`: a 64-byte preimage,
       block N's 32-byte hash first, then the round secret's 32 bytes.
       `blockValue` is the hash check 6 agreed on, never the API's. The
       recomputed seed MUST equal the revealed `fairnessProof.seed`.
     - **The losing options of each played step.** The path is the steps the
       round's signed actions play, in order (check 10's item 6, V-23), when its
       items 5 to 7 matched, and the steps of `recomputed.steps` (the API's
       replay) otherwise; step `j` is at node `node_j`, and its `(n_j, k_j)` are
       that node's `options` and `losers` in `game.terms.nodes`. The page
       derives `StepsDerive(seed, steps)` (below) over the path and each step's
       losers MUST equal that step's `losers` in the replay (the whole list,
       ascending); it is the replay's `losers` that are compared, over the
       signed path or the replay's. It holds for any shape, so the evidence
       keeps each step's `node` and its full `losers` list. A path of more than
       1000 steps is not derived, and check 7 is "not checked": a page-side
       limit (`MAX_PLAYED_STEPS` in `fairness-run.ts`; each step costs up to 24
       hashes and would stall the page), since the verify API document bounds a
       node (`options` 1 to 25, `losers` 0 to 24) but not the length of
       `recomputed.steps`. A won or lost round whose check 5 or 7 is "not
       checked" never reaches V-6, even of one step with two options: it is
       V-8's `payout-not-recomputed`. A step whose node the terms lack fails the
       body (V-10).
     - **The outcome, for one step with two options only.** Coin Flip is one
       step with two options of which one loses, `(n = 2, k = 1)`
       (`isOneStepTwoOptions`, A-3), so
       `losingIndex = StepsDerive(seed, [(2, 1)])[0][0]`, the one loser of its
       step, which is compared as above. The player's pick is the signed move's
       tile (`option_0` of check 10's item 6) when check 10's items 5 to 7
       matched, and `recomputed.steps[0].option` otherwise: the round is `won`
       when the pick is not the losing index and `lost` when it is, and that
       MUST equal the round's status. A pick that is not a whole number in
       `[0, n)`, so for Coin Flip neither 0 nor 1, gives no outcome, so it fails
       the status comparison, as a missing pick does (D-5). A won or lost Coin
       Flip round whose replay played no step still has its one step derived and
       shown, and fails its comparison (a canceled round's empty path derives
       nothing, below).
     - **Any other shape: the status and the payout over the signed path
       (#290).** For a config round that is not one step of two options, check 7
       recomputes the status and the payout when check 10's items 5 to 7
       matched, so that the path is the signed one; with no signed path it says
       "The status and the payout are recomputed over the signed path, and none
       was read (check 10)." and the verdict is V-8's. It uses the vendored
       `kernel/public/v1/steps-payout` set and the verify API document's
       statements (`RoundVerification.status` and `payout`) and nothing else,
       all in `bigint`:
       - **The schedule** (`stepsSchedule`, `steps-payout.ts`; the set's 16
         vectors are replayed with their own values). Over the survived path,
         nodes `node_1 … node_j` with each node's `n = options` and
         `k = losers`, and `WAD = 10^18`:
         `m_1 = floor(1000 × (WAD − houseEdgeWad) × n_1 / (WAD × (n_1 − k_1)))`
         and `m_i = floor(m_(i−1) × n_i / (n_i − k_i))`, a chain the cap does
         not touch; `multiplierMilli_i = min(m_i, maxMultiplierMilli)`;
         `P_1 = floor(bet × multiplierMilli_1 / 1000)` and
         `P_i = min(floor(P_(i−1) × n_i / (n_i − k_i)), floor(bet × multiplierMilli_i / 1000))`,
         each at most 2^128 − 1; and `rtp_i` is `P_i / bet` times the
         probability of surviving every node up to `i`, a reduced fraction. The
         set states its inputs' domain and has no error vector, so the refusals
         are the page's: `houseEdgeWad < 10^18` (`house-edge-out-of-range`; a
         value longer than an amount's 78 digits is refused without being read),
         `maxMultiplierMilli ≥ 1` (`max-multiplier-out-of-range`),
         `1 ≤ bet ≤ 2^128 − 1` (`bet-out-of-range`), `0 ≤ k < n` for each node
         of the path (`k-out-of-range`), a node the terms lack
         (`n-out-of-range`), and a payout above 2^128 − 1 (`payout-too-large`),
         the names Coin Flip's set and StepsDerive give for the same conditions
         (OQ-SP5). A refusal is a mismatch naming the field, never an exception.
       - **How the signed actions end the round**, read from the last signed
         action, the losers check 7 derived for its step, `closeReason`, and
         `game.terms` (item 8 of check 10 holds that nothing follows a closing
         action, so a cash-out's survived picks are all the picks before it). A
         **cancel** is `canceled`, with no payout and no bet comparison. A
         **pick whose option is among its step's losers** is `lost` and pays 0
         (OQ-SP1). A **surviving pick of a node with no `next`** is `won` and
         pays `P_j` over all the picks (the document: `won` "on a surviving last
         pick"). A **cash-out** after `j ≥ 1` survived picks is `won` and pays
         `P_j` (the document: `won` "on a … cash-out"; the set: "a round that
         cashes out after j survived nodes is paid P_j"), whatever `P_j` is
         against the bet. When the actions stop at a **surviving pick of a node
         with a `next`** and `closeReason` is `expired`, the time limit closed
         the round: it pays `P_j` and is `won` at or above the bet and `lost`
         below it (the document: "after a time limit it is `won` at or above the
         bet and `lost` below it"; `snapshot/valid/steps-lost-expired-payout`
         shows such a lost round still paying).
       - **The comparisons** are `status`, `bet amount`, `bet currency`, and
         `payout`, as for Coin Flip: the body's `bet` must equal the signed
         `newRound`'s `betAmount` and `currency`, the payout is computed from it
         only then, and the payout is written in the bet's `decimals` and
         `currency` (V-6's text) and compared with the body's, so two amounts
         that differ only in decimals match. A missing `payout` or a value the
         kernel refuses fails check 7.
       - **Any other end is not recomputed** (OQ-SP2, OQ-SP3): a cash-out with
         no survived pick; `closeReason: expired` with a cancel, a cash-out, a
         losing pick, or a last pick as the last action; and a list that stops
         at a surviving pick that is not a last pick with no
         `closeReason: expired`. Check 7 then carries the note "The status and
         the payout are not recomputed: the signed actions end this round in a
         way the vendored steps payout vectors and the verify API document do
         not cover." and no `status` comparison, and the verdict is V-8's
         `payout-not-recomputed`; it is never a mismatch, since the page checks
         no more than the vectors and the document state.
       - **The payout is the game's full payout**, never the credit. The
         document says a free-bet round's `payout` "is still the game's full
         payout, never the credit (the winnings only, the payout less the
         stake)" and that it "knows nothing of the grant": check 7 compares the
         full payout the schedule gives and says so in its note, as check 8 does
         for a book round (#291), and V-6 labels the payout so. Free bets are
         not special-cased.
     - **The payout** (OQ-B9), for `won` and `lost`: it follows from the
       recomputed outcome, not from the status the evidence claims. A pick that
       loses pays 0: the Snapshot schema's `payout` is "0 when nothing is
       credited" (`schemas/se.snapshot.v1.schema.json` in `contracts`), as
       `snapshot/valid/coinflip-lost-payout-zero` shows. The rule holds for this
       shape only, one last node of two options with one loser, to which
       `isOneStepTwoOptions` limits this paragraph and the status above; another
       shape can credit a `lost` round
       (`snapshot/valid/steps-lost-expired-payout`), and a lost Cash or Crash
       round's payout is the bullets above's (#290). A pick that survives pays
       Coin Flip's schedule over `game.terms` and `bet.amount`, as
       `kernel/public/v1/coin-flip-payout` states it, all in `bigint`:
       `houseEdgeWad < 10^18` (`house-edge-out-of-range`; a value longer than an
       amount's 78 digits is refused without being read),
       `maxMultiplierMilli ≥ 1` (`max-multiplier-out-of-range`),
       `1 ≤ bet ≤ 2^128 − 1` (`bet-out-of-range`), then
       `m_1 = floor(1000 × (10^18 − houseEdgeWad) × 2 / 10^18)`,
       `multiplierMilli = min(m_1, maxMultiplierMilli)`, and
       `payout = floor(bet × multiplierMilli / 1000)`, at most 2^128 − 1
       (`payout-too-large`). The page writes it in the bet's `decimals` and
       `currency` (V-6's text) and compares that with the body's `payout`
       written the same way, so two amounts that differ only in decimals match.
       A missing `payout`, a missing outcome (no pick, or a pick outside
       `[0, 2)`), or a value the kernel refuses fails check 7; a refusal is a
       mismatch naming the field, never an exception. `game.terms` is the
       body's: the page does not tie it to the signed `payoutTermsHash` (V-13).
     - **The bet is the signed one.** The body's `bet` is the verify API's own
       claim, unauthenticated, while the signed `newRound` (check 3 covers its
       signature) carries the bet the backend authorised: `betAmount` and
       `currency`. For a one-step, two-option round that is `won` or `lost`, and
       for a round of another shape whose end is recomputed (above), check 7
       compares `bet.amount` (base units, as a `bigint`) with
       `newRound.betAmount` and `bet.currency` with `newRound.currency` as exact
       text (comparisons `bet amount` and `bet currency`, each showing both
       values), and a mismatch fails check 7 and so the verdict is V-7's. The
       payout is computed from the body's bet only when both are equal; with a
       mismatch, or a round with no signed `newRound`, no payout is derived (the
       `payout` comparison has no recomputed value) and check 7 fails closed.
       The signed bet carries no decimals, and the page has no pinned decimals
       for a currency: the body's `decimals` only decide how the amounts are
       written (V-6's text), and are shown as the API gave them.
     - For a `canceled` round that carries its reveals, the seed and the losing
       options are recomputed and shown, with no status to compare them with; a
       step's losers are compared with the replay's only when the replay names
       some (a canceled round's step may carry none), and a path of no step
       derives nothing. It has no payout to compare.
     - **StepsDerive(seed, steps)**, for steps `(n_j, k_j)` from `j = 0`: the
       seed must be 32 bytes (`seed-length`), then every `n_j` a whole number
       from 1 to 2^32 (`n-out-of-range`), then every `k_j` one from 0 to `n_j`
       (`k-out-of-range`); an empty list derives nothing. Step `j` starts from
       the options `a = [0, 1, …, n_j − 1]` and runs a forward partial
       Fisher–Yates: for `t` from 0 to `k_j − 1`, it draws
       `u = ShuffleDraw(seed, j, t, n_j − t)` and swaps `a[t]` with `a[t + u]`;
       its losers are `a[0 .. k_j)`, in ascending order. The page keeps only the
       positions whose option has moved, so its memory grows with `k_j`, not
       with `n_j` (which may be 2^32).
     - **ShuffleDraw(label, seed, j, t, m)** is a fair draw from 0 to `m − 1`,
       as the vendored set `kernel/public/v1/shuffle-draw` states it. It checks,
       in order: the seed is 32 bytes (`seed-length`); the label is 1 to 32
       bytes with no zero byte (`label-invalid`); `1 ≤ m ≤ 2^64 − 1`
       (`m-out-of-range`). Then `limit = 2^256 − (2^256 mod m)`, and for a
       counter `ctr` from 0 it reads
       `x = uint256(keccak256(abi.encode(bytes32(label), seed, uint256(j), uint256(t), uint256(ctr))))`,
       the hash of five 32-byte words in that order: the label's UTF-8 bytes
       zero-padded on the right, the seed, then `j`, `t`, and `ctr` big-endian;
       keccak256 is Ethereum's Keccak-256, not NIST SHA3-256. The first
       `x < limit` gives `u = x mod m` and that `ctr`. StepsDerive draws with
       the label `steps-v1`. The set has no vector that rejects a hash (every
       vector accepts at counter 0), so the kit's unit tests exercise the limit
       directly (D-7).
     - **What StepsDerive needs:** keccak256 over bytes, which in the kit only
       `signing` has (through its allow-listed hash dependency). `signing`
       exports a raw `keccak256` for it
       ([The cryptography](./client-kit/the-cryptography.md)), and StepsDerive
       is implemented in `apps/verify`, so the app adds no runtime dependency of
       its own.
  - **Amended 2026-12-08 (RFC-009, ADR-015).** This list is the `block` rule
    set's (old rounds only). Check 6, the block read, does not exist for a
    `player-seed` round: its checks are
    [V-38's](./verify-page/the-player-seed-rule-set.md) (checks 12 to 20), and
    check 7's derivation takes the round seed of V-38's check 17.
- **V-13. Shown, not checked.** The page shows, and labels as not checked by
  this page: for a round with a key delegation (V-22), `acceptedAt` (the
  engine's statement), the session that `sessionId` names (the page has no
  session to compare it with), and, for a notice not in its list, whether it is
  a published notice; the payout terms' binding (`payoutTermsHash` is taken as
  signed, as W-26 does, and is not tied to `game.terms`, which check 7's payout
  reads as the body gives it; OQ-B9), a payout on a round that is not `won` or
  `lost`, for a round whose end check 7 did not recompute (OQ-SP2, OQ-SP3) its
  payout and its won, lost, or cashed-out status (#290) and that the steps and
  options it played are the round's signed path (#292, V-23: check 10 derives
  them from the signed actions and compares the replay with them; a Coin Flip's
  pick is the signed move's), and that the list of signed actions is complete
  (unless the body carries a close authorization and item 10 of check 10
  matched: the engine's signed close statement then names the last action; the
  statement's result hash, which the document does not say how to recompute, and
  its `expiry` are shown, not checked) and any other closing rule (item 8 of
  check 10 checks the closing rules the vendored document states, no more), the
  on-chain record (`record.txHash`, `chainId`), and a ZK proof's `status` and
  `verifiedBy` (`record` and `zkProof` are optional and shown only when present;
  the verify API document has no field for them, its `onchain_record` and
  `proofs` checks being "not available yet", so today none is present); and, for
  a `canceled` round without reveals, checks 5 and 7; and `newRound.actionKey`
  (A-4: the page has no player key to compare it with). For a book round (V-20),
  also: the drawn row and its multiplier (check 8), the mode's table
  (`merkleRoot`, `entryCount`, `totalWeight`), its `cost`, the game's
  `packageHash`, the payout, and that the round's commitment and block N were
  fixed before block N existed (a book round has no signed authorization in the
  document, so the binding of checks 2 and 3 does not apply). Links from the
  evidence (`blockExplorerUrl`, `explorerUrl`, `proofLink`) are shown as text,
  not as links, in the first release: they come from the API the page does not
  trust.
  <!-- TODO(verify API, #155): deferred again to #155 (owner: backend; the kit vendors the document, regenerates its types, validates and shows the fields per V-13, and extends the e2e fake when it arrives). The on-chain record and the proofs, when the document carries them (its `onchain_record` and `proofs` checks); they stay "not available yet" until the backend's on-chain anchoring lands. Reason: the vendored verify API document does not carry them yet. -->
- **Which package does what.** `signing` for every keccak256 hash and the
  signature recovery (it has no kit dependency at run time); Web Crypto for
  SHA-256; `apps/verify` for StepsDerive and the kernel's rules; the vendored
  schemas in `contracts` (runtime entry) for the round id pattern and the verify
  API document's types; a validator for the API's body, which has a schema of
  its own and embeds no Snapshot (so `snapshot` does not apply), hand-written
  over the document's generated types and held to the document's patterns by a
  test (`tools/verify-api-patterns.test.ts`); the verify API request, through
  `play-client`'s `getRoundVerification` (A-1), whose body stays `unknown` until
  the page's validator (`verify-body.ts`) reads it; the chain read through the
  page's own read-only JSON-RPC module (check 6). The page never imports
  `shell`: it holds no credential, and the shell's code does not belong in its
  bundle.
- **Amounts** are strings in the evidence and `bigint` where compared, never a
  JS `number` (the kit's rule).

### The evidence, from the verify API document

`GET <verifyApiBaseUrl>/rounds/{roundId}` answers `RoundVerification`. The page
validates the fields it uses, and the ones the document requires of the rest
(`closed`, `bet`, `game`, `actions`, `checks`, and the shapes inside them), and
maps them to the evidence its checks take. A field that is present and malformed
fails the whole body (V-10), and so does a field the document does not define
(below). The page never reads the document's own verdict: `checks` and
`recomputed.kind` are validated and unused, and the result is the page's own
(Security). The page reads a check's `name` as one of the document's closed
list, and its `result` as one of the document's three values (`passed`,
`failed`, `not_applicable`). **Closed since slice S7 of #220** (RFC-006, the
kit-first rule): the page's validation is the document's, as V-10 says, at every
level: a field the vendored document does not define, in an object it closes,
fails the body (V-10), and so does a check `name` outside the document's closed
list. The vendored document (synced in S2, in the same change) defines the two
additions the backend makes for the wallet delegation,
`RoundVerification.keyDelegation` and the check name `key_delegation`, so the
page accepts exactly those two and refuses any other unknown field or check
name. Before S7 the page ignored every unknown field, at any level, and read a
check's `name` as any string (pinned by `verify-body.test.ts`, which S7 changes:
its cases for the `key_delegation` name and a top-level `keyDelegation` now pass
on their own merits, and its case that ignores an unknown top-level `verified`
now fails the body). The backend emits the two additions in an environment only
once the release with S7 is deployed there, and adds no other field or check
name without a kit release that accepts it first. The map:

| The page's evidence                                        | The document's field                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `roundId`, `status`, `closeReason`                         | `roundId`, `status` (`idle`, `starting`, `active`, `resolving`, `won`, `lost`, `canceled`), `closeReason` (`expired`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `kernelVersion`                                            | `kernel.version` (V-12a)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `newRound`                                                 | `commitment.createRoundAuth.newRound`: `abi.encode(NewRound)`, 352 bytes, decoded by the page (below)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `createRoundAuth.prepareWindow`, `expiry`, `signature`     | `commitment.createRoundAuth.prepareWindow`, `expiryUnix` (read as a decimal string), `signature`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `createRoundAuth.domain`, `signer`                         | `commitment.registryChainId`, `registryAddress` (the `verifyingContract`), `commitment.adminSigner`; compared with the configuration (check 3); they select among the configured pairs (V-3b), and the digest uses the selected pair's domain, never these                                                                                                                                                                                                                                                                                                                                                                                        |
| `createRoundAuth.entropyChainId`                           | `entropy.chainId`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `randomnessProof.source`, `blockNumber`, `blockValue`      | `entropy.source`, `entropy.block` (read as `bigint`), `entropy.value` (optional)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `randomnessProof.roundSecretHash`, `roundSecret`           | `commitment.roundSecretHash`, `reveal.roundSecret`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `fairnessProof.seedHash`, `readyHash`, `seed`              | `seedHash`, `readyHash`, `reveal.seed`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `terms`                                                    | `game.terms.nodes` (`options`, `losers`, `next`); empty for a book round, which has no `game.terms` (V-18)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `steps` (`node`, `optionCount`, `selectedIndex`, `losers`) | `recomputed.steps` (`node`, `option`, `losers`): the API's replay of the round, which the page compares with its own (check 7); `node` is the node's index in `game.terms.nodes`, `optionCount` its `options`, `selectedIndex` the `option`, and `losers` the whole list, in the replay's order; the path and the picks are the round's signed ones when check 10's items 5 to 7 match (V-23: check 7 reads them from the signed actions, where a pick's `path[j]` is `steps[j].node` and the tile in its text `pick row <r> tile <o>` is `steps[j].option`, and check 10's item 9 compares the replay with them), and the replay's own otherwise |
| `payout` (`formatted`, `value`, `unit`)                    | `payout` (`amount`, `currency`, `decimals`); `formatted` is written by the page from the base units and `decimals` by `bigint` arithmetic (`1.94 EUR`), as the document carries no formatted string                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `book` (`mode`, `drawn`, `cost`, `table`, `apiDraw`)       | `book` (`BookVerification`): `mode`, `drawn` (`DrawnRow`: `index`, `multiplierMilli`), `cost`, and the table's `merkleRoot`, `entryCount`, `totalWeight` (V-21), and `table`, whose rows are kept as text, in table order (V-21); with what a book round's checks read elsewhere in the body: `game.packageHash`, `recomputed.draw` as `apiDraw` (the API's own redraw, never the page's result; compared with `book.drawn` for consistency only, V-19 check 8), `entropy.chainId` (check 6), and `reveal.seed` (checks 7 and 8: a book round has no `seedHash`, so no `fairnessProof`); a book round only (V-18)                                 |
| `keyDelegation`                                            | `keyDelegation` (`KeyDelegationEvidence`): `wallet`, `actionKey`, `sessionId`, `expiry` (an integer, read as a `number`: a time, never an amount, a safe integer by the schema), `noticeId`, `noticeHash`, `notice`, `signature`, `domain`, and `acceptedAt`; optional, on a config round started with a delegation only (V-22). A body that carries both `book` and `keyDelegation` fails the body (V-10): a book round cannot carry a delegation (the Snapshot schema refuses it, and the backend refuses a book start that carries one)                                                                                                        |

`actions` and `transcriptHash` are kept as the evidence `actions` (each action's
`sequence`, `kind`, `action`, `path`, `previous`, `signature`; the list is
required, and read whole, however long) and `transcriptHash`, which check 10
(V-23) authenticates and reads for the path they play; the page authenticates up
to 1000 actions and shows "not checked" above it.

The page also validates, and does not use, `bet`, `game`'s other fields, `shape`
beyond A-3, `reveal.configuration`, `voidReason`, `rejectCode`, and `closed`.
The document's `transcript` and `action_signatures` checks are the API's own and
are not the page's; [V-23](#the-signed-actions-v-23) specifies the page's own
check of the signed actions (items 1 to 10 built). The document's
`configuration` and `payout` checks (the kernel's replay of a round from its
signed actions) are not among this page's checks and are not claimed.

**`newRound`.** The document carries it as bytes. The page decodes the eleven
32-byte words in `NewRound`'s order (`roundId`, `playerRef`, `currency` as ASCII
`bytes32`, `betAmount` as a `uint128`, `gameId`, `gameVersion`, `circuitVersion`
as `uint32`, `roundSecretHash`, `randomnessTarget`, `actionKey`,
`payoutTermsHash`), encodes the decoded fields again with `signing`'s
`hashNewRound`, and requires that hash to equal the `keccak256` of the bytes it
was given. Bytes that are not the canonical encoding of what they decode to
(non-zero padding, a unit that is not ASCII, a length other than 352) fail the
body's validation (V-10), so no check reads a field the signed bytes do not
carry. Check 3's `created` is the same hash.

**What a round may not carry.** `commitment`, `entropy`, `reveal`, `seedHash`,
`readyHash`, `payout`, and `recomputed` are optional in the document (a round
not yet bound, one refused before money moved, a voided one, a `ROOT_LOST` one).
The page then has no `randomnessProof` (it needs `entropy.source`,
`entropy.block`, and `commitment.roundSecretHash`) or no `fairnessProof` (it
needs `seedHash`), and each check that needs what is missing fails on an ended
round and waits on a round that has not ended (A-2). A `createRoundAuth` without
`registryChainId`, `registryAddress`, `adminSigner`, or `entropy.chainId` is a
malformed body (V-10), since the authorization cannot be read without them.

### Book rounds (V-18 to V-21)

Built (#156; [What is built](#what-is-built)). Written to the vendored verify
API document only: its `BookVerification`, `DrawnRow`, and `Recomputation.draw`
schemas and its `Check` descriptions for a book round. The document sets `book`
for every book round, with `mode` always; `drawn` on `won` and `lost`; `cost`,
`merkleRoot`, `entryCount`, and `totalWeight` once the round is closed with a
seed; `table`, every row of the mode's table in table order (`BookTableRow`:
`id`, `weight`, and `multiplierMilli`, base-10 strings), with those fields,
except for a table of more than 250,000 rows, which answers its commitments
only; and `recomputed.draw`, the API's own redraw, for a book round closed with
a seed. It says a book round has no `newRound`, `seedHash`, `readyHash`, or
signed actions, so its `randomness_target`, `ready_hash`, `transcript`, and
`action_signatures` checks are `not_applicable`. The Wrapper keeps its verify
link after a book round ends (W-39), so the page answers every valid book body
with a round, never with V-10.

**What the kernel's public vectors cover for a book round**
([The kernel's vectors](#what-the-page-recomputes-v-12-v-13)).
`kernel/public/v1/seed` replays the seed (check 7) and
`kernel/public/v1/round-secret-hash` the round secret's commitment (check 5).
`kernel/public/v1/weighted-draw` and `kernel/public/v1/book-draw` pin the draw
over a mode's table (check 8) and the payout
`floor(bet × multiplierMilli / 1000)` of a base bet (check 8, OQ-B12), and
`kernel/public/v1/book-table-commitment` pins a table's leaves, Merkle root,
entry count, and total weight from its rows (check 8). The verify API's body
carries the rows (`book.table`, at most 250,000), and check 8 recomputes the
draw and the commitment from them. The page shows the table's Merkle root, entry
count, and total weight as the server reports them, beside what it recomputed.

- **V-18. A book round is a body that carries `book`.** A body without `book` is
  a config round and is read as before. A body that carries `book` together with
  `commitment.createRoundAuth`, `readyHash`, a non-empty `actions`, or
  `game.terms` is contradictory (the document says a book round has none of
  them) and fails the body's validation (V-10): the page never picks a kind of
  round for the API, so a config round cannot be passed off as a book round to
  skip checks 2 to 4. The document sets `game.terms` for a config round and
  leaves it out exactly when the body carries `book`, so a body with neither
  `book` nor `game.terms` also fails validation (V-10). A book round has no
  payout terms: its evidence has no nodes and no house edge or multiplier cap,
  so a `recomputed.steps` entry on a book round names a node the terms do not
  have and fails validation, as it does on a config round. A-3's shape test does
  not apply to a book round: the checks of V-19 and the summary of V-20 are
  chosen by `book` before that test is reached, and `shape` is validated as
  before and not read. Kernel versions are read as for a config round (V-12a): a
  book round of a kernel version the page does not implement is V-8, and check 7
  is not run.

- **V-19. The checks for a book round.** The page runs checks 1 to 8 in the same
  numbering as V-12; each is shown as "matches", "mismatch", "not checked" (with
  its reason), or "does not apply" (with its reason). "Does not apply" and "not
  checked" are never shown or counted as passed.
  - **Check 1, round id.** The body's `roundId` is the id the page asked for.
    The `bytes32` half does not apply: there is no `newRound`.
  - **Checks 2 to 4** (entropy target, the backend's signature, ready evidence):
    do not apply. The round has no signed creation authorization and no ready
    evidence in the document; the page says so, and lists the binding they would
    have given under V-13.
  - **Check 5, commitment and reveal.** Recomputed:
    `commitment.roundSecretHash = SHA-256(reveal.roundSecret)`, the same rule
    and code as V-12's check 5, replayed against
    `kernel/public/v1/round-secret-hash` (a secret of any length other than 32
    bytes is refused as `secret-length`, a mismatch). The `seedHash` half
    applies only when the body carries `seedHash` (the document says a book
    round has none): when present it is recomputed as `SHA-256(reveal.seed)`,
    when absent it does not apply. A `won` or `lost` book round always carries
    `roundSecretHash`, `roundSecret`, and `seed`; a missing one is a mismatch.
  - **Check 6, block N.** As V-12's check 6: the quorum read of `entropy.block`
    on the chain the configuration pins for `entropy.source`, and
    `entropy.value`, when present, equal to the hash the quorum agreed on. A
    source the configuration does not list fails check 6 (`config`), since check
    2, which refuses it for a config round, does not apply. When
    `entropy.chainId` is present it MUST equal the chain id the configuration
    pins for the source.
  - **Check 7, seed.** Recomputed: `SHA-256(blockValue || roundSecret)`, with
    `blockValue` the hash check 6 agreed on, never the API's, MUST equal
    `reveal.seed`; replayed against `kernel/public/v1/seed`. The outcome half of
    V-12's check 7 (StepsDerive and the pick) does not apply.
  - **Check 8, the draw** (book rounds only). Recomputed when the body carries
    `book.table`, for an ended round of a kernel version the page implements:
    `kernelVersion` 1 means `drawAlgorithmVersion` 1, the version the kernel's
    book sets pin. **Row order is the index**: the table lists every row in
    table order, a row's position is its 0-based `index` (the document's
    `BookTableRow` has no index field), its `cumulativeStart` is the sum of the
    weights before it, and its `id` is separate and need not be consecutive. The
    page recomputes, from the rows alone, in `bigint` and with the kernel's
    keccak256 (the one `signing` exports):
    1. the table's commitment, replaying
       `kernel/public/v1/book-table-commitment`: a row's `payoutMultiplier` is
       its `multiplierMilli` divided by 10 (the table commits hundredths and the
       conversion is exact), its leaf is
       `keccak256(abi.encode(index, id, cumulativeStart, weight, payoutMultiplier))`,
       and the Merkle root, `entryCount` (the number of rows), and `totalWeight`
       (the sum of the weights) are compared with `book.merkleRoot`,
       `book.entryCount`, and `book.totalWeight`;
    2. the draw, replaying `kernel/public/v1/weighted-draw` and
       `kernel/public/v1/book-draw`: WeightedDraw with the label `draw-v1` over
       the weights in row order, by rejection sampling from
       `keccak256(abi.encode(bytes32("draw-v1"), seed, ctr))` with `seed` the
       revealed `reveal.seed`, and the row's `index` and `multiplierMilli`
       compared with `book.drawn`. A difference in any of these is a mismatch
       (V-7), naming both values; a drawn row that differs from the page's
       redraw names both rows. A row the table cannot have been committed with
       is a mismatch of the commitment (the table is not what the API says it
       committed): a `multiplierMilli` that is not a multiple of 10, an `id`,
       `weight`, or multiplier above 2^64 − 1, a table of no rows, or weights
       the kernel refuses (a total of 0 or above 2^63). A value check 8 needs
       and the body lacks (`reveal.seed`, `book.drawn`, `merkleRoot`,
       `entryCount`, `totalWeight`, `book.cost`, `bet`, or `payout`, while the
       table is present) is a mismatch that says the value is missing, as for
       checks 5 and 7. The check is **not checked** when the body carries no
       `book.table` (a table of more than 250,000 rows answers its commitments
       only; the reason says so), when the kernel version is not implemented,
       and while the round has not ended. The page also compares `book.drawn`
       with `recomputed.draw` when both are present: these are the API's two
       values, never trusted and never the page's result. A disagreement fails
       check 8, naming both rows; agreement is noted as "the verify API's
       recorded and redrawn rows agree (not recomputed by this page)" and adds
       nothing to the check. **What check 8 also compares (#291):** the round's
       `won` or `lost` label and its payout with what the multiplier of the
       page's own redraw gives (never `book.drawn` or `recomputed.draw`, the
       API's values: the redraw is the multiplier source, and a redraw that
       differs from `book.drawn` already fails the check). The label is `won`
       when that multiplier is above 0, also when the payout floors to 0, and
       `lost` only at 0 (the four `kernel/public/v1/book-draw` vectors
       `payout-zero-multiplier`, `payout-floor-to-zero`, `payout-bet-max` and
       `payout-multiplier-max` pin those multipliers and their payouts: a zero
       multiplier is `lost`, a payout that floors to zero is still `won`, and
       the bet maximum and the multiplier maximum are `won`; the label is not a
       kernel output); the comparison is the status the body gives (`won` or
       `lost`; a `canceled` round drew no row). The payout is below. A round the
       page cannot settle (a refused bet or cost, below) is a mismatch that
       names the refusal. **Work and responsiveness.** A table of 250,000 rows
       takes about 500,000 keccak256 hashes (measured on a developer machine at
       1.4 s in one block of work, Node 24); the page hashes in blocks of 4,096
       and yields to the event loop between them, so the page stays responsive
       and the run is aborted between blocks when its `signal` aborts. There is
       no worker (ADR-001's size budget).

  **The payout** of a book round is recomputed by check 8 (OQ-B12): the
  document's rule is `floor(baseBet × multiplierMilli / 1000)`, where `baseBet`
  is `bet` divided by `book.cost`, which the document says is always a whole
  number. It is computed in `bigint` only: for a `cost` of `num/den` (`den` is 1
  when `cost` has no `/`), `baseBet = bet × den / num`; a `bet` that is not
  divisible so (or a `cost` outside the document's pattern) is a refusal and a
  mismatch of check 8 that says so. The kernel's `Payout` then applies to the
  base bet, `floor(baseBet × multiplierMilli / 1000)`, with its refusals
  (`bet-out-of-range` unless the base bet is from 1 to 2^128 − 1,
  `payout-too-large` above 2^128 − 1), replayed against every payout of
  `kernel/public/v1/book-draw`. The payout is written as an amount with the
  bet's decimals and currency (as for Coin Flip, V-6) and compared with the
  body's `payout` (set on `won` and `lost`; a missing one is a mismatch that
  names it). The document's payout is the game's full payout, never the credit
  (the winnings only), and the verify read knows nothing of a free-bet grant, so
  for a free-bet round it shows more than the Snapshot does; the page says so
  beside the payout (check 8's note, V-6's label), and does not special-case
  free bets, which are not offered on book games today.

- **V-20. What the page shows for a book round.** The summary names the kind of
  round, not a game: "a drawn round, mode `<mode>`" (the mode as text).
  - **Not ended** (`idle` with no `voidReason` or `rejectCode`, `starting`, and
    `active` or `resolving`, which the Snapshot never shows for a book round but
    the document allows): V-8, "not ended", with "check again", A-2's rules for
    evidence it does not carry yet.
  - **Voided or refused**: V-8 as for a config round (A-5 (b)).
  - **Unknown kernel version**: V-8 as for a config round.
  - **`won` or `lost`**: a failed check is V-7 (V-7's chain wording when check 6
    is the only one); when every check ran and matched (check 8 included, so the
    body carries the table), V-6, which shows the result and the payout as
    recomputed, the payout labelled as the game's full payout, not the credit
    (OQ-B12). Otherwise (check 8 "not checked": no table) V-8's book reason:
    heading "This round's payout and result were not recomputed"; the text says
    the page recomputed the round secret's commitment, block N, and the seed,
    that check 8 below says whether it also redrew the row, the table's
    commitment, the payout, and the label, and that the payout and the won or
    lost result are the verify API's and not checked. It shows the result (`won`
    or `lost`) and the payout's `formatted` text, each labeled "as the verify
    API reports it", never as established, and offers no retry.
  - **`canceled`** (the Snapshot refuses it for a book round; the document does
    not): read, not refused. Checks 1 and 5 to 7 run under V-12's rules for a
    `canceled` round (reveals not guaranteed: without them checks 5 and 7 are
    "not checked"); check 8 does not apply (no row was drawn); with no failed
    check it is V-6, showing `canceled`, qualified as V-6a says (a book round
    has no check 10, so it always is).
  - **Shown, not checked** (V-13), each labeled so: `mode`, the drawn row
    (`index`, and `multiplierMilli` written as a decimal multiplier with three
    places, `1.940×`, by string or `bigint` arithmetic, never a JS `number`),
    `recomputed.draw`, `cost` as its text, `merkleRoot`, `entryCount`,
    `totalWeight`, and `game.packageHash`. A field the body does not carry
    (`drawn` before the draw, the table before the close) is shown as "not
    reported", never as an error.

- **V-21. Validating the book fields and `game.terms`.** Under the evidence's
  rules (a field present and malformed fails the whole body, V-10; a field the
  page does not know is ignored):
  - `book`: an object with `mode`, a string (shown as text); `drawn`, `cost`,
    `merkleRoot`, `entryCount`, `totalWeight`, and `table` are optional, and
    their absence on any status is not a validation failure.
  - `game.terms`: present on a book round, it fails whatever its values (V-18).
    On a config round it is required, and `PayoutTerms`' bounds stay as the
    document has them: `nodes`, `houseEdgeWad` matching `^(0|[1-9][0-9]*)$`, and
    `maxMultiplierMilli`, an integer from 1.
  - `DrawnRow` (`book.drawn` and `recomputed.draw`): `index`, an integer
    (`int64`) from 0, read as `bigint`; a value that is not a safe integer
    fails, as `entropy.block` does; `multiplierMilli`, a string matching
    `^(0|[1-9][0-9]*)$` of at most 78 digits (an amount's limit), read as
    `bigint` only where compared (check 8) or formatted (V-20).
  - `cost`: a string matching `^[1-9][0-9]*(/[1-9][0-9]*)?$`, kept as text; its
    numerator and denominator are read as `bigint` when used. A fraction not in
    lowest terms is accepted: the payout rule gives the same floor for any
    scaling of `num/den`.
  - `merkleRoot`: `Hex32`. `entryCount`: an integer (`int64`) from 1, read as
    `bigint`, a value that is not a safe integer failing. `totalWeight`: a
    string matching `^[1-9][0-9]*$` of at most 78 digits, read as `bigint`. A
    longer multiplier or weight fails the body, so no unbounded text is read as
    `bigint`.
  - `table`: a list of at most 250,000 rows (the document's `maxItems`; more
    fails the body), each a `BookTableRow` object with `id`, `weight`, and
    `multiplierMilli`, each required and a string matching `^(0|[1-9][0-9]*)$`
    of at most 78 digits. An empty list is accepted. The rows are kept as text,
    in table order, and read as `bigint` by check 8 (V-19); they are not shown.
  - The patterns are the document's, held to it by
    `tools/verify-api-patterns.test.ts` as the others are.
  - No amount, weight, count, or multiplier of a book round is ever a JS
    `number`.

### The key delegation (V-22)

Slice S7 of #220
([RFC-006](../rfcs/archived/RFC-006-wallet-delegated-action-key.md), section 8;
accepted 2026-11-20). A player may link a browser wallet to a session: the
wallet signs a `KeyDelegation`, the statement that the session's action key acts
for it, and every round the player starts in the session carries it
([The wallet delegation](./wrapper/the-wallet-delegation.md)). The verify API
publishes it as `RoundVerification.keyDelegation`.

- **V-22. Check 9, the key delegation.** For a config round whose body carries
  `keyDelegation` (a round without one has no check 9, and the page says nothing
  about a wallet; a book round never carries one, V-10), the page recomputes,
  with `signing` and `contracts`' runtime entry:
  1. **The notice's text.** `noticeHash(notice)` (the Keccak-256 of the text's
     exact UTF-8 bytes) equals `noticeHash` by bytes (`sameHex`).
  2. **The signer.** `recoverKeyDelegation` over the `KeyDelegation` of
     `noticeHash`, `actionKey`, `sessionId` (the published `bytes32`, used as it
     is: the page has no session to tie it to), and `expiry`, with the published
     `signature`, recovers `wallet` (by bytes), and the signature it returns in
     canonical form is the published one by bytes: the backend accepts only the
     canonical form, so a published signature that `recoverKeyDelegation` had to
     normalize (a high `s`, or `v` 0 or 1) is a mismatch, never normalized away.
  3. **The round's key.** `actionKey` is the action key the round's signed
     `newRound` names (its decoded `actionKey`, by bytes), so the delegation is
     the one of this round's key, the key every action of the round recovers to.
  4. **The expiry.** `expiry` is after `acceptedAt`, both integers. `acceptedAt`
     is the engine's statement, which a third party cannot check: the page
     compares the two numbers and labels `acceptedAt` as given (V-13).
  5. **The notice is published.** The page looks the notice up by `noticeHash`
     in the whole vendored list (`keyDelegationNotices`, read with `signing`'s
     `readKeyDelegationNotices`), `retired` entries included: the evidence names
     the hash and the text, and a round delegated under a notice that was later
     retired still verifies. Found: its `id` must equal `noticeId` and its text
     `notice` (a difference is a mismatch); the entry's status is shown and
     changes nothing. **Not found** (a notice newer than this release's list;
     decided 2026-11-17, RFC-006 Q-b): items 1 to 4 still run, and item 5 is
     shown as "not checked: this notice is not in this page's list yet", and is
     never a mismatch (V-7). A later release, with a newer list, checks it in
     full.

  The check passes when items 1 to 4 match and item 5 matches or is not checked;
  any mismatch makes the round V-7's. Before the round is bound, the body has no
  `createRoundAuth` and so no `newRound` for item 3: on a round that has not
  ended, item 3 is shown as "not checked: it waits for the round's signed
  authorization" and the other items still run and decide the check; on an ended
  round it is a mismatch (A-2, as for checks 2 to 4; decided by the human,
  2026-11-21). A well-formed value `signing` refuses (a signature whose `v` is
  not 27, 28, 0, or 1, or whose `r` or `s` is out of range, that is 0 or not
  below the curve's order; a signature that recovers to the zero address; a
  notice with a lone surrogate) is a mismatch naming every refused field, never
  an exception. A malformed field (a signature of the wrong length, a hash or
  address not in lowercase hex) fails the body instead (V-10), as the errors
  table says. Check 9 depends neither on the kernel version (V-12a) nor on the
  round's shape (A-3), so it runs for every config round that carries a
  delegation, including one the page cannot recompute otherwise (V-8), and it
  does not wait for the round's end: the delegation is fixed at the start.

  **What the page shows** (V-6's list of checks, and its summary): a heading
  "Wallet link", the wallet's address in full (lowercase, as published), the
  statement "This wallet signed, for this round's key, the text below", the
  notice's text as text (never markup), its `noticeId` and whether it is
  `approved`, `pending`, or `retired` in this page's list (or "not in this
  page's list yet"), the expiry and `acceptedAt` as dates and times in the
  browser's locale and time zone (with the unix seconds beside them), and each
  item's comparison with "matches" or the two values. It says what the link
  means and does not: the wallet signed for the session's key; it does not show
  where the signature was made (any site can ask a wallet for one), and
  `acceptedAt` is the engine's statement. Links in it are text, as V-13 says. It
  reads the API's `key_delegation` check as it reads every check: validated and
  unused (The evidence). Built: the heading is check 9's title ("9. Wallet link:
  matches"), the text is a `<blockquote>` of one text node, each date is the
  browser's `Date.prototype.toLocaleString()` with "(<seconds> unix seconds)"
  beside it (the seconds alone for a value past the dates a `Date` holds), and
  the comparisons are, in order: `noticeHash` (the notice's keccak256 against
  the published one), `wallet` (recovered, lowercase, against the published
  one), `signature` (the canonical form against the published one), `actionKey`
  (`newRound`'s against the delegation's), "expiry after acceptedAt" (the two
  integers, `acceptedAt` labelled as given), and, for a listed notice,
  `noticeId` and `notice` (the list's against the published ones). A value
  `signing` refuses gives the note "A value was refused (...)" naming the
  refused field ("notice" or "signature"), or "Values were refused (notice,
  signature)" when both are, in item order. Check 9's texts, in English (its
  heading, the statement, the labels, the "not checked" lines of items 3 and 5,
  what the link means, and the rows V-13 lists for a delegation, in
  `apps/verify/src/messages.ts`), are **staging drafts** (decided by the human,
  2026-11-20): they are used on staging as written, and reviewed before
  production offers the delegation; the review may change them, never the
  notice, which is the backend's. The page reads no clock for check 9: the
  expiry is compared with `acceptedAt`, never with the time.

### The signed actions (V-23)

Issue #292; **items 1 to 10 built (item 8 over the closing rules the vendored
document states, item 10 over the engine's signed close statement), with open
questions** ([the section](./verify-page/the-signed-actions.md)). Check 10
authenticates the round's signed actions (`actions`, `transcriptHash`: their
order, their chain from the recomputed `T_0`, and their signatures, which must
recover to the action key the signed `newRound` names, under the registry pair
check 3 selected), derives the played path and the picks from them, and compares
the verify API's replay with that derivation, so the path check 7 recomputes the
losers for is the signed one and not the API's claim. It claims "the round's key
signed these actions", never "the player signed". It claims that the list is
complete only when the body carries the engine's signed close statement (the
verify API's `closeAuthorization`) and item 10 matched: the statement recovers
to the pinned runtime signer under the registry pair check 3 selected and its
`lastActionHash` is the last action's recomputed struct hash (32 zero bytes with
no action), so no later action was dropped; the statement's payout and
time-limit flag are compared with the payout check 7 recomputed and the body's
`closeReason`, its `resultHash` is shown as not checked, and a round with no
close authorization (a canceled round, an older body) keeps "completeness not
checked". It does not decide a round's status or payout; check 7 does, over the
signed path check 10 authenticates (#290, V-12 item 7: a round of more than one
step reaches V-6 when check 10 matches and check 7 recomputed its end). The
section holds the rules the documents settle, the six decisions of 2026-11-30
(OQ-SA1, 4, 7, 8, 10, and 12), what is asked of the backend, and fifteen open
questions with recommended answers (OQ-SA17 to OQ-SA21 are the close
authorization's).

### A signed-start book round (V-24)

Se-client-kit#320; **accepted from
[RFC-008](../rfcs/active/RFC-008-signed-start-for-book-rounds.md), section 6;
built** (slice 6): the body's `signedStart`, `receivedStarts`, and
`startRefusal` are read under the vendored verify API document
(`verify-signed-start.ts`, `round-evidence-start.ts`), and checks 5, 6, 7, and
the new check 11 use them with the configuration's `drawRegistryDomain` (V-3)
([How the page checks it](#how-the-page-checks-a-signed-start-book-round-built)).

- **V-24. The checks of a signed-start book round.** A book round (V-18) whose
  body carries `signedStart`, `receivedStarts`, or `startRefusal` (the document
  gives these to a signed-start book round only) is a signed-start book round.
  Its draw is verified from `signedStart`, the accepted start; the page:
  1. checks that the signed `round` is the round asked for, and the signed
     `currency` and `stake` equal the body's `bet.currency` and `bet.amount`
     (the reserved stake of a book round); checks the signature against
     `book.actionKey` under the configured (current) `drawRegistryDomain`
     (W-75), with W-21's canonical-signature rules. Two limits are stated, not
     hidden:
     - **The key's binding.** `book.actionKey` comes from the verify response
       alone. A book round carries no key delegation (V-10, V-22), and the
       `PlayerStart` fields do not include the action key, so no value the page
       holds independently binds the key to the player. The check shows that the
       key the response names signed the start, not that the key is the
       player's. <!-- TODO(RFC-008, human): decide whether a book round's action key must be bound to a value authenticated independently of the verify response, and its source; until decided the assurance is the limited one stated here. -->
     - **Earlier draw domains.** The page uses the configured (current)
       `drawRegistryDomain` only. Check 3 selects an earlier pair from the
       round's `domain` and `signer` alone, so it cannot tell apart earlier
       entries that differ only in `drawRegistryDomain`, and V-24 does not use
       an earlier entry's draw domain: a round signed under an earlier draw
       domain fails this check against the current
       one. <!-- TODO(RFC-008, human): select the draw domain of an earlier pair (deciding how entries that share a registry domain and signer are told apart) before the draw domain is first rotated. -->

     A book round has no key delegation, so V-24 has no delegation check and the
     page always reports the session binding as not verified: the public record
     has no session field for a book round and the page holds none
     independently;

  2. checks that the revealed `s` hashes to the round's commitment (V-19's
     check 5) and that the signed `secretHash` equals that commitment;
  3. checks the signed `cluster` against the configured Solana cluster's genesis
     hash (the page pins it in code, V-3), reads `blockhash(slot)` at
     `finalized` through V-12's check 6 quorum read, and compares it with the
     signed `blockhash`; it shows `slotSource` and labels the engine's fallback
     when it is `2`;
  4. recomputes the seed as
     `SHA-256("RFC021/seed/v1" ‖ roundId ‖ blockhash(slot) ‖ s ‖ clientSeed)`,
     with the 14-byte ASCII tag and the 32-byte registry round id, in place of
     V-19's check 7 formula, then replays the draw and the payout with the
     kernel's public vectors (V-19's check 8);
  5. for a draw, compares the recomputed `resultHash`,
     `keccak256(abi.encode(roundId, packageHash, drawnIndex, payoutAmount, startHash))`
     under the published contract's encodings, with `startHash` the EIP-712
     digest of `PlayerStart`, with the on-chain draw record when one is
     available; until then the on-chain check is pending, never failed.

  A void with a verifiable entry in `receivedStarts` may show that start's
  would-be payout, never a settled payout. The page shows the client seed and
  the slot when the body has them. Without a published start the page checks the
  secret's commitment and cannot replay the draw. A player holding a verified
  `StartReceived` receipt (W-80) may query the verify API with its `startHash`
  to see that the start was published (the document's `received_starts` check);
  that shows neither timely arrival nor acceptance. The registry record is
  written after the draw, asynchronously, and voids use the existing record
  path: confirmation gates neither the result, the payout, nor the next bet. It
  verifies the recorded draw, not whether the operator credited the payout; the
  Wrapper still shows the Snapshot's `formatted` payout. A round bound under the
  future-block mode keeps V-19's checks (legacy evidence).

#### How the page checks a signed-start book round (built)

Decided with the verify page's slice (the kit, 2026-12-02; the labels and texts
are PROVISIONAL, for the human's review, as check 9's were): V-19's numbering
stays. Checks 5, 6, and 7 are amended for a signed-start round, check 8 is
V-19's, and items 1 and 5 are a new **check 11, "Signed start"**, listed after
check 8 (`signed-start-check.ts`, `start-signature-check.ts`). A book round
bound under the future-block mode and a config round have no check 11 and are
checked exactly as before.

- **Check 5 (item 2)** is V-19's, plus `secretHash`: the signed `secretHash`
  against `commitment.roundSecretHash` (labelled `commitment.roundSecretHash`
  and `signedStart.secretHash`). For a signed-start round it also runs on a
  voided or refused round that reveals its secret (the engine reveals `s` on a
  void), so a round without a published start still has its secret's commitment
  checked; without the reveal it is not checked, as before.
- **Check 6 (item 3)** is V-12's quorum read (Solana's, RFC-007) of the signed
  `slot` on the configuration's `solana` source, never `entropy.block`.
  Compared: `signedStart.blockhash` with the value the quorum agreed on, and
  `cluster` (labelled "this page's pinned value" and `signedStart.cluster`) with
  the genesis hash the page pins for that source's cluster
  (`solana-clusters.ts`), as `bytes32`; `entropy.chainId`, when the body carries
  it, as V-19 says. A read that fails (too few answers, an endpoint without the
  slot yet, one that is unavailable, two values: a lone endpoint that disagrees
  never passes) is "could not be verified" with V-7's chain wording, never a
  mismatch; a configuration without a `solana` source fails the read (`config`)
  and adds no `cluster` comparison, so it stays "could not be verified". A
  signed cluster or blockhash that differs is a mismatch. A **skipped** signed
  slot is refused: V-12's rule reads a skipped slot as the next finalized
  block's value, but a signed start names a slot with a block (the engine
  refuses one without), so when the read took its value from a later block the
  check adds a failing `slot` comparison with the note "The signed slot was
  skipped: it has no block to sign."
- **Check 7 (item 4)** recomputes
  `SHA-256("RFC021/seed/v1" ‖ roundId ‖ blockValue ‖ s ‖ clientSeed)`
  (`bookSeedOf`, `kernel-v1.ts`, reached through the kernel's table), with
  `roundId` the registry `bytes32` of the round asked for, `blockValue` the
  value check 6 agreed on (never the signed one or the API's), `s` the revealed
  secret, and `clientSeed` the signed one, and compares it with `reveal.seed`;
  it replays `kernel/public/v1/book-seed`. Check 8 redraws from `reveal.seed`,
  which check 7 holds to the recomputed seed.
- **Check 11 (items 1 and 5)** compares, in order: `round` (the registry
  `bytes32` of the round asked for: its 16 UUID bytes, left-aligned), `currency`
  (`bet.currency` as ASCII `bytes32`), `stake` (`bet.amount`, base 10), `signer`
  (`book.actionKey` against the address the signature recovers to under
  `drawRegistryDomain`, with `signing`'s `playerStartHash` and its strict
  `recoverAddress`: W-21's canonical rules, so a high `s`, a `v` of 0 or 1, or
  the zero address is refused), and, for a drawn round whose body carries
  `book.resultHash`, `book.resultHash` against the recomputed `resultHash` (the
  five 32-byte words, `payoutAmount` a `uint128`; the drawn index and the payout
  are `book.drawn.index` and `payout`, which check 8 holds to the page's
  redraw). A value `signing` refuses (a `slotSource` other than 1 or 2, a stake
  above `uint128`, a non-canonical signature) is a mismatch with "A value was
  refused (<code>).". It shows `startHash`, the recomputed `resultHash`,
  `clientSeed`, `slot`, and `slotSource` (`2` labelled "the engine's fallback
  slot"), and, for a drawn round whose result binding was not compared (the body
  carries no `book.resultHash`, or the page cannot recompute the `resultHash`:
  no `payout`, a payout of 2^128 or more, or a signature `signing` refuses), the
  row `book.resultHash`: "not checked", so a "matches" never implies the result
  binding was compared. Its note says the session is not verified (a book round
  carries no `keyDelegation`, V-18, so V-22 never applies to it, and the page
  holds no session of its own) and, for a drawn round, that the on-chain draw
  record is pending: the page does not read the draw registry yet, so that
  comparison is never failed. A configuration without `drawRegistryDomain`
  cannot check the signature, and check 11 fails, as the shell signs no start
  without one (W-75).
- **Without `signedStart`**, checks 6, 7, and 11 are "not checked: The round
  carries no signed start, so this page cannot recompute its seed or redraw its
  row."; a `won` or `lost` round without one fails check 11 as missing (its
  start is published at its close).
- **The verdict** is V-20's, with check 11 counted as any other check: a drawn
  round reaches V-6 only when it matches.
- **Not shown** (room the RFC leaves): a void's would-be payout from
  `receivedStarts`, which is read and not shown, as `startRefusal` is; the page
  sends no `startHash`. An `earlierPins` entry's draw domain is not consulted
  (V-3b: the list covers check 3), so a round signed under an earlier draw
  domain fails check 11.
- **Known limit: a signed-start field on a config round.** `signedStart`,
  `receivedStarts`, or `startRefusal` on a body without `book` is read and kept
  but used by no check: a config round runs V-12's checks as before, and V-18
  does not refuse the combination (the document does not forbid it).
  <!-- TODO(human): should check 11 select an earlier pair's draw domain by `book.registry`, as check 3 selects by the round's domain? -->

  **Amended 2026-12-08 (RFC-009, ADR-015).** The open item above is closed for
  the `player-seed` rule set: the engine's commitment names the book round's
  key, and check 13 checks the player's start against it
  ([V-38](./verify-page/the-player-seed-rule-set.md)). Under that rule set every
  game, config and book, has the commitment, start, and receipt, and checks 12
  to 15 apply to all of them. Check 11 and this section are the `block` rule
  set's, for old rounds only; `drawRegistryDomain` stays the anchor for the old
  rounds' `StartIssued`.

### The player-seed rule set (V-36 to V-40)

[The player-seed rule set](./verify-page/the-player-seed-rule-set.md) holds the
link's evidence (V-36), the rule-set table (V-37), the checks of a `player-seed`
round, the evidence against the engine's data, and the record read (V-38 to
V-40), and decision D-11.

### What is built

`apps/verify` holds what the Status line lists: checks 1 to 4 and 6, the
configuration read, the page's states and view, and the verify API read, each
with its tests. Its kernel derivations of checks 5 and 7 for a config round of
any shape (check 7's status and payout for a one-step, two-option round only,
Coin Flip's shape) and their tests (VT-1b's kernel version part, VT-2 for checks
5 and 7, and VT-10's source check) are:

- **Keyed on the kernel version (V-12a).** The kernels the page implements are a
  map from kernel version to derivations; version 1 is the only entry. A check
  asked for any other version (another integer, a fraction, `NaN`) returns "not
  recomputable" with that version, and no hash is computed.
- **Check 5** takes the two commitments and the two reveals (`roundSecretHash`,
  `roundSecret`, `seedHash`, `seed`) and recomputes both commitments. **Check
  7** takes block N's hash, the round secret, the revealed seed, the status
  (`won`, `lost`, or `canceled`), the played path (each step's node `(n, k)`
  from `game.terms.nodes` and the replay's `losers`, the nodes being the signed
  path's when check 10's items 5 to 7 matched and `recomputed.steps[].node`
  otherwise), and the evidence its status and payout need: for a one-step,
  two-option round (`isOneStepTwoOptions`), the pick (the signed move's tile, or
  `recomputed.steps[0].option`), the bet, the payout terms, and the body's
  payout; for a round of another shape, when check 10's items 5 to 7 matched,
  the signed picks, the kind of the last signed action, the terms' nodes,
  `closeReason`, the bet, the payout terms, and the body's payout. It compares
  the seed and each step's losers (`step N losers`; `compareLosers` in
  `seed-outcome-check.ts`), and, for the one-step, two-option round's `won` and
  `lost`, the status that the pick gives and the payout that outcome gives
  (OQ-B9: `coinFlipSchedule` in `apps/verify/src/coin-flip-payout.ts`, kernel
  1's `coinFlipPayout`, over the signed `newRound`'s bet, which the body's `bet`
  must equal (`bet amount` and `bet currency`), and `game.terms`, written as
  V-6's amount text). For a round of another shape it compares the status and
  the payout over the signed path as V-12 item 7 states (#290: `stepsSchedule`
  in `apps/verify/src/steps-payout.ts`, kernel 1's `stepsPayout`, and
  `endOfSteps` in `steps-end.ts`, which reads the end from the signed actions),
  and, with no signed path or an end the sources do not cover, carries the note
  that the status and the payout are not recomputed and no `status` comparison
  (`STATUS_COMPARISON`, which the verdict reads, V-8). A `won` or `lost` Coin
  Flip round without its pick or its replayed losers (a replay that played no
  step included), or with a pick outside `[0, 2)`, fails that comparison (D-5),
  and its payout comparison with it. A `canceled` round's seed and losers are
  recomputed and returned; a step's losers are compared only when the replay
  names some, and it has no status to compare.
- Each check returns every comparison with the two values compared (the
  recomputed one and the evidence's, both as text: `0x` lowercase hex for a
  hash, base 10 for an index) and whether it matches, and every value it
  recomputed. A value the kernel cannot take, not `0x` lowercase hex or of the
  wrong length, is reported as refused, with the kernel's error name
  (`block-value-length`, `secret-length`, `seed-length`,
  `house-edge-out-of-range`, `max-multiplier-out-of-range`, `bet-out-of-range`,
  `payout-too-large`) or `not-hex`: a mismatch, never a result.
- ShuffleDraw is its own function, `shuffleDraw(label, seed, j, t, m)` in
  `apps/verify/src/steps-derive.ts`, with the vendored set's input checks and
  error names; `j` and `t` are `bigint` values from 0 to 2^256 − 1, and one
  outside that range is a caller's mistake (a `RangeError`, not a kernel error).
  StepsDerive draws through the same code with the label `steps-v1`.
- ShuffleDraw's rejection limit, `2^256 − (2^256 mod m)`, is its own small
  function with unit tests (`m` of 1 and of 2^32 give 2^256, `m` of 3 gives
  2^256 − 1, and a hash at or above the limit is rejected), since no vector
  exercises a rejection (D-7).
- Both checks assume the reveals are present; which reveals a round must carry
  (V-12, check 5) is the caller's (`verify-round.ts`): a `canceled` round with
  neither reveal shows checks 5 and 7 as "not checked", and any other ended
  round missing one fails both.
- **Book rounds** (V-18 to V-21, #156), with VT-11's unit tests
  (`book-body.test.ts`, `book-table.test.ts`, `book-terms.test.ts`,
  `book-checks.test.ts`, `book-verdict.test.ts`) and VT-4's
  (`render-book.test.ts`):
  - `verify-book.ts` validates `book`, `DrawnRow`, and `book.table`'s rows
    (V-21; the rows are kept as text) and builds the book round's evidence
    (`round-evidence.ts`'s `BookEvidence`: the book's fields, the table's rows,
    `game.packageHash`, `recomputed.draw` as `apiDraw`, `entropy.chainId`, and
    `reveal.seed`), and holds V-18's two predicates: `contradictsBook` (a body
    with `book` and `createRoundAuth`, `readyHash`, a signed action, or
    `game.terms`) and `hasNoRoundKind` (a body with neither `book` nor
    `game.terms`). `parseEvidence` in `verify-body.ts` refuses a body that
    either one holds for (V-18). Indexes, counts, and weights are `bigint`;
    `multiplierMilli` stays its base-10 text and is read as `bigint` where check
    8 compares it. `weighted-draw.ts` (WeightedDraw, and `bookDraw` over a
    table's rows) and `table-commitment.ts` (the leaves, the Merkle root,
    `entryCount`, `totalWeight`; hashing in blocks with a yield and an abort
    check between them) hold check 8's kernel code, reached through the kernel's
    table (`kernels.ts`); `book-draw-check.ts`'s `checkDraw` runs it (V-19).
    Their tests replay the vendored `weighted-draw`, `book-draw`, and
    `book-table-commitment` sets (`weighted-draw.test.ts`,
    `table-commitment.test.ts`), and `book-draw-check.test.ts` runs check 8
    through `verifyBookRound` over a page-written fixture (glue only, labelled
    so).
  - `verifyRound` hands a body with `book` to `verifyBookRound`
    (`book-checks.ts`), which runs V-19's checks and V-20's verdict:
    `bookVerdictOf`, and V-8's reason `book-payout`, now only for check 8 "not
    checked". Checks 5, 7, and 8 use the kernel's code through
    `book-fairness.ts` (`checkBookCommitments`, `checkSeed`, `checkBookDraw`);
    check 7 is titled "Seed" for a book round. A check that does not apply has
    its own status, `not-applicable` ("does not apply"), never shown or counted
    as passed. Check 5 needs `roundSecretHash` and `roundSecret` (and
    `reveal.seed` only when the body has a `seedHash`); check 7 needs
    `roundSecret` and `reveal.seed`; an ended round missing one fails that check
    with what is missing.
  - Check 8's two rows are labelled in the view as the verify API's
    (`recomputed.draw (the verify API's redraw)` and
    `book.drawn (the verify API's record)`), never as "recomputed" and
    "evidence" (a `Comparison` may carry its own `labels`).
  - The verdict's types and the parts both kinds of round share (the kernel
    check's result, the ended statuses, A-2's wait, the verdict of failed
    checks, and `isKnownKernel`) are in `round-report.ts`.
- **A signed-start book round** (V-24, RFC-008 slice 6), with VT-20's unit
  tests: `signed-start-check.ts` (V-24's predicate, item 2 in check 5, item 3 in
  check 6 over `block-check.ts`' `checkBlockAt`, the signed slot's quorum read),
  `start-signature-check.ts` (check 11, `resultHashOf`), `bookSeedOf` in
  `kernel-v1.ts` (check 7's book seed, through `book-fairness.ts`' `checkSeed`),
  and `verifyBookRound`'s wiring (`book-checks.ts`). Check 11's texts are in
  `messages.ts` (`start.*`, PROVISIONAL).
- VT-10's source check runs over `apps/verify` (D-6), HTML included; the
  `<meta>` policy's `worker-src 'none'` part is checked on the page's own HTML
  in the Wrapper's release test (`apps/wrapper/src/release-verify.test.ts`).
- **The build and release (V-15 to V-17).** `apps/verify` has a Vite build
  (`vite.config.ts`: base `/verify/`, `publicDir: false`, no env files, a
  production build only) of the page's `index.html` (one `#verify-root`, a
  `<noscript>` line for a player without JavaScript, a stylesheet link, a module
  script, no inline script or style, no policy of its own) and its entry
  `src/main.ts`, which calls `startVerifyPage`. The Wrapper's build depends on
  it and copies `apps/verify/dist/` into its output under `verify/`
  (`apps/wrapper/release-verify.ts`), adding the page's `<meta>` policy and SRI
  (`release-sri.ts`, shared with the Wrapper's page), listing its files in the
  integrity manifest, and holding them to the output allow-list with
  `verify/index.html` as the second HTML file. `headers.json` holds the page's
  headers under `/verify/*`, and `verifyContentSecurityPolicyFor`
  (`apps/wrapper/release-headers.ts`) fills their `{{verifyConnectOrigins}}`
  from a validated environment document. The size budget measures "verify
  output" and "verify page, gzip" apart from the Wrapper's
  (`tools/size-budget.ts`); their limits are 233472 bytes (output) and 74752
  bytes (gzip), raised temporarily to the whole KiB with at least 1 KiB over the
  measured sizes (232403 and 73340) by the TPO (PLAN decision 5) with the
  player-seeded start (RFC-009): checks 12 to 20 land before the chain reader is
  removed, and PR-5 lowers them again. Before: 204800 and 64512 bytes. The
  output limit was raised to 204800 by the TPO on 2026-12-02 with the signed
  start (RFC-008): the page embeds the vendored Snapshot schema, which gained
  the signed-start definitions. Before: 196608 bytes (192 KiB) and 64512 bytes,
  raised to those by the TPO on 2026-12-01 with the steps payout (#290), after
  checks 8, 10 and the book payout used the headroom (before that: 188416 and
  61440 bytes, raised by the human on 2026-11-20 for the Solana read, RFC-007
  slice 4, about 25 % over the 150909 and 48928 bytes measured that day; first
  set on 2026-10-20 at 150000 and 49152, about 25 % over the first build's
  119788 and 39199 bytes).

The page around them is built too:

- **The verify API read** (`verify-api.ts`, over `play-client`'s
  `getRoundVerification`: one attempt, no credential, the 15 s timeout, and its
  typed errors mapped to V-9 to V-11: a `ProblemError` or `ProtocolError` with
  status `404` is not found, any other is an API error, a `NetworkError` is
  unreachable, except one the caller aborted, which is `aborted`, neither V-10
  nor V-11). `readRound(roundId, signal?)` takes the read's `AbortSignal` and
  passes it to `play-client`'s `signal` request option; `play-client` already
  has that option (its request layer spec: "a request may carry the caller's
  abort signal", `specs/client-kit/the-play-client-request-layer.md`), so its
  API does not change. The port's answers are `found`, `not-found`, `error`,
  `unreachable`, and `aborted`) and **the body's validation** (`verify-body.ts`,
  with `verify-readers.ts`, `verify-amount.ts`, and `verify-new-round.ts`) are
  the only modules that fetch or parse the API's answer; everything past them
  works on the typed evidence (`round-evidence.ts`). They are built to the
  vendored verify API document
  ([The evidence](#the-evidence-from-the-verify-api-document)); the read is the
  the app's own validation of what `play-client` returns as `unknown` (A-1).
  Amounts (`betAmount`, `payout.value`) and `blockNumber` are read as `bigint`;
  a body that fails validation is an API error and none of it is used (V-10).
- **Checks 1 to 4** (`auth-checks.ts`) use `signing` and the configured trust
  anchors only; only check 3 reads `registryDomain`, `runtimeSigner`, and
  `earlierPins` (V-3b). Check 4 takes `created`, which no domain enters; a book
  round has no `createRoundAuth` and its check 3 does not apply; and the page
  shows a pin nowhere else. **Check 6** (`block-check.ts`) calls the quorum read
  of the round's source for every round, by the source's kind: `chain-read.ts`
  for `evm`, `chain-read-solana.ts` for `solana` (its calls in `solana-call.ts`,
  its readers in `solana-answers.ts`, its decoder in `base58.ts`).
- **The configuration** (`environment-config.ts`, `config-fields.ts`,
  `source-config.ts`, `solana-clusters.ts`, `pin-pairs.ts`, `load-config.ts`) is
  validated by the Wrapper's rules, spelled again here since the page cannot
  import the Wrapper; `tools/config-parity.test.ts` runs one shared set of
  documents through both validators and requires the same verdict (V-3, one
  schema), and holds the page and the Pages configuration tool to one rule for
  `earlierPins`, the field the Wrapper refuses (V-3b); the document's path is
  the Wrapper's, provisional like it.
- **The states** (`page-state.ts`): a controller with `fetch`, the timers, the
  address bar, and the offline flag injected, which shows exactly one state; a
  submit or a retry is followed by focus on the new heading, a direct load or
  back and forward never. A read that a newer one replaced is aborted through
  its `AbortController` (one per read, replaced by the next read and by the
  form), and its answer is dropped if it arrives anyway (a generation number):
  the `aborted` answer shows nothing and is not a state. The checks that follow
  a found round (V-12, the chain read) take the same signal
  (`verify(config, evidence, asked, signal)`, `verifyRound`, `checkBlock`, and
  `readBlockHashByQuorum`, each with an optional trailing `signal`): the
  caller's abort and the 15 s timer both end a request through one internal
  controller, and a call tells them apart by the caller's signal. A timeout is
  `undefined`, no answer, as before; an abort makes the call, the quorum read,
  and `verifyRound` reject with an `AbortError` (`verifyRound` checks the signal
  again after its recompute, so an abort that lands there rejects too), so no
  report exists for an aborted run and no endpoint is counted as silent or as
  disagreeing. The controller shows nothing for that rejection (the generation
  has moved), where any other rejection of the checks is an API error. A valid
  submit adds a history entry for `<verifyBaseUrl>/rounds/{roundId}` on the same
  origin, or loads that URL when `verifyBaseUrl` is on another one.
- **The verdict** (`verify-round.ts`): any failed check gives V-7 and lists
  every failed check (with check 6 when it could not be verified too); check 6
  alone gives V-7's chain wording; then V-8. For a round that has not ended
  (A-2), a check that fails only because the evidence lacks a value it will
  carry later (such as `readyHash`), and check 6 when its read failed as
  `too-few` or `no-block`, are "not checked: it waits for the round's end", not
  a mismatch; any other failure of check 6 still surfaces.
- **The view** (`render.ts`, `report-view.ts`, `view-parts.ts`, `dom.ts`,
  `messages.ts`, `styles.css`): built with DOM calls and text nodes only, no
  markup string and no inline style; one polite live region and one alert
  region, both present from the start; English text. `start-page.ts` wires it to
  the browser for the HTML to come.

### Accessibility (V-14)

- **V-14.** The page targets WCAG 2.2 level AA, as the Wrapper's own UI does
  (W-45 to W-48): every control works by keyboard alone with a visible focus
  indicator and no trap; the form field has a visible label and its error is
  tied to it (`aria-describedby`) and announced; a state change is announced
  through a polite live region, a failure (V-7, V-10, V-11, the configuration
  error) through `role="alert"`; focus moves to the new state's heading after
  the player submits the form or asks to try again, never on its own; match and
  mismatch carry text and an icon with a text alternative, never color alone;
  contrast at least 4.5:1, `prefers-reduced-motion` honored, 200 % zoom without
  loss, targets at least 24 by 24 CSS pixels. Hashes and addresses are shown in
  full, in a monospaced face, wrapped, each with a copy control. The page's
  language is English, the Wrapper's fallback language, in the first release (it
  has no session to take a language from).

### Build and release (V-15 to V-17)

- **V-15. The source** is a new private app, **`apps/verify`**
  (`@intraverse/se-client-verify`, D-2): plain TypeScript and Vite like the
  Wrapper, `publicDir: false`, no runtime dependency outside the kit's
  allow-list. It depends on `signing`, `contracts` (runtime entry), and
  `play-client` (the verify API read, A-1); it does not need `snapshot`, since
  the verify API's body embeds no Snapshot; and it **never depends on `shell`**
  or the `contracts` test-only entry; the import-direction lint refuses both. As
  a new workspace it passes the add-a-package checks, and the packages spec, the
  dependency direction in `AGENTS.md`, the import-direction lint and its test,
  and the architecture memory are updated in the pull request that adds it.
- **V-16. The release artifact.** The page ships **inside** the Wrapper's
  release artifact, under `verify/`, so one digest and one attestation cover
  both and the deploy side has nothing new to pull. The release build extends
  the Wrapper's rules to it: SRI on its `<script src>` and `<link href>`, its
  files in the integrity manifest, the same file-type allow-list (with
  `verify/index.html` as the second allowed HTML file), no symbolic link or
  stray file, and an entry in `headers.json` for `/verify/*` with its own policy
  ([Security](#security)). The release dry run builds it in both copies and the
  digests must match. Its bytes **do not count** toward the Wrapper's budget
  (D-3): the size budget gets two measurements of its own, "verify output"
  (every file under `verify/`, uncompressed) and "verify page, gzip"
  (`verify/index.html` and every `.js` and `.css` file under `verify/`, each
  gzipped at zlib's default level and summed), checked by
  `pnpm check:size-budget`, the release dry run, and the publish step, with the
  same rules as the Wrapper's (a missing measurement fails). Their limits
  (233472 and 74752 bytes) were raised, temporarily, to the whole KiB with at
  least 1 KiB over the measured sizes (232403 and 73340) by the TPO (PLAN
  decision 5) with the player-seeded start (RFC-009); before, 204800 and 64512
  bytes, raised by the TPO: the output limit to 204800 on 2026-12-02 with the
  signed start (RFC-008), the page embedding the vendored Snapshot schema that
  gained the signed-start definitions; before it, 196608 and 64512 bytes on
  2026-12-01 with the steps payout (#290), after checks 8, 10 and the book
  payout used the headroom: 192 KiB for the output, and the gzip limit scaled
  with it, 60 KiB to 63 KiB, rounded to a whole KiB. The budget is what keeps
  the page small enough to review and quick to load, so each raise is a recorded
  decision (D-3); the check stays strict. Before, 188416 and 61440 bytes were
  raised by the human on 2026-11-20 to make room for the Solana read (RFC-007
  slice 4), about 25 % over the 150909 and 48928 bytes measured that day, by
  D-3's rule; they were first set on 2026-10-20 (150000 and 49152 bytes) from
  the first build's measurement, about 25 % over it, as for the Wrapper
  ([Testing and CI](./client-kit/testing-and-ci.md)).
- **V-17. Same build for every environment.** Like the Wrapper, the page holds
  no environment value; it reads them from the configuration document (V-3).

## Errors and edge cases

| Situation                                                                                                                                                                                                       | Behavior                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| id with upper-case hex, or white space around it                                                                                                                                                                | normalized (V-4), then checked                                                               |
| id that is a UUID but not v7, or not canonical                                                                                                                                                                  | refused by the pattern (V-4); no request                                                     |
| unknown round                                                                                                                                                                                                   | not found (V-9)                                                                              |
| round not ended                                                                                                                                                                                                 | not recomputable (V-8), with "check again"                                                   |
| unknown `kernelVersion`                                                                                                                                                                                         | not recomputable (V-8), no derivation run                                                    |
| `canceled` without reveals                                                                                                                                                                                      | checks 5 and 7 "not checked" (V-13)                                                          |
| `won` or `lost` without a reveal                                                                                                                                                                                | check 5 fails: mismatch (V-7)                                                                |
| RPC endpoints disagree, or too few answer                                                                                                                                                                       | check 6 fails: could not verify the chain (V-7)                                              |
| `blockValue` differs from the chain's hash                                                                                                                                                                      | check 6 fails: mismatch (V-7)                                                                |
| a Solana slot N skipped                                                                                                                                                                                         | check 6 reads the first finalized block after it (V-12)                                      |
| a Solana endpoint with a ledger gap at slot N                                                                                                                                                                   | check 6 fails: could not verify the chain (`ledger-gap`, V-7)                                |
| a Solana round older than a provider's history                                                                                                                                                                  | check 6 fails: could not verify the chain (V-7), "check again"                               |
| body that fails validation                                                                                                                                                                                      | API error (V-10); nothing of it is shown as fact                                             |
| a source the configuration does not list                                                                                                                                                                        | check 2 fails: mismatch (V-7)                                                                |
| a `createRoundAuth` signature that recovers to another signer or to the zero address, or whose `v` is not 27, 28, 0, or 1, or with a high `s` or an out-of-range `r`                                            | check 3 fails: mismatch (V-7), never V-10                                                    |
| a round's domain and signer that are no configured pair, or mix two (V-3b)                                                                                                                                      | check 3 fails: mismatch (V-7), against the current pair                                      |
| a listed earlier pair whose signature recovers to another signer (V-3b)                                                                                                                                         | check 3 fails: mismatch (V-7), under that pair                                               |
| signature of the wrong length, or not lowercase hex                                                                                                                                                             | body fails validation: API error (V-10)                                                      |
| configuration document not fetched or not read                                                                                                                                                                  | configuration error with "try again" (V-3)                                                   |
| invalid configuration document                                                                                                                                                                                  | configuration error, no control; no request (V-3)                                            |
| offline, or a request blocked by the policy                                                                                                                                                                     | API unreachable (V-11)                                                                       |
| a read replaced by a newer one (submit, retry, back, forward, the form)                                                                                                                                         | the older API and chain requests are aborted; nothing of it shows                            |
| two checks fail                                                                                                                                                                                                 | every failed check is listed (V-7)                                                           |
| a book round that ended, every check passing, check 8 included                                                                                                                                                  | V-6: the payout and the label are check 8's (OQ-B12)                                         |
| a book round that ended whose body carries no table, every check it can run passing                                                                                                                             | V-8's book reason: the payout and the won or lost result are not recomputed (V-20)           |
| a book round whose payout is one base unit off, whose label is `won` at multiplier 0 or `lost` above it, or whose bet is not a whole number of base bets                                                        | check 8 fails: mismatch (V-7)                                                                |
| a config round of more than one step, every check passing, whose signed actions end it in a way the sources cover (a losing pick, a last pick, a cash-out, a time limit after a surviving pick)                 | V-6: the status and the payout are check 7's (V-12 item 7, #290)                             |
| the same, whose end they do not cover (a cash-out with no survived pick, a time limit with another closing action, a list that stops at a surviving pick with no time limit)                                    | V-8's `payout-not-recomputed`: the status and the payout are not recomputed (OQ-SP2, OQ-SP3) |
| a config round of more than one step whose payout is one base unit off, whose status is `won` after a losing pick or `lost` after a cash-out, whose payout is above the cap, or whose bet is not the signed one | check 7 fails: mismatch (V-7)                                                                |
| `book` with `createRoundAuth`, `readyHash`, signed actions, or `game.terms`                                                                                                                                     | body fails validation: API error (V-10, V-18)                                                |
| neither `book` nor `game.terms`                                                                                                                                                                                 | body fails validation: API error (V-10, V-18)                                                |
| a config round with `game.terms.maxMultiplierMilli` below 1                                                                                                                                                     | body fails validation: API error (V-10, V-21)                                                |
| a book round without `drawn` or the table fields                                                                                                                                                                | read; shown as "not reported" (V-21)                                                         |
| `book.drawn` differs from `recomputed.draw`                                                                                                                                                                     | check 8 fails: mismatch (V-7)                                                                |
| a table row whose `multiplierMilli` is not a multiple of 10                                                                                                                                                     | check 8 fails: mismatch (V-19)                                                               |
| `book.table` absent (more than 250,000 rows)                                                                                                                                                                    | check 8 not checked (V-19)                                                                   |
| a field the document does not define, at any level, or an unknown check name                                                                                                                                    | body fails validation: API error (V-10)                                                      |
| `keyDelegation` on a book round, or malformed                                                                                                                                                                   | body fails validation: API error (V-10, V-22)                                                |
| a delegation that does not recompute, or not canonical (V-22)                                                                                                                                                   | check 9 fails: mismatch (V-7)                                                                |
| a delegation signature `signing` refuses (`v`, `r`, `s`, zero address)                                                                                                                                          | check 9 fails: mismatch naming it (V-22), not V-10                                           |
| a delegation whose notice is not in this page's list                                                                                                                                                            | check 9's item 5 "not checked"; never V-7 (V-22)                                             |
| a book round whose `entropy.chainId` is not the configured one                                                                                                                                                  | check 6 fails: mismatch (V-7)                                                                |

## Security

- **The page recomputes; it does not trust the API's verdict.** If the API
  returns a verdict field, the page does not show it as the result; the result
  is the page's own checks. The trust anchors are the environment
  configuration's pinned values, as for the Wrapper (OQ-7), and the earlier
  pairs the same document lists (V-3b); nothing in an answer adds to them.
- **No credential.** The page holds no key, no play token, and no launch code,
  and it touches none: it never imports `shell` and never reads the Wrapper's
  session. The round id is public.
- **It shares the Wrapper's origin** where it is served there (preview; on
  staging it is on its own site, V-1, and the rules below hold all the same).
  The page is served under `/verify/` on the Wrapper's origin, so it shares that
  origin's Web Locks (the shell's W-14 signing lock), BroadcastChannel, and
  storage with the code that holds the key, and a script injection on the page
  is a script injection on that origin. So the page is part of that origin's
  trusted code: it is held to the same review and supply-chain bar as the
  Wrapper (reviewed source, the dependency allow-list, SRI, the reproducible
  build). It MUST NOT use `navigator.locks`, `BroadcastChannel`, any storage
  (`localStorage`, `sessionStorage`, IndexedDB, the Cache API, cookies), or
  workers (dedicated, shared, or service); a source check enforces it (VT-10).
- **Policy as strict as the Wrapper's.** A `<meta>` policy with the
  environment-independent part
  (`script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'; require-trusted-types-for 'script'; trusted-types 'none'`),
  and, in `headers.json`, `default-src 'none'`, `'self'` for scripts, styles,
  images, and fonts, `connect-src 'self' {{verifyConnectOrigins}}` (the origins
  of `verifyApiBaseUrl` and of the configured RPC endpoints),
  `frame-src 'none'`, and `frame-ancestors 'none'` (the page is not embedded),
  with the Wrapper's `Referrer-Policy: no-referrer`,
  `X-Content-Type-Options: nosniff`, `Permissions-Policy`, and
  `Strict-Transport-Security`, and its own
  `Cross-Origin-Opener-Policy: same-origin` (it opens no window). The form is
  handled by script, so `form-action 'none'` holds. No inline script or style;
  SRI on every script and stylesheet (V-16).
- **No third-party call, no persistence, no telemetry.** The page calls only the
  configuration document, the verify API, and the configured RPC endpoints. It
  writes nothing to `localStorage`, `sessionStorage`, IndexedDB, or cookies; the
  round id lives only in the URL. It emits no log, metric, or event.
- **Untrusted input.** The API's body is untrusted until validated (V-10), and
  every value from it is rendered as text, never as markup (Trusted Types is
  required). Links in it are not followed (V-13).
- **Text from the network is escaped for display.** Every string the page shows
  from the verify API (a notice, a signed action's text, `book.mode`, a check's
  detail, a note, a comparison's value) is a text node, and each Unicode control
  (Cc) and format (Cf) character in it, the bidirectional controls and the
  zero-width ones included, is written as `[U+XXXX]` (`display-text.ts`'s
  `visibleText`), so it cannot reorder or hide what is shown or fake a line. A
  line feed is kept only in the key delegation's notice, which is shown with its
  lines (V-22); every other control still escapes.
- **The signed actions are public values.** Check 10 (V-23) holds no key and
  signs nothing: it recovers signatures with `signing`, says "the round's key
  signed these actions", never "the player signed", and says the list is
  complete only when the engine's signed close statement names its last action,
  and a signed text is rendered as text.

## Observability

None: the page emits no log, metric, or event. A failure is shown to the reader,
never reported anywhere.

## Test plan

| Row          | Level               | What it proves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------ | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VT-1         | unit                | the round id: normalization, the schema's pattern (v7 only, canonical), the path parser for `/rounds/{id}` (empty, extra segments, encoded characters), and the URL the Wrapper builds (W-39); `verifyApiBaseUrl`'s rule, and the Wrapper's schema accepting it; V-3a in both validators: the page's own origin accepted, another host, scheme, or port refused (`environment-config.test.ts` of each app, and the shared documents of `tools/config-parity.test.ts`), and the verify page's policy built only from a same-origin value (`release.test.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| VT-1a        | unit                | the chain read (check 6): a quorum that agrees passes; another chain id, too few answering, a timeout, an endpoint with a chain id but no block, and two hashes fail in W-26b's order, and a refused configuration (`config`) asks nothing; `fetch` is called unbound; `blockValue` present and equal, present and different, absent; the one-endpoint degraded indicator                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| VT-1b        | unit                | the kernel version (V-12a): kernel 1 runs the derivations, an unknown one shows V-8 and runs none; a `canceled` round without reveals shows checks 5 and 7 as "not checked"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| VT-2         | unit                | each check of V-12 against the vendored vectors, each with a passing case and a case per failure: checks 1 to 4 against `created`, `ready`, and the `signature/` Snapshot vectors' `randomnessTarget` and signature verdicts; checks 5 and 7 (SHA-256, the seed, StepsDerive, Coin Flip's outcome) against the fairness kernel's public vectors (the SuperEngine fairness kernel, kernelVersion 1: `kernel/public/v1/seed`, `kernel/public/v1/shuffle-draw`, `kernel/public/v1/steps-derive`, and `kernel/public/v1/derive`, read through the `contracts` test-only entry as `kernelVectors.v1`), and `roundSecretHash` against `kernel/public/v1/round-secret-hash`, its `secret-length` refusals included; check 7's payout against all of `kernel/public/v1/coin-flip-payout`, with a refused term or bet a mismatch and the payout following the recomputed outcome (OQ-B9; `coin-flip-payout.test.ts`, `outcome-payout.test.ts`); checks 5 and 7 of a config round of any shape through the page's own code (`fairness-run-steps.test.ts`: every vector of `kernel/public/v1/derive` replayed as the played path of a round, the seven under the reference seed through `recomputeFairness` with that seed's reveals and the two other seeds through `compareLosers`; a Cash or Crash `[3, 3, 4]` round built from `derive/board-3-3-4`, labelled as glue written by this page, that never reads "matches" without signed actions, with a tampered loser naming check 7; and check 7's steps payout, VT-19)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| VT-3         | unit                | the body's validation: a body that fails the page's validation (The evidence, from the verify API document) is an API error, never a partial result; amounts read as `bigint`; since S7 a field the document does not define fails the body at any level (a top-level `verified` included), and the API's `checks` are validated and unused: a `key_delegation` check is read under each of its three results, while such a check with an unknown result or none, or a check name outside the document's list, fails the body (`verify-body.test.ts`, `verify-body-invalid.test.ts`, `verify-body-closed.test.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| VT-3a        | unit                | the abort of a read: the verify API port sends the read's signal, ends the request when it aborts, and answers `aborted` (neither V-10 nor V-11); the controller aborts the earlier read when a newer one starts or the form replaces it, shows nothing for an `aborted` answer, and drops a late answer of a replaced read; it is passed to `fetch` as a signal that is not aborted for the read that stands; the same signal reaches the checks of a found round (`verify`, `verifyRound`, `checkBlock`, the chain read): a newer read or the form ends the chain requests in flight, an aborted run shows nothing and is neither a failed check nor an `api-error`, an aborted chain call is not counted as an endpoint that disagreed or did not answer (it rejects with an `AbortError`, not `too-few` or `hash-mismatch`), a call is not sent when the signal is already aborted, an abort during the recompute of checks 5 and 7 rejects too, the caller's signal keeps no listener after a call resolves, fails, times out, or aborts, and a timeout stays "no answer"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| VT-4         | component (jsdom)   | every state V-4 to V-11 (V-6's payout shown as recomputed, V-8's voided, refused, and book reasons included, the book reason with the result and payout labeled as the API's, a `won` or `lost` book round at V-6 with its payout labelled as the game's full payout) and the configuration error renders its heading, text, and control, with no inline style; values from the body render as text. jsdom component tests; the axe scan is in the browser rows (VT-7), as for the Wrapper                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| VT-5         | e2e, browser        | against the e2e fake of the verify API: paste a round id and see it matched; open a round's URL directly; a tampered field gives a mismatch naming the check; not found; an API error; the API unreachable (the route aborted); a round not yet ended; a round of a kernel version the page does not know (V-8); a book round's `won` and `lost` (V-20, #156) reach V-8's book reason, never V-10, and a tampered copy names check 5, 6, 7, or 8 (built: `verify-page-book.spec.ts`); with the vendored one-row table (`book-table-commitment/one-row`) the lost book round reaches V-6 and a payout one base unit off or the label `won` at multiplier 0 names check 8 (#291); the backend's recorded `won` and `lost` rounds match with checks 5 and 7 recomputed (the payout included, shown without "not checked"), and a tampered copy of each (its loser, its payout, its round secret) names check 5 or 7; a round of another shape than one step of two options, closed by the vendored signed cancel, carries no reveal (the canned round of one step with three options), so check 7 is not checked and it reaches V-8's `payout-not-recomputed` reason (A-3, #290)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| VT-6         | e2e, browser        | from the Wrapper: after a round ends, the verify link opens `<verifyBaseUrl>/rounds/{roundId}` in a new page and that page reaches V-6; after a book round ends (T-24's round, #156), the link's page reaches V-8's book reason, never V-10. Built: `verify-link.spec.ts` (a win, and T-24's round won; the configuration points `verifyBaseUrl` at the Wrapper's origin plus `/verify`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| VT-7         | e2e + audit         | accessibility (V-14): axe on every state, keyboard-only use of the form and the retry, focus after a submit, live regions, 200 % zoom. Built: `verify-page-accessibility.spec.ts` (axe in 15 cases), `verify-page-book.spec.ts` (axe on V-8's book reason) and `verify-page-keyboard.spec.ts` (keyboard, focus, live regions, indicator, zoom)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| VT-8         | e2e + build check   | the policy and SRI: the page loads with the `headers.json` policy and no violation, every script and stylesheet carries `integrity`, and no request leaves the configured origins. Built: `verify-page-policy.spec.ts` against the built bundle's own `headers.json` (see the e2e section)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| VT-9         | release dry run     | the page is inside the artifact under `verify/`, two builds give one digest, and its two size measurements are reported and held to their own limits (D-3), apart from the Wrapper's                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| VT-11        | unit                | book rounds (V-18 to V-21, #156; built: `book-body.test.ts`, `book-table.test.ts`, `book-terms.test.ts`, `book-checks.test.ts`, `book-draw-check.test.ts`, `book-verdict.test.ts`, `weighted-draw.test.ts`, `table-commitment.test.ts`, and the book patterns in `tools/verify-api-patterns.test.ts`): a body with `book` is a book round and one with `book` and `createRoundAuth`, `readyHash`, signed actions, or `game.terms` (the empty terms with zeros included) is an API error, as is one with neither `book` nor `game.terms`, or a config round whose `maxMultiplierMilli` is 0; each book field's validation (V-21), a present and malformed one failing the body, an absent one not, `int64` values above 2^53 − 1 failing, and `index`, `entryCount`, and `totalWeight` a `bigint`, and `multiplierMilli` kept as base-10 text, read as `bigint` only where compared (check 8) or formatted (V-20); `multiplierMilli` and `totalWeight` capped at 78 digits; checks 2 to 4 "do not apply" and never counted as passed; check 5 (`roundSecretHash`, against `kernel/public/v1/round-secret-hash`, and `seedHash` only when present) and check 7's seed against `kernel/public/v1/seed`; check 6 with an unlisted source and with another `entropy.chainId`; check 8 "not checked" with its reason, its agreement with `recomputed.draw` leaving it so, and a disagreement failing it; the verdicts of V-20 (not ended, voided, refused, unknown kernel, `won` and `lost` at V-6 when check 8 matched and at V-8's book reason when it is not checked, `canceled` at V-6); check 8's payout and label (#291) over all of `kernel/public/v1/book-draw`'s payouts and payout errors (`weighted-draw.test.ts`) and through `verifyBookRound` (`book-draw-check.test.ts`): a payout one base unit off, `won` at multiplier 0, `lost` above 0, a payout that floors to 0 still `won`, a bet not divisible by the cost refused, a bet beyond 2^64 and beyond 2^128 − 1, a fractional cost, a missing `payout` or `book.cost`; the result and payout labeled as the API's                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| VT-12        | unit + e2e          | `earlierPins` (V-3b): check 3 under the current pair and each earlier pair, the same verdict, the detail naming the pair; a validly signed mix of two pairs in both directions, a pair not listed, an empty or absent list, and a listed pair whose signature recovers to another signer all fail, with no trust from the answer's own domain and signer; address case (`auth-checks-earlier-pins.test.ts`, `render-earlier-pins.test.ts`), each with the round's verdict (`verify-round-earlier-pins.test.ts`: the same verdict under an earlier pair, and a mismatch naming check 3 for a mix and for a listed pair recovering to another signer); in a browser, from the configuration document to the rendered check (`verify-page-earlier-pins.spec.ts`: "a round under a listed earlier pair matches, and check 3 names the pair", "a round whose pair is not listed does not match"); the page's validator (`environment-config-earlier-pins.test.ts`); the Pages tool writing the list to the verifier's document only and refusing a malformed entry, the current pair, and a repeat (`pages-config-earlier-pins.test.ts`); the page and the tool judging alike, and the Wrapper refusing the field (`tools/config-parity.test.ts`). No backend vectors: the vector's own pair plays the earlier one                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| VT-13        | unit                | base58 (RFC-007 section 5; built: `base58.test.ts`): every vector of RFC-007's table (the three genesis hashes, 32 zero bytes, `…1112`, 32 bytes of `ff`) decoded to its bytes, the 33-byte and 31-byte texts refused by their decoded length, and the refusals without arithmetic: the empty string, 31 and 45 characters, each of `0`, `O`, `I`, `l`, `+`, `/`, a space, and a non-ASCII character in an otherwise valid text, and a value that is not a string; it never throws                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| VT-14        | unit                | the Solana chain read (check 6, RFC-007 section 4; built: `chain-read-solana.test.ts`, `chain-read-solana-value.test.ts`, `chain-read-solana-time.test.ts`, `solana-call.test.ts`, `block-check-solana-read.test.ts`, `block-check-solana-rounds.test.ts`; slice 1's `block-check-solana.test.ts` now holds that an endpoint which does not answer the Solana calls gives no value) against a fake endpoint set and a manual clock (`fixtures/solana-rpc.ts`), with synthetic answers, and the vendored `entropy/v1/solana` reads (a produced slot, -32007, -32009, and a ledger gap; `chain-read-solana-vectors.test.ts`) replayed through the read with the calls the vector records, in order (no vendored read holds a non-32-byte hash, -32004, or a seed, so those stay synthetic): the calls and their exact options, at once, and nothing else; a refused configuration or slot asks nothing; a block at N; N skipped by -32007 and by -32009, with `getBlocksWithLimit` and `getBlock(M)`, the value `M`'s, shown with the skipped slot; a ledger gap by `parentSlot ≥ N`, by `M ≤ N`, and by -32007 or -32009 from `getBlock(M)`; an empty or malformed `getBlocksWithLimit`; -32001, -32004, -32014, and -32019 at N and at M (not available, shown as "this provider does not serve slot N"); a `blockhash` of 31 and 33 bytes, a `previousBlockhash` that is not 32 bytes, a null or missing `blockTime`, a `parentSlot` at or after N; another genesis hash; the failure order (one case per failure, a ledger gap shown even with too few values); two endpoints that disagree on the skip; with three endpoints and a quorum of 2, a fully silent third endpoint (or one with a ledger gap and no genesis hash) not counted as `no-block`, and a third with a value but no genesis hash failing as `no-chain-id`; each failure's Solana note and display detail ("another cluster", the ledger gap, "no answer", the not-served slot, the other value); `entropy.value` equal, different, and absent (absent: "block value (chain)" and its note); a round not ended (`too-few` waits, `ledger-gap` surfaces); an ended round past a provider's history is could not be verified with V-7's chain wording; a timeout at each of the skip path's three calls (each ends the endpoint's answer, no later call starts) and the 45 s worst case; a timeout aborts that call's signal only; the abort during the skip path; no listener left on the caller's signal; the requests' options (no credentials, cache, referrer, or redirect; only an HTTP 200 JSON-RPC 2.0 answer; an error's code kept, never its message; `fetch` called unbound); with an `evm` and a `solana` source in one document, a round of each reads only its own source's endpoints with its own kind's calls; a Solana book round's decoded value through check 7's seed to V-8's book reason, at N and with N skipped; the EVM read's existing tests (VT-1a, VT-3a) unchanged |
| VT-15        | e2e, browser        | the verify page against the e2e fake Solana RPC and the fake verify API (RFC-007; `verify-page-solana.spec.ts`, the harness's `verify-solana-page.ts`): a Solana book round (the vendored book round with its entropy on `solana`, cluster 101, the slot and value of the vendored read, and its seed computed by the harness from that value and the round's secret, so checks 5 to 7 hold) reaches V-8's book reason, with the `getGenesisHash` and `getBlock` calls only; the same with N skipped by -32007 and by -32009 (the value the next block's, the page showing the skipped slot and the block it came from); an endpoint answering -32001 makes check 6 "could not be verified" with V-7's chain wording and the "this provider does not serve slot N" detail; another cluster's genesis hash and a ledger gap on one endpoint are shown as check 6 failures; on one document with an `evm` and a `solana` source, a round of each verifies against its own fake endpoints; under the release bundle's `headers.json` policy the page's `connect-src` holds the page's own origin and the fake endpoints' origins only, with no violation; the Solana book reason passes the axe scan. The vendored reads' own -32004 and non-32-byte cases do not exist, so they are VT-14's synthetic ones                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| VT-16        | unit + component    | the key delegation (V-22, slice S7 of #220; built: `key-delegation-check.test.ts` (the items, the refusals, and the list), `key-delegation-check-zero-address.test.ts` (a signature that recovers to the zero address), `key-delegation-vectors.test.ts` (the `key-delegation/v1` vectors replayed, each refused one failing on the comparisons it names), `verify-round-delegation.test.ts` (check 9 in the run and the verdict), `verify-body.test.ts`, `verify-body-closed.test.ts`, and `verify-body-maximal.test.ts` (the reading), `render-delegation.test.ts` (the display), the patterns and check names in `tools/verify-api-patterns.test.ts` and each reader's fields against the document's `properties` in `tools/verify-api-fields.test.ts`, and in a browser `verify-page-key-delegation.spec.ts` (V-6 and V-7 with check 9, each with an axe audit)): the vendored `valid/coinflip-active-key-delegation` vector's object, mapped into a body, passes items 1 to 5 (`en-draft-1`, `pending` in the list); each item fails alone (a changed byte of `notice`, `noticeHash`, `actionKey` against `newRound`, `sessionId`, `expiry`, `wallet`, or `signature`; the signature in its high-`s` or `v` 0 form, which recovers but is not the published canonical form; `expiry` equal to `acceptedAt`; a `noticeId` other than the list's); a notice not in the list with a good hash and signature passes with item 5 "not checked", never V-7; a notice the list holds as `retired` (a test list) still verifies; a round without `keyDelegation` has no check 9; check 9 does not wait for a round not ended, runs for a round of another shape, and waits only for item 3 on a round not bound yet; a body with both `book` and `keyDelegation`, any other unknown field at any level, or a check `name` outside the document's list fails the body (V-10), while `keyDelegation` and `key_delegation` are accepted, and a body with every optional field the document defines is read; a value `signing` refuses is a mismatch whose note names every refused field; the display (the wallet, the notice as text, its status, the dates beside their seconds, each item's comparison) in V-6 and V-7, and an axe audit; the configuration validator judging `signingPageOrigin` and `acceptPendingNotices` as the Wrapper's does (T-46)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| VT-17        | unit + e2e          | the signed actions (V-23, #292; items 1 to 10 built: `signed-actions-check.test.ts`, `signed-actions-limits.test.ts`, `signed-closing.test.ts`, `signed-close-authorization.test.ts`, `signed-close-vectors.test.ts`, `recorded-steps-check10.test.ts`, `signed-grammar.test.ts`, `signed-path.test.ts`, `signed-replay.test.ts`, `fairness-run-signed-path.test.ts`, `verify-round-actions.test.ts`, `verify-verdict-actions.test.ts`, `render-actions.test.ts`, `render-close-authorization.test.ts`, `render-verdict-actions.test.ts`, and the rows of `verify-page-recorded.spec.ts` and `verify-page-actions.spec.ts`; [the section's test plan](./verify-page/the-signed-actions.md#test-plan-vt-17)): items 1 to 10 of check 10 (item 10 over the six vendored `closeRound` rounds, the recorded steps bodies' close statements, and ephemeral keys for its negatives) against the vendored signing vectors, page-written lists on the vendored `derive` terms, and the recorded Coin Flip rounds, a case per failure, check 7 reading the signed path, the verdict and V-8's `actions-not-checked`, and the browser rows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| VT-18        | unit + component    | the audit hardening: check 7's bet against the signed `newRound` (V-12 item 7; `fairness-run-bet.test.ts`, `outcome-payout.test.ts`: a dishonest bet with its payout, another currency, and no signed authorization fail closed), the qualified "matches" (V-6a, a canceled book round's; `book-verdict.test.ts`, `render-qualified.test.ts`), the EVM read's request options, status, and size cap (`chain-read.test.ts`, `solana-call.test.ts`), the provider origin rule and loopback in `local` only (V-3c; `environment-config-loopback.test.ts`), and the escaping of text from the network (`display-text.test.ts`, `render-qualified.test.ts`, `render-delegation.test.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| VT-19        | unit + e2e          | the steps payout (V-12 item 7, #290): all 16 vectors of `kernel/public/v1/steps-payout` replayed with their own values (`steps-payout-vectors.test.ts`: every step's node, `multiplierMilli`, payout, and `rtp`; the page's own domain refusals); the end the signed actions give (`steps-end.test.ts`: a losing pick, a last pick, a cash-out, the time limit at the bet and below it, and each end the sources do not cover); check 7 over the page-written `[3, 3, 4]` rounds (`steps-outcome-check.test.ts`, `steps-outcome-tamper.test.ts`, `steps-outcome-uncovered.test.ts`: the status, the signed bet, the payout, and the tampers: a payout one base unit off, `won` with a losing pick, `lost` with a cash-out, a payout above the cap, another bet, a missing payout); the five recorded bodies `verify/v1/<case>` through the page's own check functions with checks 2 and 6 as stand-ins, each reaching "matches" with a tampered copy naming check 7 (`recorded-steps-payout.test.ts`); the verdict in those tests, and the display (`render-steps.test.ts`: V-6 with the full-payout label, V-8's text for a steps round); e2e (`verify-page-actions.spec.ts`): the canned round of one step with three options, closed by the vendored cancel, carries no reveal, so check 7 is not checked and it reaches V-8's `payout-not-recomputed` with the signed path. There is no e2e row of a multi-step round with signed picks: the e2e suite holds no signing code (VT-17)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| VT-20        | unit                | a signed-start book round (V-24; built: `signed-start-vectors.test.ts`, `signed-start-checks.test.ts`, over the page-written fixture `fixtures/signed-start-round.ts`, a start signed by an ephemeral key, OQ-SA15): `kernel/public/v1/book-seed` replayed through `bookSeedOf`, with its `block-value-length` and `secret-length` refusals; the `player-start/v1` vector read from a verify body through check 11 (its round, currency, stake, signer, `startHash`, and `resultHash`, `slotSource` 2 labelled the engine's fallback) and its seed equal to the book-seed set's first; end to end through `verifyRound` and the Solana fake, every check matching and V-6; a start field signed otherwise than the round used fails only its check (`round`, `currency`, `stake`: 11; `secretHash`: 5; `cluster`, `blockhash`: 6; `clientSeed`: 7), as do another `book.actionKey`, another draw domain, a configuration without one, a non-canonical signature (refused, never thrown), and another `book.resultHash` (11); without `book.resultHash` nothing is compared and the on-chain record stays pending; the signed slot's quorum read with a lone endpoint disagreeing, one without the slot yet, and one unavailable is "could not be verified" (V-7's chain wording), never a mismatch, and check 7 waits for it; a signed slot whose block is not the signed blockhash fails checks 6 and 7, a skipped signed slot fails check 6 with its note, and no pinned Solana source leaves check 6 "could not be verified" with no comparison (`signed-start-refusals.test.ts`, which also holds `slotSource` 0 and 3, a high-`s` signature (refused and shown), a signature of the wrong length and a start beside a `keyDelegation` (the body refused, V-10 and V-18), and a body without `entropy` (check 5 missing)); a drawn round without `book.resultHash` shows that row as "not checked"; a void without a start (`START_TIMEOUT`) checks its secret's commitment and nothing else; a drawn round without a start fails check 11; a book round without the signed-start fields has no check 11                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| VT-21        | e2e, browser        | a signed-start book round in a browser (V-24, RFC-008; `verify-page-signed-start.spec.ts`, the fake verify API's `verify-signed-start-rounds.ts`, tested in `fake-verify-book-rounds.spec.ts`), with the fake Solana RPC and the configuration pinning the `player-start/v1` vector's `drawRegistryDomain`: the vector's start as `signedStart` and `receivedStarts`, its seed by `kernel/public/v1/book-seed`'s formula (the harness's own SHA-256): check 11 matches (round, currency, stake, signer, `resultHash`), check 5 matches, and the client seed and `startHash` are shown; a tampered signed stake or `book.actionKey` fails check 11 and the round does not match. The vector's slot (2^63 + 1) is beyond the chain read, so check 6 is "could not be verified" and check 7 "not checked" here; they are VT-20's and VT-15's, and the verdict is "could not be verified against the chain". Chromium run; Firefox and WebKit in CI, where `page.clock` may differ                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| VT-10        | unit (source check) | `apps/verify`'s sources never reference `navigator.locks`, `BroadcastChannel`, `localStorage`, `sessionStorage`, `indexedDB`, `caches`, `document.cookie`, `Worker`, `SharedWorker`, or `serviceWorker` (the shared-origin rule), and its `<meta>` policy carries `worker-src 'none'`. Built: `tools/shared-origin.test.ts` scans every non-test source and HTML file of `apps/verify` as text, comments and strings included, for each name as a whole word (`locks`, `cookie`, and `cookieStore` included), with a case per name; the `<meta>` part is checked in `apps/wrapper/src/release-verify.test.ts`, which feeds the page's `index.html` through the release step, and the source HTML itself is checked for no inline script or style and no policy of its own                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| VT-14, VT-15 | unit; e2e, browser  | `block` only (the Solana chain read and its browser run). They keep running for old rounds and are retired with the kit's chain reads (ADR-015, decision 6)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| VT-21        | e2e, browser        | amended: the vendored `player-start/v1` book round is the `block` case, and its checks are unchanged; the `player-seed` cases are VT-25                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| VT-23        | unit                | the checks of a `player-seed` round (V-38, checks 12 to 20), each against the vendored `round-commitment/v1` and `player-start/v2` vectors and the kernel's `round-seed` file, positive and negative; the rule-set table, including a disagreement between the evidence and `startRule` (V-37); the contract record's outcomes over recorded fixtures (V-39) and the configuration field's validation (V-40)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| VT-24        | unit                | the link's fragment (V-36): the size bound, validation field by field, fuzzing with malformed and oversized input, the removal from the address bar after reading, and that no request the page makes carries any part of it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| VT-25        | e2e, browser        | the verify page for a `player-seed` round with evidence in the link and without it, with a missing record ("record not written yet"), with a differing record, and with engine data that differs from the evidence (each difference fails the round), on the recorded bodies the contracts package vendors                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

**The e2e fake of the verify API** joins the fake Play API in the e2e harness: a
route at the configured verify API base on a `.test` origin, answering
`GET /verify/v1/rounds/{roundId}` from canned rounds, in the vendored verify API
document's shape, built from the vendored vectors (a matching round, a tampered
copy, an unfinished round, a `canceled` round without reveals, an unknown kernel
version, a game of one step with three options (its payout and status are not
recomputed, V-8), and, for #156, a book round `won` and `lost` and a tampered
copy of each), the not-found answer for an unknown id, a scripted error, and an
abort for the unreachable case; the harness's RPC routes answer the chain read
(agreeing, disagreeing, and silent endpoints). It is hermetic like the rest of
the harness: no real network, and a request to any other origin fails the test.

### The e2e fake of the verify API: built

In `e2e/tests/harness/` (the suite's harness, never shipped):

- `fake-verify-api.ts`: a context route at the configured `verifyApiBaseUrl` (in
  the suite the Wrapper's origin plus `/verify/v1`, a same-origin read as in
  preview, so no CORS) answering `GET <base>/rounds/{roundId}` per round id:
  `round` (200 with a JSON body), `not-found` (404 with the document's
  `application/problem+json` body, `NOT_FOUND`; also the answer for an id with
  no script), `error` (a scripted status, with a `Problem` body of that status's
  code), `unreadable` (200, not JSON), and `abort` (the request fails:
  unreachable). Answers can be queued (used once, in order) before a standing
  one, so a retry can differ from the first read. Any other method or path is
  recorded as unexpected and fails the test.
- `verify-rounds.ts`: the canned rounds, built at run time from the vendored
  `valid/coinflip-active-ready-hash` vector (the round tests' round) through
  `contracts`' test-only entry and written as the document's `RoundVerification`
  body, the Snapshot's signed values placed in its fields (no vendored vector is
  a verify API body). The matching round is that vector as `canceled` without
  reveals (checks 1 to 4 and 6 match, 5 and 7 "not checked"); the not-ended
  round is the vector as it is (`active`); the unknown-kernel round has
  `kernel.version` 2; a tampered round changes one field per check (2:
  `entropy.block`, 3: `commitment.createRoundAuth.prepareWindow`, 4:
  `readyHash`, 5: both reveals, `reveal.roundSecret` and `reveal.seed`, neither
  hashing to its commitment, so the comparison runs and does not stop at "a
  reveal is missing", 6: an `entropy.value` that is not block N's hash); a check
  1 case serves the matching round under another round id.
- `verify-page.ts`: the page's harness: the bundle's `verify/index.html` served
  for `/verify/` and `/verify/rounds/*` (V-2), the configuration document (the
  round tests' pins, `verifyBaseUrl` the Wrapper's origin plus `/verify`), the
  fake verify API, and the round tests' two fake RPC endpoints (`fake-rpc.ts`:
  agree, disagree, and a silent endpoint) for check 6. The routes carry no
  response headers unless a test sets `verifyPolicy` (VT-8, below).
- `fake-verify-api.spec.ts` tests the fake, the canned rounds, and the RPC
  answers as the page asks them, and `fake-recorded-rounds.spec.ts` the recorded
  rounds (no page load); `verify-page.spec.ts` and
  `verify-page-recorded.spec.ts` are VT-5. The browser rows run against the
  Wrapper's release bundle, which holds the page
  (`apps/wrapper/dist/verify/index.html` with `#verify-root`); a bundle without
  it fails them with a message (they never skip).

- **Book rounds (#156): built.** `verify-book-rounds.ts` builds the canned book
  rounds at run time from the vendored `valid/book-lifecycle-won` and `-lost`
  Snapshot vectors (their `roundId`, `randomnessProof`, `payout`, and draw),
  written as the document's `RoundVerification` body with `book` and
  `recomputed.draw` (no vendored vector is a verify API body). The harness
  computes two values with SHA-256: `reveal.seed` as
  `SHA-256(blockValue || roundSecret)`, and `commitment.roundSecretHash` as
  `SHA-256(roundSecret)`, since the vector's own `roundSecretHash` is a
  placeholder that its `roundSecret` does not hash to (a round whose check 5
  fails could not show V-8's book reason). The mode's `cost` and the table's
  `merkleRoot`, `entryCount`, and `totalWeight` are made-up values of the right
  shape (no vector carries them; the page shows them without checking). The
  canned bodies carry no `table`, as the document's answer for a table of more
  than 250,000 rows, so check 8 is not checked there. A tampered copy changes
  one field per check (5: `commitment.roundSecretHash`, 6: `entropy.chainId`, 7:
  `reveal.seed`, 8: `recomputed.draw.index`). The `verifyRounds: "book"` option
  of `verify-page.ts` (resolved by `verify-round-sets.ts`, with `canned` and
  `recorded`) has the fake RPC endpoints give block N the vector's `blockValue`;
  VT-6 builds the round over the hash the round fixtures' fake RPC endpoints
  give block N instead. `fake-verify-book-rounds.spec.ts` tests the canned book
  rounds (no page load), with `json-paths.ts`'s `changedPaths` shared with
  `fake-verify-api.spec.ts`; `verify-page-book.spec.ts` is VT-5's book rows and
  an axe scan of the book reason. No book round is recorded: none had closed on
  staging when this was written.
- **Solana rounds (RFC-007, VT-15): built.** `verify-solana-page.ts` extends the
  page's harness with the fake Solana RPC (`fake-solana-rpc.ts`, whose ledger is
  one of the vendored `entropy/v1/solana` reads, `solana-ledger.ts`) and the
  documents of `environment-config.ts`: a `solana`-only one (the source
  `solana`, kind `solana`, cluster 101, two endpoints) and one with an `evm` and
  a `solana` source. `solanaBookRound` is the canned book round
  (`verify-book-rounds.ts`) with its entropy on `solana`, cluster 101, the
  vendored read's slot, and the read's value, its seed and commitment computed
  from that value as for any book round; the verify page's `connect-src` under
  `verifyPolicy` is filled with the configured endpoints' origins.
  `verify-page-solana.spec.ts` is VT-15 and `fake-solana-rpc.spec.ts` tests the
  fake, the ledger, and the Solana round of the round tests (no page load);
  `fake-solana-relocation.spec.ts` pins the skip and gap relocations to the
  `skipped-slot` and `skipped-slot-ledger-gap` vectors.
- `verify-page-earlier-pins.spec.ts` is VT-12's browser rows: the served
  document's current pins are another pair, and `earlierPins` lists the canned
  round's own pins or does not.
- `verify-delegated-rounds.ts` (VT-16, S7): the matching round with the vendored
  `coinflip-active-key-delegation` vector's `proofs.keyDelegation` as its
  `keyDelegation` (the same round and `newRound`), and a copy whose `acceptedAt`
  is its expiry; `verify-page-key-delegation.spec.ts` opens each, checks check
  9's display (the statement, the notice, the wallet, the notice id and its
  status, the expiry beside its seconds) or V-7 naming it, and runs axe on both.

- `recorded-rounds.ts` and `recorded-rounds/*.json`: two real Coin Flip rounds,
  one `won` (payout 194) and one `lost`, that the backend recorded on its local
  preview stack on 2026-10-20 (anvil, chain id 31337, block 335, ephemeral
  development keys), each the verify API's response as recorded, never edited by
  hand (the formatter ignores them; `recorded-rounds/README.md` says where they
  come from). They are e2e fixtures, not `contracts` vectors. With their reveals
  the page recomputes checks 5 and 7 and the signed actions (check 10), and
  every check matches. The `verifyRounds: "recorded"` option of `verify-page.ts`
  configures the page with what the recordings carry (`commitment.adminSigner`
  as `runtimeSigner`, the registry address and chain id, the entropy source and
  chain id; all in the response, public) and has the fake RPC endpoints give
  block N the recorded `entropy.value`, so check 6 agrees and check 7 runs over
  the recorded block hash. A tampered copy changes one field: the replay's loser
  (check 7), the payout, one base unit more (check 7's payout, OQ-B9), the round
  secret (check 5), the signed action's text, signature, or `transcriptHash`, or
  the replay's option (check 10). The matching rows also check that the summary
  shows the payout (`1.94 EUR`, `0 EUR`) without "not checked".

VT-6 to VT-8 are built, each in a spec file of its own:

- `verify-link.spec.ts` (VT-6): the Wrapper plays a win (the round fixtures),
  its verify link (`target="_blank"`, `rel="noopener noreferrer"`) points at
  `<verifyBaseUrl>/rounds/{roundId}`, and clicking it opens a new page, which is
  the bundle's verify page against the fake verify API and the fake RPC
  endpoints and reaches V-6. The configuration for this test puts
  `verifyBaseUrl` on the Wrapper's origin, as in preview. The V-8 outcome is not
  repeated here (it is VT-5's).
- `verify-page-accessibility.spec.ts` and `verify-page-keyboard.spec.ts` (VT-7):
  axe (the Wrapper's `auditAccessibility`, WCAG 2.2 A and AA) on the form, its
  refused submit, a match, a mismatch, a chain that could not be verified, a
  round not ended, voided, refused, of an unknown kernel, of a shape other than
  one step of two options (A-3, V-8's `payout-not-recomputed`), not found, an
  API error, an unreachable service, and the configuration error with and
  without a retry; then keyboard-only use of the form and of the retry, focus on
  the new heading after a submit and a retry (and none moved on its own), the
  polite region (a match, a refused submit's error) and `role="alert"` (a
  failure), the focus indicator, and a 640 by 360 viewport (200 % zoom) with no
  horizontal scroll.
- `verify-page-policy.spec.ts` (VT-8): the `verifyPolicy` option of
  `verify-page.ts` serves the page with the `/verify/*` entry of the built
  `apps/wrapper/dist/headers.json`, its `{{verifyConnectOrigins}}` placeholder
  filled with the origins of `verifyApiBaseUrl` and the RPC endpoints as the
  deploy side does. The page loads and recomputes with no
  `securitypolicyviolation`; the policy is enforced (a `fetch` to another origin
  is refused by `connect-src`); every script and stylesheet has `integrity`, no
  inline script or style exists, and a script with changed bytes does not run
  (the browser enforces the hash); and every request went to the Wrapper's
  origin or a configured RPC endpoint. This is the e2e half; the build half (the
  release step puts `integrity` on every tag and refuses what the policy would
  have to be loosened for, and `headers.json` holds the `/verify/*` entry) is
  `release-sri`'s and `release-verify.test.ts`'s unit tests and
  `pnpm check:build-output`. No new build check was added.

## Decisions

Decided by the human on 2026-10-18, each the recommended option.

- **D-1. The page reads the chain for block N's hash, with a quorum** (V-12,
  check 6): at least `minRpcQuorum` of the configured `rpcEndpoints` must agree,
  under W-26a's and W-26b's rules, through a small read-only JSON-RPC module
  that is not `shell` (provider independence is the validated configuration's
  job, and no `h_low` pass or lag margin applies to the one fixed block N). For
  a Solana source a sibling read-only module (`chain-read-solana.ts`), also not
  `shell`, reads slot N's value (RFC-007 section 4): the cluster's identity by
  its pinned genesis hash in place of the chain id, the block's base58
  `blockhash` decoded by the page's own decoder, a skipped slot by the backend's
  rule (the first finalized block after it, with its ledger-gap check), under
  the same quorum, with no library (ADR-013). A verify page that took the
  entropy from the API it checks would recompute less than it claims. Until the
  read is built, the page (the same build in every environment) shows check 6 as
  "not checked" and says check 7 rests on an unchecked block hash; the quorum
  read lands before the first release. Rejected: showing the API's value only,
  and a single endpoint (one provider can lie).
- **D-2. A new private app, `apps/verify`** (V-15), never depending on `shell`:
  the rule that the shell is the only code that touches a credential is easiest
  to prove when the page cannot import it, and the page's policy stays its own.
  Rejected: a second Vite entry inside `apps/wrapper`.
- **D-3. Its own size budget** (V-16), with its own uncompressed and gzip
  measurements, limits set from the first build at about 25 % over, so a
  player's Wrapper download is held to its own limit. Rejected: counting it in
  the Wrapper's 200 KiB (about 42 KiB was free), or raising the Wrapper's
  limits. Re-baselined by the same rule by the human on 2026-11-20, to make room
  for the Solana read (RFC-007 slice 4): 188416 and 61440 bytes, about 25 % over
  the 150909 and 48928 bytes measured that day. Raised to 196608 and 64512 bytes
  (192 KiB and 63 KiB) by the TPO on 2026-12-01 with the steps payout (#290),
  after checks 8, 10 and the book payout used the headroom, and the output limit
  to 204800 bytes (200 KiB) by the TPO on 2026-12-02 with the signed start
  (RFC-008), the page embedding the vendored Snapshot schema that gained the
  signed-start definitions; the check stays strict.
- **D-4. A new configuration field, `verifyApiBaseUrl`**, ending with
  `/verify/v1` (V-3), which the Wrapper's schema accepts too and requires
  (built; shipped before, or with, any document that carries it, and with every
  environment's document). Rejected: deriving it from `playApiBaseUrl`.

Decided by the human on 2026-10-19, during the review of the kernel derivations:

- **D-5. A Coin Flip pick outside `[0, n)` fails check 7's status comparison**
  (V-12, check 7): a `selectedIndex` that is not a whole number from 0 to
  `n − 1` gives no outcome, like a missing pick, and is never read as a win.
- **D-6. VT-10's source check is built with the kernel derivations**, not later
  with the page, so `apps/verify` is held to the shared-origin rule from its
  first source file.
- **D-7. ShuffleDraw's rejection limit is tested directly**, as its own
  function: the vendored `kernel/public/v1/shuffle-draw` set states the limit,
  but every one of its vectors accepts at counter 0, so none exercises a
  rejection.
- **D-8. `signing`'s `keccak256` takes and returns bytes** (a `Uint8Array` in,
  32 bytes out), not hex text
  ([The cryptography](./client-kit/the-cryptography.md)).
- **D-9. The verify app has no changesets of its own**: it ships inside the
  Wrapper's release artifact, so its release notes go in the Wrapper's
  changesets, and `.changeset/config.json` ignores
  `@intraverse/se-client-verify` as it does the reference game
  ([Packages](./client-kit/packages.md)).

Decided by the backend's TPO on 2026-10-27 (#136):

- **D-10. The verify API is read same-origin only** (V-2, V-3): it sends no CORS
  headers on any surface, so the page reads it on its own origin, through the
  edge route in preview and each Pages site's API proxy on staging. Rejected: a
  cross-origin `verifyApiBaseUrl` with CORS headers on the verify API. The human
  decided on 2026-10-28 to enforce it in both validators (V-3a), not only in the
  way the documents are written.

### Assumptions (decided)

Made while building the page's states (2026-10-20), each the least-claiming
reading of the spec. A-1 (interim) to A-4 were decided by the human on
2026-10-20, as recorded below; A-5 was made when the page was built on the
vendored document; (c) was accepted and (b) decided on 2026-10-20.

- **A-1. The verify API's body and its read.** The body was assumed to be the
  Snapshot's fields plus a `kernelVersion`; the verify API document is now
  vendored, and the body is its `RoundVerification`
  ([The evidence](#the-evidence-from-the-verify-api-document)). The read was
  interim and app-local (decided by the human, 2026-10-20); it has moved, as
  decided: the request is `play-client`'s `getRoundVerification` (a public entry
  of that package, which returns the body as `unknown` like its other reads),
  the app depends on `play-client`, and the validation of the body stays in
  `apps/verify` (`verify-body.ts`), since the page, not the transport, decides
  what it accepts. 404 is `NOT_FOUND` (V-9) and any other non-2xx an error
  (V-10). Closed.

- **A-2. A round that has not ended** reaches V-8 rather than V-7 when the only
  failures are evidence it does not carry yet, or a chain read of block N that
  failed as `too-few` or `no-block` (block N may not exist yet). Decided by the
  human, 2026-10-20: a `hash-mismatch`, `other-chain`, `no-chain-id`, or
  `config` failure of check 6 still surfaces (V-7's chain wording), whatever the
  round's status.
- **A-3. A round that is not one step of two options** has its seed and each
  played step's losing options recomputed (V-12 items 5 and 7) and, since #290,
  its status and its payout too, over its signed path, when the signed actions
  end it in a way the vendored steps payout vectors and the verify API document
  cover (V-12 item 7); any other end is "not checked", and an ended one, with no
  failed check, is V-8's `payout-not-recomputed`, with no retry. Decided by the
  human, 2026-10-20 (the status and the payout for Coin Flip only), and changed
  by the human on 2026-11-30 (the shape check stays for the status and the
  payout, but not for check 5, nor for check 7's seed and each played step's
  losing options, which run for any shape: StepsDerive over `game.terms.nodes`
  and the path), and by #290, built on the backend's publication of the steps
  payout vectors and status text: the shape check now routes the status and the
  payout to Coin Flip's rule or to the steps rule, and no longer keeps a round
  from V-6. The page does not name the game: the summary says "one step, two
  options" for Coin Flip's shape, and the V-8 text says the payout and status
  were not recomputed and that the played path is the round's signed path,
  checked by check 10 (#292). The Coin Flip rule "a losing pick pays 0" is that
  shape's own; another shape's rules are V-12 item 7's (OQ-SP1: a lost Cash or
  Crash round pays 0 on a losing pick, and can credit a payout at a time limit,
  `snapshot/valid/steps-lost-expired-payout`). One helper
  (`isOneStepTwoOptions`, in `round-evidence.ts`) holds the test; with the
  verify API document it reads the game's payout terms (`game.terms.nodes`: one
  last node of two options of which one loses) and the config `shape` (empty, or
  `[2]`), not the steps the replay played. This replaces the V-8 reason
  `unsupported-shape`.
- **A-4. Check 3 does not compare `newRound.actionKey`** with anything: the page
  has no player key, so the `signature/create-round-auth-action-key` vector,
  refused by the shell, passes check 3 on the page. Decided by the human,
  2026-10-20: confirmed. The action key is listed under "shown, not checked"
  (V-13).

- **A-5. Made building the page on the vendored document (2026-10-20); (b) and
  (c) settled by the human the same day:** (a) the document's `Commitment`,
  `Entropy`, and `Reveal` fields are all optional, so a round without them is
  read, not refused: the page has no `randomnessProof` (or no `fairnessProof`),
  its checks fail on an ended round and wait on one that has not ended (A-2); an
  authorization without its registry chain, registry address, admin signer, or
  entropy chain is refused as malformed. (b) The document has no `closeReason`
  but `expired`, no per-round "voided" status (a voided or refused round is
  `idle` with a `voidReason` or `rejectCode`) and no formatted amount. Decided
  by the human, 2026-10-20: such a round is its own V-8 state (voided, refused),
  not "not ended": the page says it was voided or refused, offers no "check
  again", and never waits for it; it shows only that wording, not the codes. The
  page writes the payout text itself (`1.94 EUR`) from the base units and
  `decimals`. (c) (accepted) The loser comes from the API's replay
  (`recomputed.steps`), as `config.steps` did, and is compared with the page's
  own derivation (check 7); the pick and the path are the signed actions' when
  check 10's items 5 to 7 match (#292, V-23), and the replay's otherwise. (d)
  `newRound` is decoded from its bytes and checked against its own hash (above).

Also decided by the human, 2026-10-20: a malformed signature (a bad length or
`v`, which the Snapshot schema's `Signature65` pattern refuses) fails the body's
validation and shows V-10, not a check 3 mismatch; only a high `s` or an
out-of-range `r` reaches check 3. The configuration-error state offers "try
again" for a document that could not be fetched or read, and no control for an
invalid one (V-3).

### Decisions (book rounds, #156)

Decided by the human on 2026-10-29, each the recommended option (asked as OQ-B1
to OQ-B7; the spec above was written to them). OQ-B8 to OQ-B10 were decided on
the same day, after the kernel's `round-secret-hash`, `coin-flip-payout`,
`weighted-draw`, and `book-draw` sets were vendored (the contract's source).

- **OQ-B1. Check 5 for a book round** (`roundSecretHash`, no kernel vector):
  recomputed as plain SHA-256 (V-19). It is the same function on a 32-byte input
  that `kernel/public/v1/seed`'s `seedHash` results replay, the page's code for
  it is already that code, and config rounds already check it against its
  definition (V-12). Rejected: "not checked" until a vector exists.
- **OQ-B2. The payout** (`floor(bet / cost × multiplierMilli / 1000)`, no
  vector; superseded by OQ-B12: the vectors carry the base bet's payout and the
  document states the rule): not checked until a vector exists (V-13, V-19). Its
  `multiplierMilli` was the API's drawn row, which the page had not recomputed;
  check 8 now recomputes the row when the body carries the table (OQ-B11), but
  the rule's rounding for a `cost` other than 1 has no vector, and the won or
  lost label is not recomputed (#291). Coin Flip's payout is shown, not
  recomputed, for the same reason. Rejected: recomputing it in `bigint` now.
- **OQ-B3. `book.drawn` against `recomputed.draw`**: compared for consistency,
  one-sided: a disagreement fails check 8 (V-7); agreement is only a note and
  adds nothing to the check (V-19; superseded in part by OQ-B11, since check 8
  now recomputes the row itself and no longer rests on this comparison).
  Rejected: only showing both.
- **OQ-B4. The verdict of an ended book round**: V-8's new book reason, so a
  round whose outcome the page did not recompute never reads "matches" (V-8,
  V-20). Rejected: V-6 with check 8 "not checked".
- **OQ-B5. A body with `book` and `createRoundAuth`, `readyHash`, or signed
  actions**: an API error (V-10, V-18), so the API cannot drop checks 2 to 4 by
  adding `book`. Rejected: reading it as a book round and ignoring them. `book`
  with `game.terms`, and neither of the two, are refused the same way, since the
  document sets `game.terms` exactly when the body has no `book`.
- **OQ-B6. `entropy.chainId` of a book round** is compared with the chain id the
  configuration pins for the source, in check 6 (V-19).
- **OQ-B7. A `canceled` book round** is read under V-12's `canceled` rules, not
  refused (V-20). Rejected: refusing it as the Snapshot does.
- **OQ-B8. Book check 8 and the book payout, with the vectors vendored**: check
  8 stays "not checked" until the verify API sends the mode's table (its rows
  and weights); the book payout stays shown, not checked, since the rule has no
  vector for a `cost` other than 1 (OQ-B2's remaining reason). Since the sync of
  2026-11-17 the verify API sends the rows (`book.table`, for a table of at most
  250,000 rows), from which `merkleRoot` can be recomputed (the whole table is
  sent, so no separate proof is needed), and
  `kernel/public/v1/book-table-commitment` pins that computation. Rejected: a
  partial check of `r` over the server's `totalWeight`; recomputing the book
  payout from the API's row. Check 8 is built: see OQ-B11; the payout half is
  superseded by OQ-B12.
- **OQ-B11. Check 8's recomputation (decided by the human, 2026-11-30)**: the
  page recomputes the draw and the table's commitment from `book.table` and
  `reveal.seed` (V-19), compares the drawn row and the commitments with the
  API's, and never trusts `recomputed.draw` (its agreement stays a note). A
  `multiplierMilli` that is not a multiple of 10 is a mismatch of the
  commitment. A table over 250,000 rows, absent from the body, leaves check 8
  "not checked". A missing needed value is a mismatch that names it. The payout
  and the won or lost label were then "not checked" (#291), so an ended book
  round kept V-8's book reason (OQ-B4): superseded by OQ-B12, which compares
  them in check 8 and lets the round reach V-6. Rejected: V-6 for a book round
  with a "not checked" payout line (it would read as a verified round), a worker
  for the hashing (ADR-001's size budget).
- **OQ-B9. Coin Flip's payout**: recomputed by check 7, as a comparison of that
  check (V-12), from `game.terms`, `bet`, and check 7's recomputed outcome, in
  `bigint`, replaying all of `kernel/public/v1/coin-flip-payout`; a value the
  kernel refuses is a mismatch, never a crash, and a payout that differs fails
  check 7. A comparison of check 7, not a check of its own: check 7 is the
  outcome check, the payout follows from that outcome, and check 8 is a book
  round's alone, so the numbering of V-12 and V-19 stays as it is.
  `payoutTermsHash` is still taken as signed and not tied to `game.terms`
  (V-13). A loss pays 0 for this shape only (one last node, two options, one
  loser, as `isOneStepTwoOptions` limits check 7): the Snapshot schema's
  `payout` is "0 when nothing is credited"
  (`schemas/se.snapshot.v1.schema.json`, and
  `snapshot/valid/coinflip-lost-payout-zero`), while another shape can credit a
  `lost` round (`snapshot/valid/steps-lost-expired-payout`). This supersedes
  OQ-B2's last sentence (Coin Flip's payout shown, not recomputed).
- **OQ-B10. Check 5's commitment** replays `kernel/public/v1/round-secret-hash`
  (its `secret-length` refusals included), for config and book rounds alike;
  OQ-B1's rule and code are unchanged.
- **OQ-B12. A book round's payout and label (#291, decided by the backend's
  answers of 2026-11-30 and the vendored document)**: check 8 also compares the
  round's payout and its won or lost label with what the page's own redraw gives
  (V-19): the multiplier source is the page's redraw, not `book.drawn`; the base
  bet is `bet / book.cost`, refused when not a whole number; the payout is the
  kernel's `floor(baseBet × multiplierMilli / 1000)` in `bigint` (the vendored
  `kernel/public/v1/book-draw` payouts and payout errors are replayed); `won`
  when the multiplier is above 0 (a payout of 0 included), `lost` only at 0. All
  of check 8 matching with the other checks lets a `won` or `lost` book round
  reach V-6 (V-20); the book reason stays for check 8 "not checked" (a body
  without the table, whose multiplier would be the API's own), and a `canceled`
  round drew no row (V-6 as before). The payout is the game's full payout, never
  the credit, and says so; free bets are not special-cased. Rejected: taking the
  multiplier from `book.drawn` when the table is absent (it would compare the
  API with itself); keeping V-8 for every book round.

### Decisions (signed actions, #292)

Decided 2026-11-30 (TPO); OQ-SA4 and OQ-SA7 were then settled by the backend the
same day, in a document text that is now vendored (the synced version). The
rules and the backend asks are in
[The signed actions](./verify-page/the-signed-actions.md#decisions-2026-11-30).

- **OQ-SA1.** Check 10 shipped labelled "completeness not checked" (V-6, V-8,
  and V-13 said so), and the backend was asked to publish the close
  authorization (answered: vendored at the synced version). Built as item 10 of
  check 10: the label lifts only when the close authorization is present and
  matched (OQ-SA17 to OQ-SA21, in the section). Rejected: waiting for it.
- **OQ-SA4 (settled by the backend, corrected).** A path entry is a node id; for
  a pick `path[j]` equals `recomputed.steps[j].node` and the last entry is the
  node picked now; the tile is not in the path but in the text
  `pick row <r> tile <o>` (`r = len(path) − 1`, `o` equal to
  `recomputed.steps[j].option`); the first node is `nodes[0]` and each next node
  is in the previous one's `next`; a `cash_out` path is the survived node ids
  only; a cancel has no path. The document text is vendored (the synced
  version).
- **OQ-SA7 (settled by the backend).** A violation is a mismatch, but only for
  what the verify API document in `contracts` carries (since the synced version:
  no action after a losing pick, a last pick, or a cash-out, and a cancel is its
  only action; item 8 of check 10 checks that and no more). W-23 to W-25 are the
  shell's signing rules, not the source; `cashout-max-depth` is a `closeRound`
  signing vector, not an engine sequence.
- **OQ-SA8.** A `canceled` round with no action is "not checked" and ends at
  `actions-not-checked`, not a mismatch (the document does not say that a round
  must carry an action); a `won` or `lost` round with none is "not checked" too
  until the backend states the rule (OQ-SA16, open).
- **OQ-SA10.** Check 7 reads the signed path when items 5 to 7 of check 10
  matched, and the replay's path otherwise.
- **OQ-SA12.** `matches` needs check 10 to match; a check 10 "not checked" gives
  the V-8 reason `actions-not-checked`, before `payout-not-recomputed`; a round
  of more than one step still needs #290 for `matches`.

The other ten (OQ-SA2, 3, 5, 6, 9, 11, 13 to 16) are open, none blocking, each
with a recommended answer in that file.

### Decisions (the steps payout, #290)

Built on the backend's publication of `kernel/public/v1/steps-payout` and the
verify API document's status text (both vendored). The set holds 16 vectors, all
with valid inputs and none with an error, and its description ends in the middle
of a sentence ("… and one that survives the last node is paid its P"). Where the
vendored sources are silent the build follows the answer below, each recommended
and open for the human to confirm; none of them makes a round a mismatch, except
OQ-SP5's refusals and OQ-SP4's status comparison.

- **OQ-SP1. A losing pick pays 0.** The set pays a cash-out after `j` survived
  nodes and a survived last node, and states no other payout; the document says
  a steps round is `lost` on a losing pick, and the recorded loss body's payout
  is 0. **Recommended (built): `lost`, payout 0.** Basis: those three; the
  Snapshot schema's `payout` is "0 when nothing is credited". If the backend
  credits a losing pick, such a round fails the payout comparison.
- **OQ-SP2. The time limit.** The document: after a time limit a steps round is
  `won` at or above the bet and `lost` below it; the set: the payout after `j`
  survived nodes is `P_j`. **Recommended (built): when the signed actions stop
  at a surviving pick of a node with a `next` and `closeReason` is `expired`,
  the payout is `P_j` over all the picks and the status follows `P_j ≥ bet` (the
  signed bet).** Not recomputed: `closeReason: expired` with another last action
  (a cancel, a cash-out, a losing pick, a last pick), since neither source says
  how a time limit meets a closing action. A time limit with no action has no
  signed path and is `actions-not-checked` (OQ-SA8, OQ-SA16).
- **OQ-SP3. A cash-out with no survived pick, and a list that stops at a
  surviving pick of a node with a `next` without `closeReason: expired`.** The
  set's paths start at node 0 and no vector has an empty path; the document does
  not say how such a round closed. **Recommended (built): not recomputed**
  (V-8's `payout-not-recomputed`). Rejected: a mismatch, since the page checks
  no more than the sources state (OQ-SA7).
- **OQ-SP4. A `canceled` steps round** reaches V-6 when check 10 matched and its
  last signed action is a cancel: check 7 compares the status `canceled` with
  the body's, with no payout and no bet comparison. A `canceled` body whose last
  signed action is another is a `status` mismatch (the recomputed status is that
  action's), and one the sources do not cover (OQ-SP2, OQ-SP3) is not
  recomputed. **Recommended (built).** Rejected: V-8 for every `canceled` steps
  round (nothing is left unchecked there beyond what a Coin Flip round's cancel
  leaves).
- **OQ-SP5. Refusals.** The set states its inputs' domain and has no error
  vector. **Recommended (built): the page refuses an input outside the domain
  with the names Coin Flip's set and StepsDerive give for the same condition
  (V-12 item 7), a mismatch naming the field.** Basis: one name per condition in
  the kit.
- **OQ-SP6. The set's description is cut off** ("… one that survives the last
  node is paid its P"). **Recommended (built): read as `P_j` over the whole
  path**, which the document's `won` "on a surviving last pick" and the vectors
  that end at a last node (`cash-or-crash-step3`, `tree-branch-1`) agree with.
  <!-- TODO(contracts, #290): a later increment (owner: the backend, which publishes the vector set; the kit asks, and re-vendors, appending). Ask the backend to complete the description's last sentence. Reason: the vendored description of `kernel/public/v1/steps-payout` ends mid-sentence. -->

## References

- [wrapper.md](./wrapper.md): W-39 (the verify link), W-26 (the checks this page
  repeats), W-43 (timeouts), W-45 to W-48 (accessibility),
  [Configuration](./wrapper.md#configuration).
- [The game iframe and the controller boundary](./wrapper/the-game-iframe-and-the-controller-boundary.md)
  (W-39).
- [The cryptography](./client-kit/the-cryptography.md) (`hashNewRound`,
  `hashRandomnessTarget`, `hashReady`, `recoverAddress`).
- [client-kit.md](./client-kit.md#how-the-wrapper-reaches-the-superengine-origin)
  (the release artifact, SRI, the policy),
  [Testing and CI](./client-kit/testing-and-ci.md) (the size budget, the e2e
  harness).
- The verify API document (backend; vendored in `contracts` as
  `schemas/verify.v1.openapi.yaml`, its public name
  `verify/v1 OpenAPI document`; `GET /verify/v1/rounds/{roundId}`).
- The SuperEngine fairness kernel, kernelVersion 1 (public fairness contract;
  its public vector sets are vendored into `contracts`:
  [how the kit gets its contracts](./client-kit/how-the-kit-gets-its-contracts.md)).
