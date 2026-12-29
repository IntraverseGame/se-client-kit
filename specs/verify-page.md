# Verify page

A static page that takes a round id, reads the round's public evidence from the
verify API, and **recomputes** the round in the player's browser: it shows
whether the evidence is consistent and whether the outcome follows from it, and
it does not take the API's word for either. The kit builds it; the backend owns
only the API it reads.

Status: **built.** `apps/verify` holds the page: the derivations of checks 5 and
7 under the SuperEngine fairness kernel, kernelVersion 1, keyed on the kernel
version, with the raw `keccak256` they take from `signing`; checks 1 to 4 and 6;
the configuration read (V-3); the page's states, their view, and its
accessibility (V-4 to V-14); the verify API read, built to the vendored verify
API document (`GET /verify/v1/rounds/{roundId}`) and confined to its own
modules; the page's HTML and module entry (`index.html`, `src/main.ts`, mounting
at `#verify-root`); the build and release (V-15 to V-17); and the e2e fake of
the verify API with its browser rows (the Test plan). The verify API document is
vendored into `contracts` (`schemas/verify.v1.openapi.yaml`, with its generated
types). It carries no on-chain record or proofs, so the page shows those checks
as "not available yet" (V-13). The request is `play-client`'s
`getRoundVerification`.

The page also holds: **book rounds** ([Book rounds](#book-rounds-v-18-to-v-21),
V-18 to V-21: check 8 redraws the row from the seed over the mode's table and
recomputes the table's commitments, replaying `weighted-draw`, `book-draw`, and
`book-table-commitment`, and compares the payout and the won or lost label);
**the key delegation** ([V-22](#the-key-delegation-v-22): check 9 and its
display, and the body's reading closed to the vendored document, which accepts
exactly `RoundVerification.keyDelegation` and the check name `key_delegation`);
**the signed actions** behind a played path ([V-23](#the-signed-actions-v-23),
check 10: items 1 to 10, item 8 over the closing rules the vendored document
states, item 10 over the engine's signed close statement when the body carries
one); **the steps payout** ([V-12](#what-the-page-recomputes-v-12-v-13) item 7:
check 7 recomputes a multi-step config round's status and payout over its signed
path, replaying `kernel/public/v1/steps-payout`); **a signed-start book round**
([V-24](#a-signed-start-book-round-v-24): checks 5 to 7 amended and check 11,
the signed start, replaying `kernel/public/v1/book-seed` and `player-start/v1`;
its labels are staging drafts, and the on-chain draw record is not read); **the
look** ([V-25 to V-35](#the-look-v-25-to-v-35): the page as a receipt, each
check's disclosure toggle, and a Copy control for the round id, with no change
of check or verdict text); and **the player-seed rule**
([V-36 to V-41](./verify-page/the-player-seed-rule-set.md)), with
[the batched record](./verify-page/the-batched-record.md) (V-46 to V-48). Beside
the round page it holds **the verifier status page**
([V-42 to V-45, V-49](./verify-page/the-verifier-status.md)).

## Purpose

- Let anyone, player or not, paste a round id and see the round recomputed: the
  minimum is "paste the round ID, see it recomputed".
- Give the Wrapper's verify link (W-39) a destination the kit controls, built
  and released with the same rules as the Wrapper (reviewed source, reproducible
  build, SRI, a strict policy).

## Coverage at launch

The page recomputes every check end to end for a round of one step with two
options, such as Coin Flip, and for a config round of more steps (Cash or Crash
and similar) whose signed actions end it in a way the vendored
`kernel/public/v1/steps-payout` vectors and the verify API document cover. For
Cash or Crash it performs checks 1 to 4 and 6 (check 6 shows the stored block,
not checked against the chain), check 5 (commitment and reveal), and check 7:
the seed, each played step's losing options (StepsDerive over the game's terms
and the signed path), and the round's status and payout, recomputed from the
terms, the signed path, the closing action, and the signed bet (a losing pick is
`lost` and pays 0, a cash-out or a surviving last pick is `won` and pays the
schedule's payout, and a time limit after a surviving pick pays the schedule's
payout, `won` at or above the bet and `lost` below it; V-12 item 7), so such a
round can read "matches" (V-6). Where the actions end the round in another way
(a cash-out with no survived pick, a time limit that contradicts the closing
action, a list that stops at a surviving pick of a round with no time limit),
the status and the payout stay "not checked" and the verdict is V-8's
`payout-not-recomputed`. The played path is the round's signed path (check 10,
V-23, authenticates the signed actions, in order, in their chain from the
recomputed `T_0`, and by the round's action key, derives the path and the picks
from them, and compares the verify API's replay with it, and checks that no
action follows a losing pick, a last pick, or a cash-out and that a cancel is
alone, and, when the body carries the engine's signed close statement, that it
names the last action, the payout, and the time-limit flag; check 7 recomputes
the losers over the signed path; the page says the list's completeness only when
that statement matched, and that any other closing rule is not checked). For a
book round it performs checks 1 and 5 to 7, checks 2 to 4 do not apply (it has
no signed creation authorization and no ready evidence), and check 8 (the draw)
is recomputed when the body carries the mode's table: the table's `merkleRoot`,
`entryCount`, and `totalWeight` from its rows, and the drawn row from the seed
over their weights. A table of more than 250,000 rows comes with its commitments
only, and check 8 is then "not checked"; for a canceled round it does not apply
(no row was drawn). Check 8 also compares the round's payout and its won or lost
label with what the redrawn row's multiplier gives, so an ended `won` or `lost`
book round can read "matches" when every check ran and matched; without the
table (check 8 "not checked") it stays at V-8's book reason. Whether a performed
check matches depends on the round's evidence and outcome. Check 9 for a Coin
Flip round is "not checked" when its wallet notice is newer than the page's
copy. Any public text, the app's README included, states this coverage and never
says every round is independently verifiable; the README carries the table. The
public claim is worded to this coverage. The closing rules of the signed actions
that the verify API document does not state are not checked (item 8 of check 10
checks the part it states; not built: TODO(#292)). Every payout the page
recomputes is the game's full payout, never the credit (the winnings only) that
a free-bet round shows in the Snapshot: the verify read knows nothing of a
free-bet grant, and the page says so.

**The headline says what is not authenticated** (V-6a). A canceled book round
has no signed action, so its V-6 reads "matches" with a stated qualification:
its cancellation is not authenticated. A config round reaches V-6 only with
check 10 matching.

## Scope

In scope:

- the page at `<verifyBaseUrl>/rounds/{roundId}` and at `<verifyBaseUrl>/` (no
  round id);
- the verifier status page at `<verifyBaseUrl>/status`
  ([V-42 to V-45](./verify-page/the-verifier-status.md));
- config rounds of the Coin Flip game, in the states below, and config rounds of
  any shape for checks 5 and 7's seed and losing options, with their status and
  payout recomputed over the signed path where the kernel's steps payout vectors
  and the verify API document cover how the round ended;
- book rounds (`playback`, W-50): the checks the kit can recompute from the
  verify API's body, with the draw and the table's commitment recomputed from
  `book.table`, and the payout and the won or lost label compared with what the
  redrawn row gives ([Book rounds](#book-rounds-v-18-to-v-21));
- the checks of [What the page recomputes](#what-the-page-recomputes-v-12-v-13)
  over the evidence (the round id's `bytes32` form, the pinned values of the
  environment configuration); a round started under the `block` rule is checked
  from its stored block value, which the page does not check against the chain
  (V-12, check 6);
- its build, its place in the Wrapper's release artifact, and its tests.

Out of scope:

- the verify API itself and its response body (the backend's, by name: the
  verify API document);
- a book round's payout and won or lost label when the body carries no
  `book.table`: shown, never claimed as checked (V-19); the table's
  `merkleRoot`, `entryCount`, and `totalWeight` are recomputed by check 8 from
  `book.table` (V-19), and shown as the server reports them;
- the on-chain record (`proofs.record`) read against the registry, and ZK proof
  verification: shown when present, never claimed as checked;
- any key, token, or session: the page has none (see [Security](#security)).

## Boundary

- **The kit owns:** the page's source, its build and release, what it recomputes
  and how it shows the result, its tests, and the e2e fake of the verify API.
- **The backend owns:** `GET /verify/v1/rounds/{roundId}` and
  `GET /verify/v1/status`, public, unauthenticated reads, and their response
  bodies (the verify API document). It serves no HTML.
- **The deployment owns:** the Wrapper's hosting origin, so the page's
  production URL; and carrying out the edge rules of V-2.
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
  [What the page recomputes](#what-the-page-recomputes-v-12-v-13) that applies
  to the round ran in the browser and passed.

### The URL and where the page is served (V-1, V-2)

- **V-1.** The page is a set of static files under the path `/verify/` of the
  origin that serves it. `verifyBaseUrl` (the environment configuration's field)
  is that origin plus `/verify`, with no trailing slash. In preview the page is
  served next to the built Wrapper, on the Wrapper's origin, and `verifyBaseUrl`
  is the Wrapper's origin plus `/verify` . On staging the page lives on its own
  site, the verifier's Pages project
  ([client-kit.md](./client-kit.md#how-the-wrapper-reaches-the-superengine-origin)),
  not on the Wrapper's origin: `verifyBaseUrl` is the verifier site's origin
  plus `/verify`, and a round's page is
  `https://<verifier host>/verify/rounds/{roundId}`. That site serves the page
  for every path that is not a file, so this URL loads it; a path outside
  `/verify/` (such as `/rounds/{roundId}`) loads the page too, but it is not
  under `verifyBaseUrl`, so the page shows the empty form. A round's page is
  `<verifyBaseUrl>/rounds/{roundId}`, the round id in the path, in its canonical
  form. The Wrapper's verify link builds exactly this URL (W-39).
- **V-2.** The page has one HTML file, `verify/index.html`, and its assets are
  referenced by absolute path under `/verify/` (the page's policy forbids
  `<base>`, and a relative path would resolve under `/verify/rounds/`). The host
  serves `verify/index.html` for every path under `/verify/rounds/` and for
  `/verify/status` (V-42), so a round's URL needs a rewrite rule, not a file per
  round.
  - **The edge rules.** On the Wrapper's origin, `/verify/v1/` stays the
    backend's: the edge routes it to the verify API. The edge rewrites
    `/verify/rounds/*` and `/verify/status` to `/verify/index.html`. The page's
    files use only other paths under `/verify/` and never `/verify/v1/`.
  - On staging's verifier site there is no rewrite rule: Pages serves the same
    page, copied to the site's root, for every path that is not a file
    (`/verify/rounds/*` and `/verify/status` included), with the page's headers,
    and the site's API proxy forwards `/verify/v1/` to the verify API
    ([client-kit.md](./client-kit.md#the-pages-api-proxy)).
  - The rewritten path is served with the same headers as the page (this spec's
    rule, V-16 and Security).
  - **The verify API is read from the page's own origin only**: it sends no CORS
    headers on any surface, so `verifyApiBaseUrl` is always the page's own
    origin plus `/verify/v1`, a read that needs no CORS. In preview the edge
    routes `/verify/v1/` on the backend's origin; on the Pages sites each site's
    API proxy forwards it
    ([client-kit.md](./client-kit.md#the-pages-api-proxy)). A cross-origin
    `verifyApiBaseUrl` is not supported: the configuration's validation refuses
    it (V-3a).

### Configuration (V-3)

- **V-3.** The page reads the same environment configuration document as the
  Wrapper, from the same origin, and validates it with the same schema before it
  reads anything else (the one field apart is `earlierPins`, V-3b). The
  Wrapper's optional `autoplay` (RFC-005, W-61; deprecated: the policy is the
  Snapshot's) is validated by the same rule, in its released shape, exactly
  `{ counts, minIntervalMs }` (a `requireLossLimit` or an `operators` inside it
  is `invalid-autoplay`), so the two judge a document alike, and the page
  neither uses nor keeps it; so are the Wrapper's optional `signingPageOrigin`
  and `acceptPendingNotices` (the wallet delegation, W-62 to W-63; its codes
  `invalid-signing-page-origin`, `signing-page-same-site`,
  `overlapping-origins`, `invalid-accept-pending-notices`, and
  `pending-notices-in-production`, judged against the page's own origin as the
  Wrapper judges them against its own), which the page validates and does not
  use: the Wrapper's site serves the page with the Wrapper's document, which
  carries them. An invalid document shows the configuration-error state and the
  page makes no request. It uses `runtimeSigner`, `registryDomain`, and
  `earlierPins` as the trust anchor (as W-84 does, `earlierPins` apart), and the
  optional `drawRegistryDomain` (W-75), validated by the Wrapper's rule
  (`invalid-domain` at `drawRegistryDomain`) and kept, as the anchor of a
  signed-start book round's check 11 (V-24); and the verify API's base from a
  field of its own, **`verifyApiBaseUrl`**: an absolute URL under
  `playApiBaseUrl`'s rule (`https:`, or `http:` on a loopback host in a `local`
  document only, no credentials, query, or fragment) whose path ends with
  `/verify/v1`, with no trailing slash. The page will read
  `<verifyApiBaseUrl>/rounds/{roundId}`. The field is required, never derived or
  defaulted, and its origin is the page's own (V-3a). The field is part of the
  one configuration schema: the Wrapper's validator accepts it and does not use
  it ([wrapper.md](./wrapper.md#configuration)), and refuses a document without
  it (`invalid-verify-api-base`).
  - The page reads no entropy chain: a chain-reader field (`rpcEndpoints`,
    `entropyChainKind`, `entropyChainId`, `minRpcQuorum`, `tipLagMargin`) is
    refused as an `unknown-field`. The commitment is checked under
    `registryDomain` or `drawRegistryDomain` (or an earlier pair, V-3b), and the
    only chain reads are the contract record's, through the optional record
    endpoint and its chain id
    ([V-40](./verify-page/the-player-seed-rule-set.md)). A round started under
    the `block` rule is checked from the block value stored with it (V-12, check
    6).
- **V-3a. The verify API base is on the page's own origin.** The verify API
  sends no CORS headers, so a same-origin read is the only one (V-2). Both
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
- **V-3b. Earlier pairs of the registry domain and the signer.** A change of
  `registryDomain` or `runtimeSigner` must not make the rounds closed before it
  unverifiable, so the verifier site's document may carry **`earlierPins`**: a
  list of `{ registryDomain: { chainId, verifyingContract }, runtimeSigner }`,
  with no end time. A document without the field means an empty list.
  - Each entry holds exactly those fields, each under the rule of the current
    `registryDomain` and `runtimeSigner`, and may also hold a
    `drawRegistryDomain` (exactly `{ chainId, verifyingContract }`, under the
    current `drawRegistryDomain`'s rule; W-75). An entry that is the current
    pair, or that repeats another entry (addresses compared without case), is
    refused; the draw domain is part of the pair, so an entry is the current
    pair only when its draw domain is the current one too, or both have none.
    The page's issue is `invalid-earlier-pins`, at `earlierPins` for a value
    that is not a list and at `earlierPins.<index>` for an entry, naming the
    index and never a value.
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
  - The list covers check 3 only.
- **V-3d. The demo signer (ADR-021).** The document may also carry
  **`demoSigner`**, a non-zero address (the Wrapper's rule: `invalid-signer` at
  the field when it is not). It is a chain pin like `runtimeSigner`, so it is in
  `CHAIN_PIN_FIELDS`, and it is never a field of an `earlierPins` entry. Only a
  demo round (V-41) reads it.
- **V-3c. Loopback `http:` in `local` only, and a rule the page adds.** Loopback
  `http:` is read in a `local` document only, for every URL field
  (`playApiBaseUrl`, `verifyBaseUrl`, `verifyApiBaseUrl`, `recordEndpoint`, and
  the origins), as the Wrapper's and the shell's readers do (`preview` and
  `production` accept `https:` only). The page's readers add one rule: a URL
  whose text holds a `?` or `#`, even a lone trailing one, is refused, since the
  parser's serialization keeps it. The Wrapper's validator keeps its own rule
  for the names and URLs.

### The page's states (V-4 to V-11)

The page is in exactly one of these states. Each has a heading, a text that says
what happened, and, where the player can act, one control.

- **V-4. No round id.** At `<verifyBaseUrl>/` (or a `/rounds/` path with no id)
  the page shows a form with one labeled text field and a submit control. The
  input is trimmed of surrounding white space and its hexadecimal letters are
  lower-cased (UUID text is case-insensitive); the result MUST match the
  Snapshot schema's `RoundId` pattern. The page uses the verify document's,
  which a test holds equal to it (`tools/verify-api-patterns.test.ts`), so the
  bundle does not carry the Snapshot schema. A value that does not match keeps
  the form, with an error text tied to the field ("this is not a round id") and
  no request. A value that matches navigates to
  `<verifyBaseUrl>/rounds/{roundId}`. A `/rounds/` path whose id does not match
  shows the form with the same error and the path's text in the field, and makes
  no request.
- **V-5. Loading.** While the API read or the contract record read (V-40) is in
  flight, the page shows the round id and "checking this round", announced
  politely. A request times out after 15 s (as W-43's SHOULD). A read that a
  newer one replaces (a new submit, a retry, back or forward to another round or
  to the form) is aborted, not just ignored: its API request and, once the round
  is found, its record request (V-40) end, and nothing of it is shown, not even
  an error. An abort is never V-10 or V-11, never a failed check, and never an
  endpoint that did not answer; a record request that times out is still "no
  answer".
- **V-6. Recomputed and matches.** Every applicable check passed. The page shows
  the round id, its shape ("one step, two options"; the page names no game), the
  result (`won` or `lost`, or `canceled` with its reason), and the payout as the
  evidence's `formatted` string (for `won` and `lost`, the payout check 7
  recomputed or, for a book round, the payout check 8 recomputed, labelled as
  the game's full payout, never the credit; a payout on any other round is
  labeled "not checked"), then the list of checks, each with what was compared
  (behind the check's own disclosure, V-30) and "matches". It says plainly what
  was **not** checked (V-13). Only a round of one step with two options, a
  config round of more steps whose status and payout check 7 recomputed (V-12
  item 7), or a book round whose checks all ran and matched (V-20), can reach
  it, and a `won` or `lost` config round only with checks 5 and 7 run: a round
  whose end check 7 did not recompute ends at V-8. A config round's V-6 also
  needs check 10 to match (V-23: items 1 to 10; a book round has no check 10),
  and then says that the round's key signed the actions (the page never says the
  player did, and shows that statement only when check 10 matches), what it
  checked of the closing rules (item 8: no action after a losing pick, a last
  pick, or a cash-out, and a cancel alone), **either** that the engine's signed
  close statement names the last of the actions, so no later action was dropped
  (only when the body carries the close authorization and item 10 matched),
  **or** that the signed list's completeness was not checked (a round with no
  close authorization), and that no other closing rule was checked and, with the
  close authorization, that its result hash was not checked. A canceled book
  round has no check 10, so its V-6 is qualified (V-6a). **A round started under
  a block** (the `block` rule set, V-37) is qualified too, by check 6: the page
  did not check the stored block value against the chain, so V-6 lists check 6
  as not run (`unrun: [6]`, the qualification a `player-seed` round's V-38 uses
  for its own unrun checks) and says so in words. **A check that applies and was
  not run qualifies the verdict itself:** the heading is "This round matches its
  evidence, but not every check ran:" with each check not run by title and
  number ("Block N (check 6)"), the plain "Every check that applies ... matches"
  text is not shown, and the mark is the warning one (a "!" in the `warn` ring
  and card outline), never the proof tick. Only a match with every applicable
  check run has the plain heading and the proof mark. A check that does not
  apply to the round (V-12 item 5) is not "not run" and never qualifies.
- **V-6a. A canceled book round's matches is qualified.** A book round carries
  no signed action (V-18), so nothing authenticates its cancel. Its V-6 reads
  "This round matches its evidence, but its cancellation is not authenticated"
  and says that no cancel signed by the round's key was found, so the page does
  not establish that the player canceled it (`unsigned: "cancel"`). The
  qualification is the headline's own words, never only a note below the checks,
  and the checks and the summary are shown as for V-6. A config round has none:
  it reaches V-6 only with check 10 matching, which authenticates its path,
  picks, or cancel (V-23), and its headline is V-6's plain "This round matches
  its evidence" (qualified by the checks not run, V-6, when any). The mark of a
  V-6a verdict is the warning one, as for any qualified match. A failed check is
  V-7 before any of this, and V-8's reasons stay as they are. A `player-seed`
  book round served as `canceled` fails check 20 (V-39).
- **V-7. Mismatch.** At least one check failed. The page says "this round does
  not match its evidence", names every failed check with the two values it
  compared, and shows no result as established. A mismatch is a result, not an
  error: the API answered and the page could read the answer.
- **V-8. Not recomputable.** The API returned the round, but the page cannot
  recompute it, for one of six reasons (the fourth is `actions-not-checked`):
  - the round has not ended (`won`, `lost`, and `canceled` are the ended
    statuses): the page shows what it could check, says the rest waits for the
    round's end, and offers to check again;
  - the round's kernel version is one this page does not know (V-12a): the page
    says it cannot recompute rounds of that kernel version, names it, runs no
    derivation, and offers no retry;
  - the round was voided or refused: the page says so, and offers no retry
    (below);
  - the round is a config round that has ended, of a known kernel version, whose
    check 10 is "not checked" (a round with no signed action, an ended body with
    no `recomputed`, an action outside the grammar, more than 1000 actions,
    V-23): the page shows the checks it ran, says the signed actions were not
    checked and why, and offers no retry. The reason is `actions-not-checked`.
    **Precedence:** a failed check (V-7), then voided, refused, unknown kernel,
    not ended, then `actions-not-checked`, then `payout-not-recomputed`, so a
    round of more than one step whose check 10 is "not checked" is
    `actions-not-checked`: the path is what its payout and status would be
    computed over, so the unchecked path is the earlier unchecked statement; a
    failed check still makes the verdict V-7;
  - the round is a config round that has ended, of a known kernel version, whose
    check 10 matched, and either a `won` or `lost` one whose check 5 or 7 is
    "not checked" (a played path too long to derive, V-12 item 7) or one whose
    end check 7 did not recompute (V-12 item 7: the signed actions end it in a
    way the vendored steps payout vectors and the verify API document do not
    cover): the page has recomputed checks 1 to 4 and 6, check 5, and check 7's
    seed and each played step's losing options (and 9 for a round with a key
    delegation, V-22), but not its payout or its won, lost, or cashed-out
    status. Its heading says "This round's payout and status were not
    recomputed"; its text says so, that check 7 says why, that the steps and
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
kernelVersion 1**, part of the public fairness contract; the rules below are
written in this spec's words, and the kernel's vectors pin them (VT-2).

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
  input errors (check 7's payout; every vector replayed);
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
payout's refusal), and `book-table-commitment` (every vector, `table-empty`
included).

A book round's payout is recomputed by check 8; a Coin Flip round's payout is
recomputed by check 7.

- **V-12a. Kernel version.** The page keys its derivations (checks 5 and 7) on
  the round's kernel version, which the verify API's response carries as
  `kernel.version` (an integer from 1; `kernel` also names the kernel and lists
  its public vector sets, which the page does not use; the Snapshot has no such
  field). A round whose kernel version is not one the page implements is shown
  as not recomputable (V-8): the page never applies one kernel version's
  derivation to a round of another, and never guesses. Checks 1 to 4 and 6 do
  not depend on it.
  - A new round-seed tag means a new **rule set** (`block` or `player-seed`),
    chosen by the evidence and `startRule`
    ([V-37](./verify-page/the-player-seed-rule-set.md)), never a new kernel
    version.

- **V-12. The checks, for a config round** (check 7's status and payout for a
  one-step, two-option round only).
  1. **Round id.** `newRound.roundId` is the round id's `bytes32` form (the 16
     UUIDv7 bytes, left-aligned and zero-padded: the Snapshot schema's
     `RoundIdBytes32`), and the id is the one the page asked for.
  2. **Entropy target.** `newRound.randomnessTarget` equals
     `keccak256(abi.encode(bytes32 source, uint256 entropyChainId, uint256 blockNumber))`
     from `randomnessProof.source` and `blockNumber`, with the `entropyChainId`
     the signed `createRoundAuth` carries (`signing`'s `hashRandomnessTarget`).
     The configuration pins no chain (the page reads none), so the chain id is
     the backend's signed one; check 3's signature covers it. This binds the
     round to block N of the entropy chain before the block existed.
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
     carry them and is not guaranteed to: when it carries neither, nothing was
     revealed, so there is no seed or result to recompute, and checks 5 and 7
     (and 6, when the round also stores no block value) are shown as "does not
     apply", and the round can still reach V-6 on the checks that apply. Check 5
     does not depend on the round's shape: it runs for any ended config round of
     a known kernel version.
  6. **Block N, from its stored value** The page reads no entropy chain. Check 6
     takes the block value stored with the round, `randomnessProof.blockValue`
     (`entropy.value` of a book round; the signed `blockhash` of a signed-start
     book round, V-24), and check 7 recomputes the seed from it. It is never
     "matches": nothing is compared. It is "not checked", and says in its note
     that the page did not check this value against the chain: the engine read
     it when the round started, and the player can look the block up in a public
     explorer. It shows the block number and the stored value, and a link to the
     block in a public explorer, **built by the page** from a fixed table in
     code, never from a value of the verify API: the Solana cluster the round
     names (`createRoundAuth.entropyChainId`, or `entropy.chainId` of a book
     round: 101 mainnet-beta, 102 testnet, 103 devnet) at
     `https://explorer.solana.com/block/<slot>`, with `?cluster=testnet` or
     `?cluster=devnet`. A chain the table does not name has no link. The link is
     an `<a>` with `rel="noopener noreferrer"`; it needs no key and no
     configuration, and the repository is public (`block-check.ts`). A round
     with no stored block value has check 6 and check 7 "not checked" (a
     `canceled` round that revealed nothing has them "does not apply", item 5),
     with the note "the round carries no block value, so this page cannot
     recompute its seed"; an ended round missing a required reveal is a mismatch
     first. A V-6 for such a round lists check 6 as not run (V-6). A mismatch of
     check 7 over a wrong stored value is check 7's: the page cannot tell a
     wrong stored value from a wrong seed, so it shows both values. The block
     number is `entropy.block`, an `int64` in the document: the page reads a
     JSON integer as `bigint`, and a value that is not a safe integer (above
     2^53 − 1, which `JSON.parse` would already have rounded) fails the body's
     validation.
  7. **Seed and outcome.** Under kernel version 1:
     - **The seed** is `SHA-256(blockValue || roundSecret)`: a 64-byte preimage,
       block N's 32-byte hash first, then the round secret's 32 bytes.
       `blockValue` is the value check 6 took from the round, never one the page
       read from a chain. The recomputed seed MUST equal the revealed
       `fairnessProof.seed`.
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
       (`isOneStepTwoOptions`), so
       `losingIndex = StepsDerive(seed, [(2, 1)])[0][0]`, the one loser of its
       step, which is compared as above. The player's pick is the signed move's
       tile (`option_0` of check 10's item 6) when check 10's items 5 to 7
       matched, and `recomputed.steps[0].option` otherwise: the round is `won`
       when the pick is not the losing index and `lost` when it is, and that
       MUST equal the round's status. A pick that is not a whole number in
       `[0, n)`, so for Coin Flip neither 0 nor 1, gives no outcome, so it fails
       the status comparison, as a missing pick does. A won or lost Coin Flip
       round whose replay played no step still has its one step derived and
       shown, and fails its comparison (a canceled round's empty path derives
       nothing, below).
     - **Any other shape: the status and the payout over the signed path .** For
       a config round that is not one step of two options, check 7 recomputes
       the status and the payout when check 10's items 5 to 7 matched, so that
       the path is the signed one; with no signed path it says "The status and
       the payout are recomputed over the signed path, and none was read (check
       10)." and the verdict is V-8's. It uses the vendored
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
         . A refusal is a mismatch naming the field, never an exception.
       - **How the signed actions end the round**, read from the last signed
         action, the losers check 7 derived for its step, `closeReason`, and
         `game.terms` (item 8 of check 10 holds that nothing follows a closing
         action, so a cash-out's survived picks are all the picks before it). A
         **cancel** is `canceled`, with no payout and no bet comparison. A
         **pick whose option is among its step's losers** is `lost` and pays 0 .
         A **surviving pick of a node with no `next`** is `won` and pays `P_j`
         over all the picks (the document: `won` "on a surviving last pick"). A
         **cash-out** after `j ≥ 1` survived picks is `won` and pays `P_j` (the
         document: `won` "on a … cash-out"; the set: "a round that cashes out
         after j survived nodes is paid P_j"), whatever `P_j` is against the
         bet. When the actions stop at a **surviving pick of a node with a
         `next`** and `closeReason` is `expired`, the time limit closed the
         round: it pays `P_j` and is `won` at or above the bet and `lost` below
         it (the document: "after a time limit it is `won` at or above the bet
         and `lost` below it"; `snapshot/valid/steps-lost-expired-payout` shows
         such a lost round still paying).
       - **The comparisons** are `status`, `bet amount`, `bet currency`, and
         `payout`, as for Coin Flip: the body's `bet` must equal the signed
         `newRound`'s `betAmount` and `currency`, the payout is computed from it
         only then, and the payout is written in the bet's `decimals` and
         `currency` (V-6's text) and compared with the body's, so two amounts
         that differ only in decimals match. A missing `payout` or a value the
         kernel refuses fails check 7.
       - **Any other end is not recomputed**: a cash-out with no survived pick;
         `closeReason: expired` with a cancel, a cash-out, a losing pick, or a
         last pick as the last action; and a list that stops at a surviving pick
         that is not a last pick with no `closeReason: expired`. Check 7 then
         carries the note "The status and the payout are not recomputed: the
         signed actions end this round in a way the vendored steps payout
         vectors and the verify API document do not cover." and no `status`
         comparison, and the verdict is V-8's `payout-not-recomputed`; it is
         never a mismatch, since the page checks no more than the vectors and
         the document state.
       - **The payout is the game's full payout**, never the credit. The
         document says a free-bet round's `payout` "is still the game's full
         payout, never the credit (the winnings only, the payout less the
         stake)" and that it "knows nothing of the grant": check 7 compares the
         full payout the schedule gives and says so in its note, as check 8 does
         for a book round, and V-6 labels the payout so. Free bets are not
         special-cased.
     - **The payout**, for `won` and `lost`: it follows from the recomputed
       outcome, not from the status the evidence claims. A pick that loses pays
       0: the Snapshot schema's `payout` is "0 when nothing is credited"
       (`schemas/se.snapshot.v1.schema.json` in `contracts`), as
       `snapshot/valid/coinflip-lost-payout-zero` shows. The rule holds for this
       shape only, one last node of two options with one loser, to which
       `isOneStepTwoOptions` limits this paragraph and the status above; another
       shape can credit a `lost` round
       (`snapshot/valid/steps-lost-expired-payout`), and a lost Cash or Crash
       round's payout is the bullets above's. A pick that survives pays Coin
       Flip's schedule over `game.terms` and `bet.amount`, as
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
       directly.
     - **What StepsDerive needs:** keccak256 over bytes, which in the kit only
       `signing` has (through its allow-listed hash dependency). `signing`
       exports a raw `keccak256` for it
       ([The cryptography](./client-kit/the-cryptography.md)), and StepsDerive
       is implemented in `apps/verify`, so the app adds no runtime dependency of
       its own.
  - This list is the `block` rule set's. Check 6, the block read, does not exist
    for a `player-seed` round: its checks are
    [V-38's](./verify-page/the-player-seed-rule-set.md) (checks 12 to 20), and
    check 7's derivation takes the round seed of V-38's check 17.
- **V-13. Shown, not checked.** The page shows, and labels as not checked by
  this page: for a round with a key delegation (V-22), `acceptedAt` (the
  engine's statement), the session that `sessionId` names (the page has no
  session to compare it with), and, for a notice not in its list, whether it is
  a published notice; the payout terms' binding (`payoutTermsHash` is taken as
  signed, as W-26 does, and is not tied to `game.terms`, which check 7's payout
  reads as the body gives it), a payout on a round that is not `won` or `lost`,
  for a round whose end check 7 did not recompute its payout and its won, lost,
  or cashed-out status and that the steps and options it played are the round's
  signed path (V-23: check 10 derives them from the signed actions and compares
  the replay with them; a Coin Flip's pick is the signed move's), and that the
  list of signed actions is complete (unless the body carries a close
  authorization and item 10 of check 10 matched: the engine's signed close
  statement then names the last action; the statement's result hash, which the
  document does not say how to recompute, and its `expiry` are shown, not
  checked) and any other closing rule (item 8 of check 10 checks the closing
  rules the vendored document states, no more), the on-chain record
  (`record.txHash`, `chainId`), and a ZK proof's `status` and `verifiedBy`
  (`record` and `zkProof` are optional and shown only when present; the verify
  API document has no field for them, its `onchain_record` and `proofs` checks
  being "not available yet", so today none is present); and, for a `canceled`
  round without reveals, checks 5 and 7; and `newRound.actionKey` (the page has
  no player key to compare it with). For a book round (V-20), also: the drawn
  row and its multiplier (check 8), the mode's table (`merkleRoot`,
  `entryCount`, `totalWeight`), its `cost`, the game's `packageHash`, the
  payout, and that the round's commitment and block N were fixed before block N
  existed (a book round has no signed authorization in the document, so the
  binding of checks 2 and 3 does not apply). Links from the evidence
  (`blockExplorerUrl`, `explorerUrl`, `proofLink`) are shown as text, not as
  links: they come from the API the page does not trust.
- **Which package does what.** `signing` for every keccak256 hash and the
  signature recovery (it has no kit dependency at run time); Web Crypto for
  SHA-256; `apps/verify` for StepsDerive and the kernel's rules; the vendored
  schemas in `contracts` (runtime entry) for the round id pattern and the verify
  API document's types; a validator for the API's body, which has a schema of
  its own and embeds no Snapshot (so `snapshot` does not apply), hand-written
  over the document's generated types and held to the document's patterns by a
  test (`tools/verify-api-patterns.test.ts`); the verify API request, through
  `play-client`'s `getRoundVerification`, whose body stays `unknown` until the
  page's validator (`verify-body.ts`) reads it; the contract record read through
  the page's own read-only JSON-RPC call (V-39). The page never imports `shell`:
  it holds no credential, and the shell's code does not belong in its bundle.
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
list, and its `result` as one of the document's four values (`passed`, `failed`,
`not_applicable`, `pending`). The page's validation is the document's, as V-10
says, at every level: a field the vendored document does not define, in an
object it closes, fails the body (V-10), and so does a check `name` outside the
document's closed list. The vendored document defines the two additions of the
wallet delegation, `RoundVerification.keyDelegation` and the check name
`key_delegation`, so the page accepts exactly those two and refuses any other
unknown field or check name. The backend adds no other field or check name
without a kit release that accepts it first (RFC-006, the kit-first rule). The
map:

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
beyond the shape test (V-12), `reveal.configuration`, `voidReason`,
`rejectCode`, and `closed`. The document's `transcript` and `action_signatures`
checks are the API's own and are not the page's;
[V-23](#the-signed-actions-v-23) specifies the page's own check of the signed
actions (items 1 to 10). The document's `configuration` and `payout` checks (the
kernel's replay of a round from its signed actions) are not among this page's
checks and are not claimed.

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
round and waits on a round that has not ended. A `createRoundAuth` without
`registryChainId`, `registryAddress`, `adminSigner`, or `entropy.chainId` is a
malformed body (V-10), since the authorization cannot be read without them.

### Book rounds (V-18 to V-21)

Written to the vendored verify API document only: its `BookVerification`,
`DrawnRow`, and `Recomputation.draw` schemas and its `Check` descriptions for a
book round. The document sets `book` for every book round, with `mode` always;
`drawn` on `won` and `lost`; `cost`, `merkleRoot`, `entryCount`, and
`totalWeight` once the round is closed with a seed; `table`, every row of the
mode's table in table order (`BookTableRow`: `id`, `weight`, and
`multiplierMilli`, base-10 strings), with those fields, except for a table of
more than 250,000 rows, which answers its commitments only; and
`recomputed.draw`, the API's own redraw, for a book round closed with a seed. It
says a book round has no `newRound`, `seedHash`, `readyHash`, or signed actions,
so its `randomness_target`, `ready_hash`, `transcript`, and `action_signatures`
checks are `not_applicable`. The Wrapper keeps its verify link after a book
round ends (W-39), so the page answers every valid book body with a round, never
with V-10.

**What the kernel's public vectors cover for a book round**
([The kernel's vectors](#what-the-page-recomputes-v-12-v-13)).
`kernel/public/v1/seed` replays the seed (check 7) and
`kernel/public/v1/round-secret-hash` the round secret's commitment (check 5).
`kernel/public/v1/weighted-draw` and `kernel/public/v1/book-draw` pin the draw
over a mode's table (check 8) and the payout
`floor(bet × multiplierMilli / 1000)` of a base bet (check 8), and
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
  have and fails validation, as it does on a config round. The shape test does
  not apply to a book round: the checks of V-19 and the summary of V-20 are
  chosen by `book` before that test is reached, and `shape` is validated and not
  read. Kernel versions are read as for a config round (V-12a): a book round of
  a kernel version the page does not implement is V-8, and check 7 is not run.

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
  - **Check 6, block N.** As V-12's check 6: "not checked", the stored
    `entropy.value` shown with `entropy.block`, and the public explorer link for
    `entropy.chainId`. The page pins no chain, so nothing compares
    `entropy.chainId` with a configured one.
  - **Check 7, seed.** Recomputed: `SHA-256(blockValue || roundSecret)`, with
    `blockValue` the value check 6 took, `entropy.value`, MUST equal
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
       nothing to the check. **What check 8 also compares:** the round's `won`
       or `lost` label and its payout with what the multiplier of the page's own
       redraw gives (never `book.drawn` or `recomputed.draw`, the API's values:
       the redraw is the multiplier source, and a redraw that differs from
       `book.drawn` already fails the check). The label is `won` when that
       multiplier is above 0, also when the payout floors to 0, and `lost` only
       at 0 (the four `kernel/public/v1/book-draw` vectors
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

  **The payout** of a book round is recomputed by check 8: the document's rule
  is `floor(baseBet × multiplierMilli / 1000)`, where `baseBet` is `bet` divided
  by `book.cost`, which the document says is always a whole number. It is
  computed in `bigint` only: for a `cost` of `num/den` (`den` is 1 when `cost`
  has no `/`), `baseBet = bet × den / num`; a `bet` that is not divisible so (or
  a `cost` outside the document's pattern) is a refusal and a mismatch of check
  8 that says so. The kernel's `Payout` then applies to the base bet,
  `floor(baseBet × multiplierMilli / 1000)`, with its refusals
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
    the document allows): V-8, "not ended", with "check again"; a check that
    fails only because the evidence lacks a value it will carry later waits for
    the round's end.
  - **Voided or refused**: V-8 as for a config round.
  - **Unknown kernel version**: V-8 as for a config round.
  - **`won` or `lost`**: a failed check is V-7; when every check ran and matched
    (check 8 included, so the body carries the table), V-6, which shows the
    result and the payout as recomputed, the payout labelled as the game's full
    payout, not the credit. Otherwise (check 8 "not checked": no table) V-8's
    book reason: heading "This round's payout and result were not recomputed";
    the text says the page recomputed the round secret's commitment, block N,
    and the seed, that check 8 below says whether it also redrew the row, the
    table's commitment, the payout, and the label, and that the payout and the
    won or lost result are the verify API's and not checked. It shows the result
    (`won` or `lost`) and the payout's `formatted` text, each labeled "as the
    verify API reports it", never as established, and offers no retry.
  - **`canceled`** (the Snapshot refuses it for a book round; the document does
    not): read, not refused. Checks 1 and 5 to 7 run under V-12's rules for a
    `canceled` round (reveals not guaranteed: without them checks 5 and 7, and 6
    with no stored block value, "do not apply"); check 8 does not apply (no row
    was drawn); with no failed check it is V-6, showing `canceled`, qualified as
    V-6a says (a book round has no check 10, so it always is).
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

A player may link a browser wallet to a session: the wallet signs a
`KeyDelegation`, the statement that the session's action key acts for it, and
every round the player starts in the session carries it
([The wallet delegation](./wrapper/the-wallet-delegation.md);
[RFC-006](../rfcs/archived/RFC-006-wallet-delegated-action-key.md)). The verify
API publishes it as `RoundVerification.keyDelegation`.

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
     changes nothing. **Not found** (a notice newer than this release's list):
     items 1 to 4 still run, and item 5 is shown as "not checked: this notice is
     not in this page's list yet", and is never a mismatch (V-7). A later
     release, with a newer list, checks it in full.

  The check passes when items 1 to 4 match and item 5 matches or is not checked;
  any mismatch makes the round V-7's. Before the round is bound, the body has no
  `createRoundAuth` and so no `newRound` for item 3: on a round that has not
  ended, item 3 is shown as "not checked: it waits for the round's signed
  authorization" and the other items still run and decide the check; on an ended
  round it is a mismatch (as for checks 2 to 4). A well-formed value `signing`
  refuses (a signature whose `v` is not 27, 28, 0, or 1, or whose `r` or `s` is
  out of range, that is 0 or not below the curve's order; a signature that
  recovers to the zero address; a notice with a lone surrogate) is a mismatch
  naming every refused field, never an exception. A malformed field (a signature
  of the wrong length, a hash or address not in lowercase hex) fails the body
  instead (V-10), as the errors table says. Check 9 depends neither on the
  kernel version (V-12a) nor on the round's shape, so it runs for every config
  round that carries a delegation, including one the page cannot recompute
  otherwise (V-8), and it does not wait for the round's end: the delegation is
  fixed at the start.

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
  unused (The evidence). The heading is check 9's title ("9. Wallet link:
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
  `apps/verify/src/messages.ts`), are **staging drafts**, which may change
  before production offers the delegation, never the notice, which is the
  backend's. The page reads no clock for check 9: the expiry is compared with
  `acceptedAt`, never with the time.

### The signed actions (V-23)

Items 1 to 10 (item 8 over the closing rules the vendored document states, item
10 over the engine's signed close statement;
[the section](./verify-page/the-signed-actions.md)). Check 10 authenticates the
round's signed actions (`actions`, `transcriptHash`: their order, their chain
from the recomputed `T_0`, and their signatures, which must recover to the
action key the signed `newRound` names, under the registry pair check 3
selected), derives the played path and the picks from them, and compares the
verify API's replay with that derivation, so the path check 7 recomputes the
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
signed path check 10 authenticates (V-12 item 7: a round of more than one step
reaches V-6 when check 10 matches and check 7 recomputed its end). The section
holds the rules the documents settle and what is asked of the backend.

### A signed-start book round (V-24)

The body's `signedStart`, `receivedStarts`, and `startRefusal` are read under
the vendored verify API document (`verify-signed-start.ts`,
`round-evidence-start.ts`), and checks 5, 6, 7, and the new check 11 use them
with the configuration's `drawRegistryDomain` (V-3)
([How the page checks it](#how-the-page-checks-a-signed-start-book-round)). It
is the `block` rule's check for old rounds.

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
       player's.
     - **Earlier draw domains.** The page uses the configured (current)
       `drawRegistryDomain` only. Check 3 selects an earlier pair from the
       round's `domain` and `signer` alone, so it cannot tell apart earlier
       entries that differ only in `drawRegistryDomain`, and V-24 does not use
       an earlier entry's draw domain: a round signed under an earlier draw
       domain fails this check against the current one.

     A book round has no key delegation, so V-24 has no delegation check and the
     page always reports the session binding as not verified: the public record
     has no session field for a book round and the page holds none
     independently;

  2. checks that the revealed `s` hashes to the round's commitment (V-19's
     check 5) and that the signed `secretHash` equals that commitment;
  3. takes the signed `blockhash` of the signed `slot` as the block value
     (V-12's check 6: not checked against the chain, with an explorer link); it
     shows `slotSource` and labels the engine's fallback when it is `2`;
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
  `StartReceived` receipt may query the verify API with its `startHash` to see
  that the start was published (the document's `received_starts` check); that
  shows neither timely arrival nor acceptance. The registry record is written
  after the draw, asynchronously, and voids use the existing record path:
  confirmation gates neither the result, the payout, nor the next bet. It
  verifies the recorded draw, not whether the operator credited the payout; the
  Wrapper still shows the Snapshot's `formatted` payout. A round bound under the
  future-block mode keeps V-19's checks (legacy evidence).

#### How the page checks a signed-start book round

The labels and texts are staging drafts, as check 9's are. V-19's numbering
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
- **Check 6 (item 3)** is V-12's check 6 over the signed values: the signed
  `slot` is the block number and the signed `blockhash` the stored block value.
  It is "not checked": the page did not check that blockhash against the chain,
  and links the slot in a public explorer for the signed `cluster` (101, 102, or
  103; V-12). The page no longer compares the signed `cluster` with a pinned
  genesis hash. It shows `slotSource` and labels the engine's fallback when it
  is `2`.
- **Check 7 (item 4)** recomputes
  `SHA-256("RFC021/seed/v1" ‖ roundId ‖ blockValue ‖ s ‖ clientSeed)`
  (`bookSeedOf`, `kernel-v1.ts`, reached through the kernel's table), with
  `roundId` the registry `bytes32` of the round asked for, `blockValue` the
  value check 6 took (the signed `blockhash`, never the API's), `s` the revealed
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
  line `book.resultHash: not checked`, outside the check's panel (V-30), so a
  "matches" never implies the result binding was compared. Its note says the
  session is not verified (a book round carries no `keyDelegation`, V-18, so
  V-22 never applies to it, and the page holds no session of its own) and, for a
  drawn round, that the on-chain draw record is pending: the page does not read
  the draw registry yet, so that comparison is never failed. A configuration
  without `drawRegistryDomain` cannot check the signature, and check 11 fails,
  as the shell signs no start without one (W-75).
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

  Under the `player-seed` rule the engine's commitment names the book round's
  key, and check 13 checks the player's start against it
  ([V-38](./verify-page/the-player-seed-rule-set.md)). Check 11 and this section
  are the `block` rule's, for old rounds only; `drawRegistryDomain` stays the
  anchor for the old rounds' `StartIssued`.

### The look (V-25 to V-35)

A restyle of the page the sections above specify, with no change of check or
verdict text, adding each check's disclosure toggle and a Copy control for the
round id: the verify page as a receipt, the verdict first, then the summary with
a decorative fingerprint, then every check as one row that opens, light by
default and dark under `prefers-color-scheme`. The requirements are in
[the section](./verify-page/the-look.md): the theme and tokens (V-25), type,
sizes, controls, focus, and motion (V-26), the header, footer, and column
(V-27), the verdict card (V-28), the summary and the fingerprint (V-29), the
checks and their disclosure (V-30), the status badge (V-31), the forms and the
states without a report (V-32), the narrow layout (V-33), what the look may use
and its size cost (V-34), and the texts (V-35). The page keeps its
inline-style-free, image-free, font-free rule, and no SVG but the disclosure
chevron (V-34), so its policy and its release tooling do not change.

### The player-seed rule set (V-36 to V-41)

[The player-seed rule set](./verify-page/the-player-seed-rule-set.md) holds the
link's evidence (V-36), the rule-set table (V-37), the checks of a `player-seed`
round, the evidence against the engine's data, the record read (V-38 to V-40),
and a demo round (V-41).

### The batched record (V-46 to V-48)

[The batched record](./verify-page/the-batched-record.md) holds check 20 for a
round whose record is in a signed batch: which form applies (V-46), the
statements, paths, heads, and root it checks (V-47), and a declared incident
(V-48).

### The verifier status (V-42 to V-45, V-49)

[The verifier status page](./verify-page/the-verifier-status.md) shows what a
separate process, which keeps recomputing settled rounds from public data, last
reported: its address and its links (V-42), what each answer says (V-43), what
it shows (V-44), its refresh (V-45), and the declared incidents (V-49). It
recomputes nothing.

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
  full, in a monospaced face, wrapped, each with a copy control, whose own label
  then says "Copied" or, when the clipboard refused, "Not copied" (its name led
  by that word, the polite region saying it too). A comparison's badge sits at
  the end of its name's row, so the badges of a panel line up whatever the
  name's length. The page's language is English, the Wrapper's fallback language
  (it has no session to take a language from). The look (V-25 to V-35) keeps
  every rule above and sets its measures: text and glyph, never an icon file,
  and no SVG but the disclosure chevron; a 3 px focus ring; controls of 44 px
  and Copy (a small button) of at least 24 by 24 CSS pixels; reflow with no
  horizontal scroll at 390 px, 320 px, and 640 by 360; and contrast measured in
  both color schemes.

### Build and release (V-15 to V-17)

- **V-15. The source** is a new private app, **`apps/verify`**
  (`@intraverse/se-client-verify`): plain TypeScript and Vite like the Wrapper,
  `publicDir: false`, no runtime dependency outside the kit's allow-list. It
  depends on `signing`, `contracts` (runtime entry), and `play-client` (the
  verify API read); it does not need `snapshot`, since the verify API's body
  embeds no Snapshot; and it **never depends on `shell`** or the `contracts`
  test-only entry; the import-direction lint refuses both. As a new workspace it
  passes the add-a-package checks, and the packages spec, the dependency
  direction in `AGENTS.md`, the import-direction lint and its test, and the
  architecture memory are updated in the pull request that adds it.
- **V-16. The release artifact.** The page ships **inside** the Wrapper's
  release artifact, under `verify/`, so one digest and one attestation cover
  both and the deploy side has nothing new to pull. The release build extends
  the Wrapper's rules to it: SRI on its `<script src>` and `<link href>`, its
  files in the integrity manifest, the same file-type allow-list (with
  `verify/index.html` as the second allowed HTML file), no symbolic link or
  stray file, and an entry in `headers.json` for `/verify/*` with its own policy
  ([Security](#security)). The release dry run builds it in both copies and the
  digests must match. Its bytes **do not count** toward the Wrapper's budget:
  the size budget gets two measurements of its own, "verify output" (every file
  under `verify/`, uncompressed) and "verify page, gzip" (`verify/index.html`
  and every `.js` and `.css` file under `verify/`, each gzipped at zlib's
  default level and summed), checked by `pnpm check:size-budget`, the release
  dry run, and the publish step, with the same rules as the Wrapper's (a missing
  measurement fails). Their limits are 226304 and 72704 bytes (221 KiB and 71
  KiB). The budget is what keeps the page small enough to review and quick to
  load, so each raise is a recorded decision and the check stays strict
  ([Testing and CI](./client-kit/testing-and-ci.md)).
- **V-17. Same build for every environment.** Like the Wrapper, the page holds
  no environment value; it reads them from the configuration document (V-3).

## Errors and edge cases

| Situation                                                                                                                                                                                                       | Behavior                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| id with upper-case hex, or white space around it                                                                                                                                                                | normalized (V-4), then checked                                                                   |
| id that is a UUID but not v7, or not canonical                                                                                                                                                                  | refused by the pattern (V-4); no request                                                         |
| unknown round                                                                                                                                                                                                   | not found (V-9)                                                                                  |
| round not ended                                                                                                                                                                                                 | not recomputable (V-8), with "check again"                                                       |
| unknown `kernelVersion`                                                                                                                                                                                         | not recomputable (V-8), no derivation run                                                        |
| `canceled` without reveals                                                                                                                                                                                      | checks 5 to 7 "does not apply" (V-12)                                                            |
| `won` or `lost` without a reveal                                                                                                                                                                                | check 5 fails: mismatch (V-7)                                                                    |
| a round started under a block, with its block value                                                                                                                                                             | check 6 "not checked", the value and an explorer link shown; V-6 lists check 6 as not run (V-12) |
| a round started under a block, without a block value                                                                                                                                                            | checks 6 and 7 "not checked" (V-12)                                                              |
| an entropy chain the page has no explorer for                                                                                                                                                                   | check 6 without a link (V-12)                                                                    |
| body that fails validation                                                                                                                                                                                      | API error (V-10); nothing of it is shown as fact                                                 |
| a `createRoundAuth` signature that recovers to another signer or to the zero address, or whose `v` is not 27, 28, 0, or 1, or with a high `s` or an out-of-range `r`                                            | check 3 fails: mismatch (V-7), never V-10                                                        |
| a round's domain and signer that are no configured pair, or mix two (V-3b)                                                                                                                                      | check 3 fails: mismatch (V-7), against the current pair                                          |
| a listed earlier pair whose signature recovers to another signer (V-3b)                                                                                                                                         | check 3 fails: mismatch (V-7), under that pair                                                   |
| signature of the wrong length, or not lowercase hex                                                                                                                                                             | body fails validation: API error (V-10)                                                          |
| configuration document not fetched or not read                                                                                                                                                                  | configuration error with "try again" (V-3)                                                       |
| invalid configuration document                                                                                                                                                                                  | configuration error, no control; no request (V-3)                                                |
| offline, or a request blocked by the policy                                                                                                                                                                     | API unreachable (V-11)                                                                           |
| a read replaced by a newer one (submit, retry, back, forward, the form)                                                                                                                                         | the older API and chain requests are aborted; nothing of it shows                                |
| two checks fail                                                                                                                                                                                                 | every failed check is listed (V-7)                                                               |
| a book round that ended, every check passing, check 8 included                                                                                                                                                  | V-6: the payout and the label are check 8's                                                      |
| a book round that ended whose body carries no table, every check it can run passing                                                                                                                             | V-8's book reason: the payout and the won or lost result are not recomputed (V-20)               |
| a book round whose payout is one base unit off, whose label is `won` at multiplier 0 or `lost` above it, or whose bet is not a whole number of base bets                                                        | check 8 fails: mismatch (V-7)                                                                    |
| a config round of more than one step, every check passing, whose signed actions end it in a way the sources cover (a losing pick, a last pick, a cash-out, a time limit after a surviving pick)                 | V-6: the status and the payout are check 7's (V-12 item 7)                                       |
| the same, whose end they do not cover (a cash-out with no survived pick, a time limit with another closing action, a list that stops at a surviving pick with no time limit)                                    | V-8's `payout-not-recomputed`: the status and the payout are not recomputed                      |
| a config round of more than one step whose payout is one base unit off, whose status is `won` after a losing pick or `lost` after a cash-out, whose payout is above the cap, or whose bet is not the signed one | check 7 fails: mismatch (V-7)                                                                    |
| `book` with `createRoundAuth`, `readyHash`, signed actions, or `game.terms`                                                                                                                                     | body fails validation: API error (V-10, V-18)                                                    |
| neither `book` nor `game.terms`                                                                                                                                                                                 | body fails validation: API error (V-10, V-18)                                                    |
| a config round with `game.terms.maxMultiplierMilli` below 1                                                                                                                                                     | body fails validation: API error (V-10, V-21)                                                    |
| a book round without `drawn` or the table fields                                                                                                                                                                | read; shown as "not reported" (V-21)                                                             |
| `book.drawn` differs from `recomputed.draw`                                                                                                                                                                     | check 8 fails: mismatch (V-7)                                                                    |
| a table row whose `multiplierMilli` is not a multiple of 10                                                                                                                                                     | check 8 fails: mismatch (V-19)                                                                   |
| `book.table` absent (more than 250,000 rows)                                                                                                                                                                    | check 8 not checked (V-19)                                                                       |
| a field the document does not define, at any level, or an unknown check name                                                                                                                                    | body fails validation: API error (V-10)                                                          |
| `keyDelegation` on a book round, or malformed                                                                                                                                                                   | body fails validation: API error (V-10, V-22)                                                    |
| a delegation that does not recompute, or not canonical (V-22)                                                                                                                                                   | check 9 fails: mismatch (V-7)                                                                    |
| a delegation signature `signing` refuses (`v`, `r`, `s`, zero address)                                                                                                                                          | check 9 fails: mismatch naming it (V-22), not V-10                                               |
| a delegation whose notice is not in this page's list                                                                                                                                                            | check 9's item 5 "not checked"; never V-7 (V-22)                                                 |

## Security

- **The page recomputes; it does not trust the API's verdict.** If the API
  returns a verdict field, the page does not show it as the result; the result
  is the page's own checks. The trust anchors are the environment
  configuration's pinned values, as for the Wrapper, and the earlier pairs the
  same document lists (V-3b); nothing in an answer adds to them. The
  `RecordRootRegistry` address is the document's too (V-40, V-47).
- **No credential.** The page holds no key, no play token, and no launch code,
  and it touches none: it never imports `shell` and never reads the Wrapper's
  session. The round id is public.
- **The verifier status page shows a report, not a result.** It is the one place
  that shows a statement of the API as given
  ([V-42 to V-45](./verify-page/the-verifier-status.md)). Its text names
  SuperEngine as the one that runs the process and makes the statement, it never
  takes the proof's ✓ or green (V-28), and it changes no round's result: a
  round's result is still the round page's own checks.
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
  of `verifyApiBaseUrl` and of `recordEndpoint`), `frame-src 'none'`, and
  `frame-ancestors 'none'` (the page is not embedded), with the Wrapper's
  `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff`,
  `Permissions-Policy`, and `Strict-Transport-Security`, and its own
  `Cross-Origin-Opener-Policy: same-origin` (it opens no window). The form is
  handled by script, so `form-action 'none'` holds. No inline script or style;
  SRI on every script and stylesheet (V-16).
- **No third-party call, no persistence, no telemetry.** The page calls only the
  configuration document, the verify API, and the configured record endpoint. It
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

| Row   | Level               | What it proves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ----- | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| VT-1  | unit                | the round id: normalization, the schema's pattern (v7 only, canonical), the path parser for `/rounds/{id}` (empty, extra segments, encoded characters), and the URL the Wrapper builds (W-39); `verifyApiBaseUrl`'s rule, and the Wrapper's schema accepting it; V-3a in both validators: the page's own origin accepted, another host, scheme, or port refused (`environment-config.test.ts` of each app, and the shared documents of `tools/config-parity.test.ts`), and the verify page's policy built only from a same-origin value (`release.test.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| VT-1b | unit                | the kernel version (V-12a): kernel 1 runs the derivations, an unknown one shows V-8 and runs none; a `canceled` round without reveals shows checks 5 and 7 as "does not apply"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| VT-2  | unit                | each check of V-12 against the vendored vectors, each with a passing case and a case per failure: checks 1 to 4 against `created`, `ready`, and the `signature/` Snapshot vectors' `randomnessTarget` and signature verdicts; checks 5 and 7 (SHA-256, the seed, StepsDerive, Coin Flip's outcome) against the fairness kernel's public vectors (the SuperEngine fairness kernel, kernelVersion 1: `kernel/public/v1/seed`, `kernel/public/v1/shuffle-draw`, `kernel/public/v1/steps-derive`, and `kernel/public/v1/derive`, read through the `contracts` test-only entry as `kernelVectors.v1`), and `roundSecretHash` against `kernel/public/v1/round-secret-hash`, its `secret-length` refusals included; check 7's payout against all of `kernel/public/v1/coin-flip-payout`, with a refused term or bet a mismatch and the payout following the recomputed outcome (`coin-flip-payout.test.ts`, `outcome-payout.test.ts`); checks 5 and 7 of a config round of any shape through the page's own code (`fairness-run-steps.test.ts`: every vector of `kernel/public/v1/derive` replayed as the played path of a round, the seven under the reference seed through `recomputeFairness` with that seed's reveals and the two other seeds through `compareLosers`; a Cash or Crash `[3, 3, 4]` round built from `derive/board-3-3-4`, labelled as glue written by this page, that never reads "matches" without signed actions, with a tampered loser naming check 7; and check 7's steps payout, VT-19)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| VT-3  | unit                | the body's validation: a body that fails the page's validation (The evidence, from the verify API document) is an API error, never a partial result; amounts read as `bigint`; a field the document does not define fails the body at any level (a top-level `verified` included), and the API's `checks` are validated and unused: a `key_delegation` check is read under each of its three results, while such a check with an unknown result or none, or a check name outside the document's list, fails the body (`verify-body.test.ts`, `verify-body-invalid.test.ts`, `verify-body-closed.test.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| VT-3a | unit                | the abort of a read: the verify API port sends the read's signal, ends the request when it aborts, and answers `aborted` (neither V-10 nor V-11); the controller aborts the earlier read when a newer one starts or the form replaces it, shows nothing for an `aborted` answer, and drops a late answer of a replaced read; it is passed to `fetch` as a signal that is not aborted for the read that stands; the same signal reaches the checks of a found round (`verify`, `verifyRound`, `checkBlock`, the chain read): a newer read or the form ends the chain requests in flight, an aborted run shows nothing and is neither a failed check nor an `api-error`, an aborted chain call is not counted as an endpoint that disagreed or did not answer (it rejects with an `AbortError`, not `too-few` or `hash-mismatch`), a call is not sent when the signal is already aborted, an abort during the recompute of checks 5 and 7 rejects too, the caller's signal keeps no listener after a call resolves, fails, times out, or aborts, and a timeout stays "no answer"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| VT-4  | component (jsdom)   | every state V-4 to V-11 (V-6's payout shown as recomputed, V-8's voided, refused, and book reasons included, the book reason with the result and payout labeled as the API's, a `won` or `lost` book round at V-6 with its payout labelled as the game's full payout) and the configuration error renders its heading, text, and control, with no inline style; values from the body render as text. jsdom component tests; the axe scan is in the browser rows (VT-7), as for the Wrapper                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| VT-5  | e2e, browser        | against the e2e fake of the verify API: paste a round id and see it matched; open a round's URL directly; a tampered field gives a mismatch naming the check; not found; an API error; the API unreachable (the route aborted); a round not yet ended; a round of a kernel version the page does not know (V-8); a book round's `won` and `lost` (V-20) reach V-8's book reason, never V-10, and a tampered copy names check 5, 6, 7, or 8 (built: `verify-page-book.spec.ts`); with the vendored one-row table (`book-table-commitment/one-row`) the lost book round reaches V-6 and a payout one base unit off or the label `won` at multiplier 0 names check 8; the backend's recorded `won` and `lost` rounds match with checks 5 and 7 recomputed (the payout included, shown without "not checked"), and a tampered copy of each (its loser, its payout, its round secret) names check 5 or 7; a round of another shape than one step of two options, closed by the vendored signed cancel, carries no reveal (the canned round of one step with three options), so check 7 is not checked and it reaches V-8's `payout-not-recomputed` reason                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| VT-6  | e2e, browser        | from the Wrapper: after a round ends, the verify link opens `<verifyBaseUrl>/rounds/{roundId}` in a new page and that page reaches V-6; after a book round ends (T-24's round), the link's page reaches V-8's book reason, never V-10. Built: `verify-link.spec.ts` (a win, and T-24's round won; the configuration points `verifyBaseUrl` at the Wrapper's origin plus `/verify`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| VT-7  | e2e + audit         | accessibility (V-14): axe on every state, keyboard-only use of the form and the retry, focus after a submit, live regions, 200 % zoom. Built: `verify-page-accessibility.spec.ts` (axe in 15 cases), `verify-page-book.spec.ts` (axe on V-8's book reason) and `verify-page-keyboard.spec.ts` (keyboard, focus, live regions, indicator, zoom)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| VT-8  | e2e + build check   | the policy and SRI: the page loads with the `headers.json` policy and no violation, every script and stylesheet carries `integrity`, and no request leaves the configured origins. Built: `verify-page-policy.spec.ts` against the built bundle's own `headers.json` (see the e2e section)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| VT-9  | release dry run     | the page is inside the artifact under `verify/`, two builds give one digest, and its two size measurements are reported and held to their own limits, apart from the Wrapper's                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| VT-11 | unit                | book rounds (V-18 to V-21; `book-body.test.ts`, `book-table.test.ts`, `book-terms.test.ts`, `book-checks.test.ts`, `book-draw-check.test.ts`, `book-verdict.test.ts`, `weighted-draw.test.ts`, `table-commitment.test.ts`, and the book patterns in `tools/verify-api-patterns.test.ts`): a body with `book` is a book round and one with `book` and `createRoundAuth`, `readyHash`, signed actions, or `game.terms` (the empty terms with zeros included) is an API error, as is one with neither `book` nor `game.terms`, or a config round whose `maxMultiplierMilli` is 0; each book field's validation (V-21), a present and malformed one failing the body, an absent one not, `int64` values above 2^53 − 1 failing, and `index`, `entryCount`, and `totalWeight` a `bigint`, and `multiplierMilli` kept as base-10 text, read as `bigint` only where compared (check 8) or formatted (V-20); `multiplierMilli` and `totalWeight` capped at 78 digits; checks 2 to 4 "do not apply" and never counted as passed; check 5 (`roundSecretHash`, against `kernel/public/v1/round-secret-hash`, and `seedHash` only when present) and check 7's seed against `kernel/public/v1/seed`; check 6 with an unlisted source and with another `entropy.chainId`; check 8 "not checked" with its reason, its agreement with `recomputed.draw` leaving it so, and a disagreement failing it; the verdicts of V-20 (not ended, voided, refused, unknown kernel, `won` and `lost` at V-6 when check 8 matched and at V-8's book reason when it is not checked, `canceled` at V-6); check 8's payout and label over all of `kernel/public/v1/book-draw`'s payouts and payout errors (`weighted-draw.test.ts`) and through `verifyBookRound` (`book-draw-check.test.ts`): a payout one base unit off, `won` at multiplier 0, `lost` above 0, a payout that floors to 0 still `won`, a bet not divisible by the cost refused, a bet beyond 2^64 and beyond 2^128 − 1, a fractional cost, a missing `payout` or `book.cost`; the result and payout labeled as the API's                                                                                                                                                                                                                                                                    |
| VT-12 | unit + e2e          | `earlierPins` (V-3b): check 3 under the current pair and each earlier pair, the same verdict, the detail naming the pair; a validly signed mix of two pairs in both directions, a pair not listed, an empty or absent list, and a listed pair whose signature recovers to another signer all fail, with no trust from the answer's own domain and signer; address case (`auth-checks-earlier-pins.test.ts`, `render-earlier-pins.test.ts`), each with the round's verdict (`verify-round-earlier-pins.test.ts`: the same verdict under an earlier pair, and a mismatch naming check 3 for a mix and for a listed pair recovering to another signer); in a browser, from the configuration document to the rendered check (`verify-page-earlier-pins.spec.ts`: "a round under a listed earlier pair matches, and check 3 names the pair", "a round whose pair is not listed does not match"); the page's validator (`environment-config-earlier-pins.test.ts`); the Pages tool writing the list to the verifier's document only and refusing a malformed entry, the current pair, and a repeat (`pages-config-earlier-pins.test.ts`); the page and the tool judging alike, and the Wrapper refusing the field (`tools/config-parity.test.ts`). No backend vectors: the vector's own pair plays the earlier one                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| VT-16 | unit + component    | the key delegation (V-22: `key-delegation-check.test.ts` (the items, the refusals, and the list), `key-delegation-check-zero-address.test.ts` (a signature that recovers to the zero address), `key-delegation-vectors.test.ts` (the `key-delegation/v1` vectors replayed, each refused one failing on the comparisons it names), `verify-round-delegation.test.ts` (check 9 in the run and the verdict), `verify-body.test.ts`, `verify-body-closed.test.ts`, and `verify-body-maximal.test.ts` (the reading), `render-delegation.test.ts` (the display), the patterns and check names in `tools/verify-api-patterns.test.ts` and each reader's fields against the document's `properties` in `tools/verify-api-fields.test.ts`, and in a browser `verify-page-key-delegation.spec.ts` (V-6 and V-7 with check 9, each with an axe audit)): the vendored `valid/coinflip-active-key-delegation` vector's object, mapped into a body, passes items 1 to 5 (`en-draft-1`, `pending` in the list); each item fails alone (a changed byte of `notice`, `noticeHash`, `actionKey` against `newRound`, `sessionId`, `expiry`, `wallet`, or `signature`; the signature in its high-`s` or `v` 0 form, which recovers but is not the published canonical form; `expiry` equal to `acceptedAt`; a `noticeId` other than the list's); a notice not in the list with a good hash and signature passes with item 5 "not checked", never V-7; a notice the list holds as `retired` (a test list) still verifies; a round without `keyDelegation` has no check 9; check 9 does not wait for a round not ended, runs for a round of another shape, and waits only for item 3 on a round not bound yet; a body with both `book` and `keyDelegation`, any other unknown field at any level, or a check `name` outside the document's list fails the body (V-10), while `keyDelegation` and `key_delegation` are accepted, and a body with every optional field the document defines is read; a value `signing` refuses is a mismatch whose note names every refused field; the display (the wallet, the notice as text, its status, the dates beside their seconds, each item's comparison) in V-6 and V-7, and an axe audit; the configuration validator judging `signingPageOrigin` and `acceptPendingNotices` as the Wrapper's does (T-46) |
| VT-17 | unit + e2e          | the signed actions (V-23, items 1 to 10: `signed-actions-check.test.ts`, `signed-actions-limits.test.ts`, `signed-closing.test.ts`, `signed-close-authorization.test.ts`, `signed-close-vectors.test.ts`, `recorded-steps-check10.test.ts`, `signed-grammar.test.ts`, `signed-path.test.ts`, `signed-replay.test.ts`, `fairness-run-signed-path.test.ts`, `verify-round-actions.test.ts`, `verify-verdict-actions.test.ts`, `render-actions.test.ts`, `render-close-authorization.test.ts`, `render-verdict-actions.test.ts`, and the rows of `verify-page-recorded.spec.ts` and `verify-page-actions.spec.ts`; [the section's test plan](./verify-page/the-signed-actions.md#test-plan-vt-17)): items 1 to 10 of check 10 (item 10 over the six vendored `closeRound` rounds, the recorded steps bodies' close statements, and ephemeral keys for its negatives) against the vendored signing vectors, page-written lists on the vendored `derive` terms, and the recorded Coin Flip rounds, a case per failure, check 7 reading the signed path, the verdict and V-8's `actions-not-checked`, and the browser rows                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| VT-18 | unit + component    | the audit hardening: check 7's bet against the signed `newRound` (V-12 item 7; `fairness-run-bet.test.ts`, `outcome-payout.test.ts`: a dishonest bet with its payout, another currency, and no signed authorization fail closed), the qualified "matches" (V-6a, a canceled book round's; `book-verdict.test.ts`, `render-qualified.test.ts`), the record read's request options, status, and size cap (`chain-read.test.ts`), the record endpoint's origin rule and loopback in `local` only (V-3c; `environment-config-loopback.test.ts`), and the escaping of text from the network (`display-text.test.ts`, `render-qualified.test.ts`, `render-delegation.test.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| VT-19 | unit + e2e          | the steps payout (V-12 item 7): all 16 vectors of `kernel/public/v1/steps-payout` replayed with their own values (`steps-payout-vectors.test.ts`: every step's node, `multiplierMilli`, payout, and `rtp`; the page's own domain refusals); the end the signed actions give (`steps-end.test.ts`: a losing pick, a last pick, a cash-out, the time limit at the bet and below it, and each end the sources do not cover); check 7 over the page-written `[3, 3, 4]` rounds (`steps-outcome-check.test.ts`, `steps-outcome-tamper.test.ts`, `steps-outcome-uncovered.test.ts`: the status, the signed bet, the payout, and the tampers: a payout one base unit off, `won` with a losing pick, `lost` with a cash-out, a payout above the cap, another bet, a missing payout); the five recorded bodies `verify/v1/<case>` through the page's own check functions with checks 2 and 6 as stand-ins, each reaching "matches" with a tampered copy naming check 7 (`recorded-steps-payout.test.ts`); the verdict in those tests, and the display (`render-steps.test.ts`: V-6 with the full-payout label, V-8's text for a steps round); e2e (`verify-page-actions.spec.ts`): the canned round of one step with three options, closed by the vendored cancel, carries no reveal, so check 7 is not checked and it reaches V-8's `payout-not-recomputed` with the signed path. There is no e2e row of a multi-step round with signed picks: the e2e suite holds no signing code (VT-17)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| VT-20 | unit                | a signed-start book round (V-24; `signed-start-vectors.test.ts`, `signed-start-checks.test.ts`, over the page-written fixture `fixtures/signed-start-round.ts`, a start signed by an ephemeral key): `kernel/public/v1/book-seed` replayed through `bookSeedOf`, with its `block-value-length` and `secret-length` refusals; the `player-start/v1` vector read from a verify body through check 11 (its round, currency, stake, signer, `startHash`, and `resultHash`, `slotSource` 2 labelled the engine's fallback) and its seed equal to the book-seed set's first; end to end through `verifyRound`, checks 5, 7, 8, and 11 matching, check 6 "not checked" with the signed blockhash and its explorer link, and V-6 listing check 6 as not run; a start field signed otherwise than the round used fails only its check (`round`, `currency`, `stake`: 11; `secretHash`: 5; `clientSeed`: 7), as do another `book.actionKey`, another draw domain, a configuration without one, a non-canonical signature (refused, never thrown), and another `book.resultHash` (11); without `book.resultHash` nothing is compared and the on-chain record stays pending; a signed `blockhash` that is not 32 bytes fails the body's read, and a start without `entropy` leaves check 5 missing (`signed-start-refusals.test.ts`, which also holds `slotSource` 0 and 3, a high-`s` signature (refused and shown), a signature of the wrong length and a start beside a `keyDelegation` (the body refused, V-10 and V-18)); a drawn round without `book.resultHash` shows that row as "not checked"; a void without a start (`START_TIMEOUT`) checks its secret's commitment and nothing else; a drawn round without a start fails check 11; a book round without the signed-start fields has no check 11                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| VT-21 | e2e, browser        | a signed-start book round in a browser (V-24; `verify-page-signed-start.spec.ts`, the fake verify API's `verify-signed-start-rounds.ts`, tested in `fake-verify-book-rounds.spec.ts`), with the configuration pinning the `player-start/v1` vector's `drawRegistryDomain`: the vector's start as `signedStart` and `receivedStarts`, its seed by `kernel/public/v1/book-seed`'s formula (the harness's own SHA-256): check 11 matches (round, currency, stake, signer, `resultHash`), check 5 matches, and the client seed and `startHash` are shown; a tampered signed stake or `book.actionKey` fails check 11 and the round does not match. Check 6 is "not checked" with the signed block value, and no request leaves for a chain. Chromium run; Firefox and WebKit in CI, where `page.clock` may differ                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| VT-22 | component + e2e     | the look (V-25 to V-35; [the plan](./verify-page/the-look.md#test-plan-vt-22)): the stylesheet's tokens, ring, `rem` sizes, and reduced motion; the verdict card, the disclosure of each check (a passing one closed and in the DOM, a failing one open), the badge's glyph and label, and no `svg`, `img`, or `style`; axe with color contrast in both schemes; no horizontal scroll at 390 px, 320 px, and 640 by 360                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| VT-10 | unit (source check) | `apps/verify`'s sources never reference `navigator.locks`, `BroadcastChannel`, `localStorage`, `sessionStorage`, `indexedDB`, `caches`, `document.cookie`, `Worker`, `SharedWorker`, or `serviceWorker` (the shared-origin rule), and its `<meta>` policy carries `worker-src 'none'`. Built: `tools/shared-origin.test.ts` scans every non-test source and HTML file of `apps/verify` as text, comments and strings included, for each name as a whole word (`locks`, `cookie`, and `cookieStore` included), with a case per name; the `<meta>` part is checked in `apps/wrapper/src/release-verify.test.ts`, which feeds the page's `index.html` through the release step, and the source HTML itself is checked for no inline script or style and no policy of its own                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| VT-26 | unit                | check 6 from the stored value (V-12): `verify-round.test.ts`, `book-checks.test.ts`, `signed-start-checks.test.ts` and `render-report.test.ts` hold that it is "not checked", never "matches", shows the stored value and its block number, links Solana mainnet-beta, testnet and devnet blocks and no other chain, makes V-6 list check 6 as not run, and leaves check 7 "not checked" when the round has no value; the configuration refuses the removed fields (`environment-config.test.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| VT-23 | unit                | the checks of a `player-seed` round (V-38, checks 12 to 20), each against the vendored `round-commitment/v1` and `player-start/v2` vectors and the kernel's `round-seed` file, positive and negative; the rule-set table, including a disagreement between the evidence and `startRule` (V-37); the contract record's outcomes over recorded fixtures (V-39) and the configuration field's validation (V-40); a demo round's pins, check 20 and verdict (V-41)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| VT-24 | unit                | the link's fragment (V-36): the size bound, validation field by field, fuzzing with malformed and oversized input, the removal from the address bar after reading, and that no request the page makes carries any part of it                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| VT-25 | e2e, browser        | the verify page for a `player-seed` round with evidence in the link and without it, with a missing record ("record not written yet"), with a differing record, and with engine data that differs from the evidence (each difference fails the round), on the recorded bodies the contracts package vendors                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| VT-27 | unit + component    | the verifier status page (V-42 to V-45; [the plan](./verify-page/the-verifier-status.md#test-plan-vt-27-vt-28))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| VT-28 | e2e, browser        | the same in a browser (`verify-page-status.spec.ts`; [the plan](./verify-page/the-verifier-status.md#test-plan-vt-27-vt-28))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| VT-29 | unit                | the batched record (V-46 to V-48; `record-leaf.test.ts`, `verify-records.test.ts`, `root-codec.test.ts`, `batched-record.test.ts`, `batched-record-window.test.ts`, `batched-record-states.test.ts`, `batched-record-root.test.ts`, `batched-record-attacks.test.ts`, `batched-close.test.ts`, `batched-verdict.test.ts`, `batched-registry.test.ts`, `record-leaf-vectors.test.ts`, `recorded-batched.test.ts`): the published leaves and trees, the two recorded rounds with the contracts' own answers, every outcome, the attacks, the window's bounds, and check 10 over the `closed` statement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| VT-30 | e2e, browser        | a batched round in a browser (V-46 to V-48; `verify-page-batched-record.spec.ts`): the root on chain, the record signed and not yet in a batch, a forged statement, and a declared incident, with axe                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |

**The e2e fake of the verify API** joins the fake Play API in the e2e harness: a
route at the configured verify API base on a `.test` origin, answering
`GET /verify/v1/rounds/{roundId}` from canned rounds, in the vendored verify API
document's shape, built from the vendored vectors (a matching round, a tampered
copy, an unfinished round, a `canceled` round without reveals, an unknown kernel
version, a game of one step with three options (its payout and status are not
recomputed, V-8), and, for a book round `won` and `lost` and a tampered copy of
each), the not-found answer for an unknown id, a scripted error, and an abort
for the unreachable case. It is hermetic like the rest of the harness: no real
network, and a request to any other origin fails the test.

## References

- [wrapper.md](./wrapper.md): W-39 (the verify link), W-84 (the checks this page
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
