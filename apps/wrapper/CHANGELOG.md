# @intraverse/se-client-wrapper

## 0.1.0

### Minor Changes

- [#164](https://github.com/IntraverseGame/se-client-kit/pull/164) [`4d5031a`](https://github.com/IntraverseGame/se-client-kit/commit/4d5031ad817cb372c4548d9a198a95c04ad45b3b) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Frame a game at the path of its page on its origin, so several games can share
  one origin. `redeemLaunchCode` returns the redeem answer's optional `gamePath`
  when it has one, and throws a `ProtocolError` for one that breaks the Play API
  document's rule (1 to 255 characters, starting and ending with `/`, segments of
  unreserved characters, never `.` or `..`). A `PlaySession`'s accepted
  `mountGame` result adds `gamePath` (`/` when the answer has none), and the
  Wrapper frames `gameOrigin` + `gamePath` with its `parentOrigin`. Origin checks
  are unchanged: messages are still matched by the game origin only.

- [#109](https://github.com/IntraverseGame/se-client-kit/pull/109) [`5ee010a`](https://github.com/IntraverseGame/se-client-kit/commit/5ee010a3b7345bdbc5aa1e4b015f95c7de4ba8ac) Thanks [@mimshins](https://github.com/mimshins)! - When the page becomes visible again at `idle` or on a round's
  result, the Wrapper reads the Snapshot once (after a 1 s debounce), so a deposit
  made in another tab shows before the next start. It is not a poll: one read per
  return, none in a state that polls or shows a problem, and a failed read shows
  nothing. A Snapshot whose `version` is not higher than the shown one is still
  ignored (W-29).

- [#161](https://github.com/IntraverseGame/se-client-kit/pull/161) [`75a5e3d`](https://github.com/IntraverseGame/se-client-kit/commit/75a5e3d4a1601b363de505f0c227415869bfd33f) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper plays a book round ([#146](https://github.com/IntraverseGame/se-client-kit/issues/146), W-54 to W-56): `idle`, `starting`
  ("preparing the round", polled), and `won` or `lost` with the result, the
  payout as the Snapshot's `formatted` (on `lost` only when `payout.value` is
  above 0, and never computed from the draw's multiplier), the round id, the
  verify link, and the next bet. Beside the bet selector it shows the mode's
  "Return to player: <p>%" from `config.rtp.decimal` by string operations only,
  and nothing when `rtp` is absent. The game frame is shown as on any round
  (W-57), inert: the game plays the draw back with no input beside the result,
  and stays in place through the next round's start (W-55). A changed round
  covers the frame, and a result whose `playback` copy failed closed covers it
  with "The game can't show this round." until a Snapshot whose copy succeeds. A
  changed round that is over shows its result with "This round failed
  verification." beside it, and the result heading takes focus when a poll brings
  the result of the book round the player just started. A changed session (W-53)
  shows "this round failed verification" with the detail "The game changed during
  this session. Reload to continue.", final until a reload, with the lobby control
  only (W-49f).

- [#64](https://github.com/IntraverseGame/se-client-kit/pull/64) [`41893b7`](https://github.com/IntraverseGame/se-client-kit/commit/41893b7b30142424ed46f2534d52a394c74da0fc) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper shows and reads the shell's required cancel (W-25, W-26, W-33,
  W-35). While the cancel is `settling`, the Snapshot is polled with the usual
  backoff and slow rate, also when the round shows `active` and through the
  round's failed verification, a typed error, or a rejected read; in
  `check-later` the fast poll stops and one background read runs every 30 s,
  with a "check again" control that reads once; the poll stops once the cancel is
  `ended`, `not-taken`, or `sent`. `check-later` shows "Still resolving — contact
  support" beside the failed verification, with the round id and the verify
  link; `ended` shows a neutral "Round ended" with the round id, the verify link,
  and a new round, and no result claim, after one more read for the current
  balance (a failed one keeps the round's balance, with no error); a `canceled` result of the shell's own
  cancel reads "This round failed verification and was canceled."

- [#48](https://github.com/IntraverseGame/se-client-kit/pull/48) [`f7661b4`](https://github.com/IntraverseGame/se-client-kit/commit/f7661b49856cb8b6822cf95fea6d2e7930fe66e4) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper boots from its environment configuration document and renders from
  validated Snapshots. At boot it reads the document (no credentials, no cache),
  validates it against the Wrapper's schema with the shell's chain rules, and
  refuses to start on an invalid one: `production` with `minRpcQuorum` below 2, a
  source with fewer endpoints than `minRpcQuorum`, an unknown field, or a
  malformed URL or origin list. It renders all seven statuses, the typed errors,
  and the degraded states; polls while `starting` or `resolving` with backoff and
  a "taking longer" notice; shows the connection-problem state without losing
  the round; and keeps the round id, a copy control, and the verify link after a
  round ends until the player starts another. Status changes go to a polite live
  region and errors to `role="alert"`; a poll moves focus only in W-46's named
  cases. The release build adds Subresource Integrity to the page's script and
  stylesheet, a `<meta>` Content Security Policy, a `headers.json` with the
  recommended headers, and an `integrity-manifest.json` of every file, then reads
  the written output back and fails unless it holds only regular files (no
  symbolic link), exactly the manifest's files with their hashes, and only allowed
  types: scripts and stylesheets a page loads with integrity, the manifest and
  headers JSON, and `index.html` and `verify/index.html` as the only HTML (there
  is no public directory, and a dynamic `import()` chunk, another HTML spelling,
  or an SVG is refused).

- [#217](https://github.com/IntraverseGame/se-client-kit/pull/217) [`aa5da64`](https://github.com/IntraverseGame/se-client-kit/commit/aa5da647de96b140f58808a53be2d5cb2a7e50b9) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The control bar, version 2 (RFC-005, decided 2026-11-30): one dark line of
  2.75rem controls, the menu (the lobby and the deposit, and this session's time
  and rounds, no amount), the balance, a bet stepper over the same options the
  chips offered (a `spinbutton` whose value is the option's index; plus and MAX
  stop at the highest affordable option), the status slot with a fairness chip
  that says what the browser checked ("How it's checked", "Checking", "Checked
  before play", "Checked (dev)", "Not verified", or "Recorded" on a book round;
  never "Verified"), and one start control of one width, with a state edge along
  the bar's top. Space starts a round while the focus is on the bar itself. The
  light theme is gone.
  
  On a wide screen the bar floats over the stage: a game that declares the
  `inset` capability gets the whole stage and the band the bar covers; any other
  game keeps its frame above a neutral apron. The bar docks under the stage on a
  narrower screen or when less than the stage's minimum of the game would show.
  For operators: the lobby and the deposit moved into the bar's menu (the lobby
  stays visible when the session ended), and `resize` now depends on the game's
  capability, so it may change once after the game's `hello`.
  
  The environment configuration gains the optional `autoplay` field
  (`{ counts, minIntervalMs }`): with it, book rounds offer autoplay, which the
  shell runs and stops; a malformed field refuses the document
  (`invalid-autoplay`). Without it there is no autoplay.

- [#321](https://github.com/IntraverseGame/se-client-kit/pull/321) [`410d0be`](https://github.com/IntraverseGame/se-client-kit/commit/410d0bee7eaa92d450dc7bd37353b4a721fa4f3d) Thanks [@mimshins](https://github.com/mimshins)! - The environment configuration document has a new optional field,
  `drawRegistryDomain`: the draw registry's EIP-712 domain (`chainId`,
  `verifyingContract`) under which a book round's signed start will be checked and
  signed (RFC-008, W-75). It follows `registryDomain`'s rule: a chain id from 1 to
  2^53 - 1 and a non-zero contract address; a malformed one makes the Wrapper and
  the verify page refuse the document. A document without it stays valid, and
  nothing uses the field yet. The Pages configuration tool takes it in
  `PAGES_CHAIN_PINS` and writes it into both sites' documents right after
  `registryDomain`, and an `earlierPins` entry may carry one; an entry that equals
  the current pair, its draw domain included, is still refused.

- [#319](https://github.com/IntraverseGame/se-client-kit/pull/319) [`c1c3f1d`](https://github.com/IntraverseGame/se-client-kit/commit/c1c3f1d8e0710c97f6d94f37418d096bc85c250d) Thanks [@prhdm](https://github.com/prhdm)! - The Wrapper shows the player's earlier round after a relaunch. `play-client`'s
  `redeemLaunchCode` returns the redeem answer's optional `previousRound` (a round
  id, a status, and `closeReason` and `payout` when present) when it meets the Play
  API's design, and drops one that does not without failing the redeem; its answer
  type is `RedeemedSession`. The shell's session gives it as `previousRound()`,
  fixed at the open. At `idle` the Wrapper words it by its status as of the launch,
  led by "As of launch", with the round's id, a copy control, and the verify page's
  link, until a round of the page shows; nothing is stored.

- [#251](https://github.com/IntraverseGame/se-client-kit/pull/251) [`c268136`](https://github.com/IntraverseGame/se-client-kit/commit/c2681365be2bed15eb68df767da59bb1c8a78078) Thanks [@prhdm](https://github.com/prhdm)! - The environment configuration document has a new required field,
  `entropyChainKind`: each entropy source's kind, `"evm"` or `"solana"`,
  cross-checked with the source's key and `entropyChainId` (a `solana` source is
  keyed `solana` on cluster 101, 102, or 103; an `evm` source never uses those
  numbers). The Wrapper and the verify page refuse a document without it, and a
  `production` document whose `solana` source is not on mainnet-beta, 101
  (`production-cluster`). The Pages configuration tool takes the field in
  `PAGES_CHAIN_PINS`, and its production mode applies the same rule through the
  validator. Update every environment's configuration document in the same
  release as this one.

- [#92](https://github.com/IntraverseGame/se-client-kit/pull/92) [`51e45af`](https://github.com/IntraverseGame/se-client-kit/commit/51e45afb1ae429dfda07d161b9cb76ad7f5003a4) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper runs the operator launch contract (`se.operator/1`). A framed
  Wrapper opens no session, redeems nothing, signs nothing, mounts no game, and
  offers no control until the operator page's `hello` is accepted; with no valid
  `hello` within 10 s of the configuration's validation it shows the
  configuration-error state, finally. Only direct embedding is supported: a page
  framed through another page is refused, and where `location.ancestorOrigins`
  exists it must hold exactly one origin on `operatorOrigins`. Each refusal logs
  `embedding.refused` with its reason only (`nested`, `operator-not-allowed`, and
  `handshake-timeout` are new). Once accepted, the Wrapper tells the operator page
  its content's height (`resize`).
  
  The lobby and deposit are the player's own links to the Snapshot's
  `context.links`, offered only in the states that allow them: the lobby (on an
  `operatorOrigins` origin) navigates the operator's page, and the deposit opens a
  new page with no opener and no referrer. Neither is offered while a round is in
  play or while a start or cash-out call is in flight. A configuration whose
  `operatorOrigins` holds a game origin or the Wrapper's own origin, or whose
  `gameOrigins` holds the Wrapper's own origin, is refused.

- [#207](https://github.com/IntraverseGame/se-client-kit/pull/207) [`a66cde6`](https://github.com/IntraverseGame/se-client-kit/commit/a66cde699e684a89ac43ec01d6214e2c48b3306d) Thanks [@amirosein-union](https://github.com/amirosein-union)! - A framed Wrapper no longer needs the operator page's `se.operator/1` `hello`
  where the browser proves who embeds it: when the page is not nested and
  `location.ancestorOrigins` holds exactly one origin on `operatorOrigins`, the
  session opens without waiting, the Wrapper posts `welcome` once to that origin,
  then `resize` (ADR-011). Where `location.ancestorOrigins` is missing, `hello` is
  still required within 10 s (`handshake-timeout`). A masked or empty list, more
  than one entry, an unlisted entry, and nesting are refused as before, and a
  `hello` that arrives is still checked and answered. Operator pages that already
  send `hello` need no change.

- [#58](https://github.com/IntraverseGame/se-client-kit/pull/58) [`a6a8ff6`](https://github.com/IntraverseGame/se-client-kit/commit/a6a8ff656d7a6b1fce56dc493479cbc3cbdab1fc) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper opens a session. Its entry takes the launch code out of the URL
  fragment before any request (the configuration document included), and once
  the configuration is accepted it opens the session through the shell: no code
  or a refused or lost redeem shows the session-ended state, another tab holding
  the session and a browser without Web Locks each show their own state, and none
  of them sends anything more. The bet selector starts a round with the Snapshot's
  own `Amount` fields; an `active` round is shown as being checked until the
  shell's W-26 checks pass, and as "this round failed verification", "could not
  verify the chain", or out of sync when they do not; the cash-out control is
  offered only when the shell offers it, and a second start or cash-out click
  while one is in flight does nothing (the shell refuses it too). Polling follows
  the shell's `isRoundOver`. The game iframe is mounted, sandboxed and titled, on
  the session's game origin D (the redeem answer's `gameOrigin`) with
  `?parentOrigin=<the Wrapper's origin>` only once the shell's bridge accepted D.
  The tip check's JSON-RPC transport is added. Operator embedding (W-49a, W-49c):
  a framed Wrapper opens no session unless it is framed directly, any
  `location.ancestorOrigins` holds exactly one origin, on `operatorOrigins` (a
  masked entry or an empty list refuses), and the operator handshake completes. A
  refusal shows the configuration-error state and logs `embedding.refused` with
  its reason code; the launch code is then discarded, as it is when the
  configuration is refused. The reduced-motion rule also stops the progress icon's
  animation.

- [#326](https://github.com/IntraverseGame/se-client-kit/pull/326) [`15f955e`](https://github.com/IntraverseGame/se-client-kit/commit/15f955eb34f1b8fa6f341be3c695e477d55dec96) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper shows the signed start of a book round (W-77, W-81, RFC-008). The
  round receipt's popover gains a "Signed start" section: the client seed in full
  and whether it is the player's or generated, the slot and whether it came from
  the player's device or the engine's fallback (with the "not independent"
  indicator under a quorum of 1), whether the engine's receipt was checked, and
  the backend's refusal of the start with its code and detail as data. A round
  with no signed start shows its details as before. A round that signed no start
  now names why: "This round's signed start could not be checked.", "The start
  did not arrive in time.", or "Could not verify the chain"; these words are
  provisional until reviewed. In a book game the menu has "My seed": a field for
  64 hex digits (`0x` optional, any case) with "Set seed" and "Clear seed", which
  sets the player's client seed for the next book round only and reads empty once
  a signed start has used it.

- [#257](https://github.com/IntraverseGame/se-client-kit/pull/257) [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583) Thanks [@mimshins](https://github.com/mimshins)! - The wallet signing page ships inside the Wrapper's release, under `signer/`,
  for the wallet delegation (RFC-006, ADR-012). It is the only page of the kit
  that talks to a wallet, and each environment serves it on its own origin, on
  another registrable domain than the Wrapper's; the Wrapper's own site never
  serves it. Opened by the Wrapper as a popup, it answers only its opener, reads
  its own configuration document (`environment`, `wrapperOrigins`, and the
  optional `acceptPendingNotices`, refused in production), takes one request,
  and signs only a notice its own copy of the `key-delegation/v1` notices holds.
  It finds wallets through EIP-6963 only, lists them by name, and asks the one
  the player picks for `eth_requestAccounts` and `eth_signTypedData_v4` over
  the `KeyDelegation` typed data, then asks it to forget the connection, and
  posts the signature (or the reason there is none) to the Wrapper. A wallet
  port allows those calls and `wallet_revokePermissions` with exactly their
  expected parameters, and nothing else. The page keeps and logs nothing, its
  policy has no image source and no frame ancestor, and the release build
  refuses a `Cross-Origin-Opener-Policy` header in any rule of `headers.json`,
  which would cut the signing window's opener. The release adds the page's files
  to its integrity manifest, puts SRI on its script and stylesheet, allows
  `signer/index.html` as a third HTML file, and holds the page to a size budget
  of its own.

- [#184](https://github.com/IntraverseGame/se-client-kit/pull/184) [`d09f163`](https://github.com/IntraverseGame/se-client-kit/commit/d09f163c7c393f8adb081d9a508379908a6d362e) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The Wrapper is one screen (W-57, W-58, RFC-004). The game frame shows from its
  mount, in one place at one size for the whole session, over one control bar
  that changes in place, two rows high from 52rem: the status line (an error
  shows after its heading, as one line, in the place of its detail), the primary controls,
  and the lobby and deposit on the first row, the round line on the second. The
  round line shows the round id shortened to "…" and its last eight characters; its
  title and its text for screen readers are the full id, and "Copy round ID"
  copies the full id. The frame takes input only in a
  playable round (`active`, held by the shell, verdict `ready`); in every other
  state it is `inert`, under a translucent scrim while the round is checked, or
  an opaque cover in a state that stops the round. The final states (the
  session ended, another tab, a changed session) hide it behind the cover. The
  start control reads "Place bet" at `idle` and "Play again" beside a result;
  "Cash out" shows the multiplier beside it, or the amount the Snapshot carries
  when it has one, never an amount the Wrapper computes. "Waiting for
  your move to be confirmed." shows while a move or cash-out is pending and an error
  shows. The focus follows W-46's single-screen rules: it moves into the game
  once when the round the player started is ready, never stays on an inert
  frame, and stays in the frame when an error answers a pick.
  
  The game is sent an `active` Snapshot only once its round is ready (W-38's
  hold, in the shell): a game now sees a round go from `starting` to `active`
  later than before, and a `ROUND_ACTIVE` resume or a round an earlier page left
  open is no longer sent as `active`. A game must render an `idle` state, since
  it now shows at `idle`.
  
  For operators: `resize` now reports the least height the Wrapper needs at its
  width and text size (`H_min`, ADR-010), not its content's box, and does not
  change with the round's state. Use it as the iframe's `min-height`, never as
  its height: a page that set the iframe's height from `resize` would shrink it
  to the minimum. The Wrapper fills the box it is given.

- [#252](https://github.com/IntraverseGame/se-client-kit/pull/252) [`95afd7d`](https://github.com/IntraverseGame/se-client-kit/commit/95afd7d38f283f6d1dac584a36f1f0c66169a7f6) Thanks [@mimshins](https://github.com/mimshins)! - A round on a `solana` entropy source is now checked before it can be played:
  the chain check asks the source's configured Solana RPC endpoints for their
  genesis hash and their final slot, through the same JSON-RPC transport, with
  the same request options, and shows the same "could not verify the chain" and
  "this round failed verification" states as for an EVM source. Each endpoint of
  a `solana` source must answer a browser's JSON-RPC POST from the Wrapper's
  origin (CORS).

- [#94](https://github.com/IntraverseGame/se-client-kit/pull/94) [`151f845`](https://github.com/IntraverseGame/se-client-kit/commit/151f845f741aefa43a25a4f4d82920deef5478d3) Thanks [@mimshins](https://github.com/mimshins)! - The environment configuration document has a new required field,
  `verifyApiBaseUrl`: the verify API base, an absolute URL (`https:`, or `http:`
  on a loopback host, with no credentials, query, or fragment) whose path ends
  with `/verify/v1`, with no trailing slash. The Wrapper validates it and does
  not use it; the verify page reads the same document. It is never derived or
  defaulted: a document without it, or with another form, is refused with the
  configuration-error state. Update every environment's configuration document
  in the same release as this one.

- [#157](https://github.com/IntraverseGame/se-client-kit/pull/157) [`ace4a16`](https://github.com/IntraverseGame/se-client-kit/commit/ace4a160b98c428515d9121cc40a57fdcd5d2e55) Thanks [@mimshins](https://github.com/mimshins)! - The environment configuration's `verifyApiBaseUrl` must now be on the page's
  own origin: the verify API sends no CORS headers, so it is read same-origin
  only. The Wrapper refuses a document whose `verifyApiBaseUrl` has another
  scheme, host, or port than the Wrapper's own origin, with the
  configuration-error state (`invalid-verify-api-base`), and the verify page
  applies the same rule against its own origin. Set the field to the page's own
  origin plus `/verify/v1` in every environment's document before taking this
  release.

- [#297](https://github.com/IntraverseGame/se-client-kit/pull/297) [`c4c99d9`](https://github.com/IntraverseGame/se-client-kit/commit/c4c99d964d3e8411c241d737767ab0c23291e992) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact recomputes a book round's draw (check
  8, [#156](https://github.com/IntraverseGame/se-client-kit/issues/156)). When the verify API's answer lists the mode's table (`book.table`, at
  most 250,000 rows, each row's position being its index), the page recomputes
  the table's Merkle root, entry count, and total weight from the rows, redraws
  the row from the revealed seed with the fairness kernel's weighted draw, and
  compares both with the answer; a difference is a mismatch, and so is a
  multiplier that is not a whole number of hundredths of the bet. A table over
  250,000 rows leaves check 8 not checked. The page does not recompute a book
  round's payout or its won or lost label ([#291](https://github.com/IntraverseGame/se-client-kit/issues/291)), so an ended book round still
  does not read "matches": its not-recomputable reason is now "This round's payout
  and result were not recomputed", with the result and the payout labelled as the
  verify API reports them.

- [#179](https://github.com/IntraverseGame/se-client-kit/pull/179) [`9ab566f`](https://github.com/IntraverseGame/se-client-kit/commit/9ab566fc5fd6957eb9ebb7e470840ba076379556) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact reads book rounds ([#156](https://github.com/IntraverseGame/se-client-kit/issues/156), V-18 to
  V-21). A verify API body with `book` is a book round, and one with `book` and a
  signed creation authorization, ready evidence, or signed actions is refused as
  an API error. For a book round the page recomputes the round secret's
  commitment (check 5, replayed against the kernel's `round-secret-hash`
  vectors), block N by its quorum read with `entropy.chainId` held to the pinned
  chain (check 6), and the seed (check 7); checks 2 to 4 do not apply; the
  payout is shown as not checked. An ended `won` or `lost` book round reaches a new
  not-recomputable reason, with its result and payout labelled as the verify API
  reports them; a `canceled` one is read under the `canceled` rules. Check 8 (the
  draw) now recomputes the row and the table's commitment, and the reason reads
  "This round's payout and result were not recomputed"; see
  wrapper-verify-book-draw.

- [#180](https://github.com/IntraverseGame/se-client-kit/pull/180) [`0d964fa`](https://github.com/IntraverseGame/se-client-kit/commit/0d964fad42c890611989e759f8ecff20bc9fcc42) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact recomputes a Coin Flip round's payout
  (check 7). For a `won` or `lost` round, the payout follows from the recomputed
  outcome: 0 for a loss, and for a win Coin Flip's payout from the round's
  `game.terms` (house edge and multiplier cap) and its bet, in whole base units,
  as the SuperEngine fairness kernel's `coin-flip-payout` vectors pin it. A
  payout that differs from the round's fails check 7, and terms or a bet the
  kernel refuses make check 7 a mismatch naming the field. The summary of a
  matching `won` or `lost` round no longer labels its payout "not checked". The
  signed `payoutTermsHash` is still taken as signed and not tied to `game.terms`.

- [#194](https://github.com/IntraverseGame/se-client-kit/pull/194) [`2938af4`](https://github.com/IntraverseGame/se-client-kit/commit/2938af4e0bd4da45b8f988ae0bc43f8ae80321a2) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact accepts a round signed under an earlier
  registry domain and signer (V-3b), when its site's configuration lists that pair
  in the new optional `earlierPins`. A round's domain and signer must together
  equal the current pair or exactly one listed pair; a mix of two pairs fails check
  3, and a pair not listed fails it as before. A round under an earlier pair gets
  the same verdict, and check 3 says so and names the pair. The list comes only
  from the configuration, never from the round's answer. The Pages configuration
  tool writes it to the verifier's document only. The Wrapper's own behavior does
  not change: it binds and checks only under the current pins, and refuses a
  document with the field as an unknown field.

- [#100](https://github.com/IntraverseGame/se-client-kit/pull/100) [`bcbf5df`](https://github.com/IntraverseGame/se-client-kit/commit/bcbf5dfa1d7c6c545b1423ff9dea4e85ab83aa72) Thanks [@mimshins](https://github.com/mimshins)! - The release artifact now carries the verify page under `verify/`, with its own
  `<meta>` policy, SRI on its scripts and stylesheets, and its files in
  `integrity-manifest.json`; `verify/index.html` is the second allowed HTML file.
  `headers.json` now holds the headers by path pattern: `/*` for the Wrapper's
  (as before) and `/verify/*` for the verify page's, whose policy has one
  placeholder, `{{verifyConnectOrigins}}` (the origins of `verifyApiBaseUrl` and
  of the RPC endpoints). The deploy side reads the Wrapper's headers from `/*`
  and applies the `/verify/*` entry to that path. The size budget measures the
  verify page apart from the Wrapper's.

- [#327](https://github.com/IntraverseGame/se-client-kit/pull/327) [`ce21e62`](https://github.com/IntraverseGame/se-client-kit/commit/ce21e62f8b508993fe5aa03081bd8082a17d7d3e) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now checks a signed-start book round:
  checks 5 to 7 read its signed start (the signed `secretHash` against the
  round's commitment, the signed slot read by a quorum of Solana endpoints
  against the signed `blockhash` and `cluster`, and the seed recomputed from the
  client seed), and a new check 11, "Signed start", compares the signed round,
  currency, and stake with the round and its signature with the round's action
  key under the configured draw registry domain. A slot read that fails is
  reported as "could not be verified", never as a mismatch. The labels are
  provisional; the on-chain draw record is still pending, and the session is
  not verified.

- [#252](https://github.com/IntraverseGame/se-client-kit/pull/252) [`95afd7d`](https://github.com/IntraverseGame/se-client-kit/commit/95afd7d38f283f6d1dac584a36f1f0c66169a7f6) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact reads a Solana entropy source (RFC-007,
  [#235](https://github.com/IntraverseGame/se-client-kit/issues/235)). For a round whose source is of kind `solana`, check 6 asks every
  configured endpoint for the cluster's genesis hash and for the block at slot N
  (finalized, no transactions, no rewards), and decodes its base58 `blockhash` to
  the 32-byte value check 7 uses, with no Solana or base58 library. A skipped slot
  takes the value of the first finalized block after it, by the backend's rule,
  and an endpoint whose ledger shows a gap fails the check (`ledger-gap`, "An
  endpoint's ledger has a gap at slot N."). The quorum, the comparison with
  `entropy.value`, and the "could not be verified" wording are as for an EVM
  source, and a round older than a provider's history is "could not be verified"
  with the detail "this provider does not serve slot N". The Solana requests
  send no credentials, cache, or referrer, follow no redirect, and take only an
  HTTP 200 as an answer. An EVM source is read exactly as before.

- [#294](https://github.com/IntraverseGame/se-client-kit/pull/294) [`d189924`](https://github.com/IntraverseGame/se-client-kit/commit/d1899244b007eaf1315c163f3c068412ce838860) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now recomputes check 5 (commitment and
  reveal) and check 7's seed and each played step's losing options for a config
  round of any shape, such as Cash or Crash, not only one step of two options.
  The losers come from StepsDerive over the game's terms and the path the round
  played, and are compared with the verify API's replay. The payout and the won,
  lost, or cashed-out status of such a round are not recomputed by this change
  ([#290](https://github.com/IntraverseGame/se-client-kit/issues/290); the steps payout entry of the same release builds it), so on its own
  the page would not say such a round "matches": it shows "This round's payout and
  status were not recomputed" with the result and the payout labelled as the
  verify API's. This replaces the page's earlier "cannot be recomputed" state for
  another shape. A one-step, two-option round is checked and shown as before.

- [#257](https://github.com/IntraverseGame/se-client-kit/pull/257) [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583) Thanks [@mimshins](https://github.com/mimshins)! - The opt-in wallet delegation (RFC-006). The environment configuration gains
  two optional fields: `signingPageOrigin`, the signing page's origin (refused
  with `invalid-signing-page-origin` when it is not one serialized `https:`
  origin, `http:` on a loopback host in `local` only; `signing-page-same-site`
  on the Wrapper's registrable domain; `overlapping-origins` when it is the
  verify page's origin, an operator's, or a game's), and `acceptPendingNotices`
  (refused with `invalid-accept-pending-notices` when not a boolean, and
  `pending-notices-in-production` when `true` in production); the verify page
  judges them by the same rules and does not use them. Without a signing
  page nothing is offered, so production, whose only notice is still pending,
  plays as before. With one, the bar's menu offers "Link a wallet" on a desktop
  browser when no round is open and the game is not a book game; it opens a
  consent dialog (a modal dialog, staging texts) that shows the exact English
  notice the wallet signs, and its confirm opens the signing window under the
  player's click. The menu then reads "Signing window open", and "Wallet linked
  for this session" with the wallet shortened once the link is registered
  ("Wallet linked." is announced). A failed attempt is told in the alert line,
  and play goes on without a wallet. A start refused with
  `KEY_DELEGATION_INVALID`, `KEY_DELEGATION_EXPIRED`, or
  `KEY_DELEGATION_NOTICE_UNKNOWN` shows "Your wallet link was refused, and the
  round did not start." with the code's own label, "Sign again", and "Continue
  without", and the start control stays disabled until the player chooses; any
  other refusal of a delegated start offers "Continue without a wallet". A round
  whose evidence does not carry the wallet link the start sent fails
  verification with the label "The wallet link in this round's evidence does not
  match."; the action key is drawn when the session opens rather than at the
  first start, and a key that cannot be drawn shows the session-ended state; and
  the page's one `message` listener routes the signing window's messages to the
  shell only. Nothing about the delegation is stored or logged.

### Patch Changes

- [#307](https://github.com/IntraverseGame/se-client-kit/pull/307) [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact checks a Coin Flip round's payout
  against the bet the backend signed in `newRound` (its amount and currency), not
  the bet the verify API reports: a body whose bet differs, or a round with no
  signed authorization, now fails check 7 and reads as a mismatch. A round that
  matches now says in its heading when the player's pick (a won or lost round) or
  cancellation (a canceled round with no signed cancel the round's key made) is
  not authenticated by a signed action, since the page does not yet derive the
  path from the signed actions. Check 6 sends each EVM call as the Solana read
  does (no redirect, no referrer, only HTTP 200) and reads at most 1 MiB of an
  answer. The configuration refuses two endpoints of one source on the same
  origin. Text from the verify API (a notice, a signed action's text, a mode, a
  check's detail) is shown with control and bidirectional characters written as
  `[U+XXXX]`.
  
  `play-client` reads the Play API base and each request path as the URL parser
  writes them: the transport refuses a base with a backslash, a dot segment
  (encoded or not), an encoded host, or an encoded `/` or `\`, and a path with a
  backslash, an encoded dot segment, or an encoded `/` or `\`, instead of passing
  it to `fetch`.

- [#295](https://github.com/IntraverseGame/se-client-kit/pull/295) [`c02d375`](https://github.com/IntraverseGame/se-client-kit/commit/c02d375b33658021620bb0f0fc13d86f71f7c9d4) Thanks [@mimshins](https://github.com/mimshins)! - The shell starts a free bet: `start(bet, grantId?)` sends the grant's id as the
  start's `grantId` (the bet is then the grant's stake), and the one resend
  repeats it. `RoundState` adds `grantId`, beside `bet`, for a round whose start
  carried one, for a config and a book round alike; it is absent on a round paid
  from the balance.
  
  The Wrapper words a free-bet round's result from its credit alone, as the
  Snapshot's `payout` is the winnings only there: "You won" above 0 (never "Bet
  returned" or "Part of your bet returned", whatever the stake) and "You lost" at
  0, with the same icons and the state edge's flash on a win only. A round the
  shell does not hold is worded from its status, as before.

- [#314](https://github.com/IntraverseGame/se-client-kit/pull/314) [`6d76dd2`](https://github.com/IntraverseGame/se-client-kit/commit/6d76dd21e07a307940110ee443d545a69ad9c802) Thanks [@mimshins](https://github.com/mimshins)! - `PlaySession.grants()` reads every page of the player's usable free-bet grants,
  not the first only: it asks for 100 grants a page and follows `nextPageToken`,
  up to 10 pages (1000 grants, the soonest to expire first), so a player with more
  than a page of grants is offered all of them in the Wrapper's picker. A grant id
  seen on two pages is kept once. A first page that fails (no response, a Play API
  problem, a body that is not a valid grant list) still gives `[]`; a later page
  that fails the same way ends the read and keeps the pages already read. A
  session that ends or changes during the read gives `[]` from
  `PlaySession.grants()` and sends no further page (`createSnapshotReader` takes
  an optional `stop` predicate for it). The
  page token is opaque, passed on as the server gave it, and never logged.

- [#356](https://github.com/IntraverseGame/se-client-kit/pull/356) [`a4a2c57`](https://github.com/IntraverseGame/se-client-kit/commit/a4a2c5794573c99131b6b99a427ecda7620902ab) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Keep a late start's void as the signed start's refusal ([#337](https://github.com/IntraverseGame/se-client-kit/issues/337)). The backend
  voids a start that arrived after its deadline with a retryable 503
  `PREPARATION_TIMEOUT`. When that answer carries the detail `START_TIMEOUT`, the
  shell now keeps it as `signedStart.refusal` once W-80's repeats of a 503 have
  run out, and the Wrapper's failure alert shows W-81's line "The engine's
  deadline for this start passed:" with the code and the detail. The backend
  sends no detail on a 5xx problem today, so the line shows only once it does;
  until then, and for a retryable `PREPARATION_TIMEOUT` with any other detail,
  no refusal is kept, as before.

- [#299](https://github.com/IntraverseGame/se-client-kit/pull/299) [`b5e8e41`](https://github.com/IntraverseGame/se-client-kit/commit/b5e8e412f56d094222085c26a1142290e99f755d) Thanks [@mimshins](https://github.com/mimshins)! - The shell gives `PlaySession.grants()`: the player's usable free-bet grants, the
  Play API's `listGrants` (every page, see the paging entry of the same release),
  validated strictly (the document's
  fields exactly; a grant that is not valid refuses the whole list) and returned
  as `FreeBetGrant[]` in the server's order, with the stake as strings (its
  display-only `normalized` is dropped). A read that fails, an invalid answer, and
  a session that ended or changed give `[]`; anything else rejects, and the
  Wrapper treats a rejection as no grants.
  
  The Wrapper offers a free bet: a "Free bet" switch in the control bar, beside
  the bet, appears only while the player has a usable grant. On, the bet is fixed
  to the grant's stake and the bar reads "Free bet · n left"; the start carries
  the grant's id. With two or more grants the first listed is chosen and a small
  select follows the switch. The grants are read when the session is wired, once
  after each round ends, and after a refused free-bet start (never polled), which
  shows "This free bet can no longer be used." Turning the switch on disables the
  autoplay segment: autoplay stays paid from the balance. A failed read shows
  nothing.

- [#87](https://github.com/IntraverseGame/se-client-kit/pull/87) [`24c1702`](https://github.com/IntraverseGame/se-client-kit/commit/24c170216ffaee26607bba99f75f6feaabfb5d2d) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper's build is now only ever one production build. It refuses any mode
  but `production` (Vite's build default; `--mode test` was already refused), a
  `NODE_ENV` other than unset or `production` (an empty value counts as unset),
  and a `VITE_USER_NODE_ENV` set to any non-empty value, beside its refusal of
  `VITEST`. It also reads no env files, so a `NODE_ENV=development` in an `.env`
  file cannot make a development build.

- [#83](https://github.com/IntraverseGame/se-client-kit/pull/83) [`fa524e6`](https://github.com/IntraverseGame/se-client-kit/commit/fa524e612bffb838f0c67fbbfee86241d0b3a5e1) Thanks [@mimshins](https://github.com/mimshins)! - After the required cancel, a round that had closed before the cancel arrived is
  never shown as canceled by the player. One that ends `canceled` with
  `closeReason: "expired"` reads "This round failed verification." followed by
  "The time limit ended this round.", not "…and was canceled". One that ends
  `won` or `lost` shows its result with "This round failed verification; it closed
  before the cancel arrived.", the round id, the verify link, and the next bet. A
  result with no cancel of the shell's is shown as before.

- [#185](https://github.com/IntraverseGame/se-client-kit/pull/185) [`1744d94`](https://github.com/IntraverseGame/se-client-kit/commit/1744d946b040f43949812f2f945772768449c09b) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The Wrapper's "Cash out" control shows what cashing out now credits: when an
  `active` round's Snapshot carries `cashOutValue`, the control reads "Cash out"
  followed by its `formatted` in place of the multiplier. Without the field the
  control reads "Cash out" with the multiplier as a display value, as before. The
  round line's multiplier is the same with or without the field, and no amount is
  ever computed from `currentMultiplier` or anything else.

- [#307](https://github.com/IntraverseGame/se-client-kit/pull/307) [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55) Thanks [@mimshins](https://github.com/mimshins)! - The environment configuration document refuses a URL with a lone trailing `?` or
  `#` in `playApiBaseUrl`, `verifyBaseUrl`, `verifyApiBaseUrl`, and the origins,
  and refuses two RPC endpoints of one source that share an origin
  (`shared-provider`).

- [#267](https://github.com/IntraverseGame/se-client-kit/pull/267) [`c01f7f2`](https://github.com/IntraverseGame/se-client-kit/commit/c01f7f2bcc91193a894d22c45b21d2faa7fbed9f) Thanks [@mimshins](https://github.com/mimshins)! - The release's `headers.json` now recommends `Cross-Origin-Opener-Policy` for the
  Wrapper (`/*`: `same-origin-allow-popups`, so a top-level Wrapper is isolated
  from other windows yet keeps the signing window it opens) and the verify page
  (`/verify/*`: `same-origin`), and the Pages deploy sends them. The signing page
  (`/signer/*`) still sends none, since its own would cut its opener. The build
  and the deploy refuse any other opener policy.

- [#218](https://github.com/IntraverseGame/se-client-kit/pull/218) [`0f890ae`](https://github.com/IntraverseGame/se-client-kit/commit/0f890ae1ff7285b5e9a28ec573b84cb8566f221a) Thanks [@amirosein-union](https://github.com/amirosein-union)! - The control bar floats on glass from 40rem over a game that draws under it
  (`inset`), not only from 66rem: a frame narrower than 1056 CSS pixels, common
  at a 125 % display scale, kept a docked, solid bar. Over any other game the bar
  still docks under 66rem, since its apron is sized for the one-line bar.

- [#74](https://github.com/IntraverseGame/se-client-kit/pull/74) [`1d9db05`](https://github.com/IntraverseGame/se-client-kit/commit/1d9db056553a8e0272de6dbf1bb0cf11d8989163) Thanks [@mimshins](https://github.com/mimshins)! - After a move in the game, the Wrapper's result or error heading now takes the
  focus even in engines that do not move the focus out of a focused iframe on
  `focus()` alone (Firefox with its frames in the parent's process, as in
  Playwright's Firefox build): when the game's iframe element has the focus, the
  Wrapper blurs it before focusing the heading (W-46). Nothing else in the focus
  behaviour changes.

- [#266](https://github.com/IntraverseGame/se-client-kit/pull/266) [`0faee64`](https://github.com/IntraverseGame/se-client-kit/commit/0faee64b65d3110d5f90687c918569a2bdeb6526) Thanks [@mimshins](https://github.com/mimshins)! - The release's `headers.json` now recommends `Strict-Transport-Security:
  max-age=31536000` for the Wrapper (`/*`), the verify page (`/verify/*`), and the
  signing page (`/signer/*`), and the Pages deploy sends it, so a browser that has
  visited once never makes a plain-HTTP first hop to them again. There is no
  `includeSubDomains` and no preload: the zone is shared with the operator team,
  so each SuperEngine origin sends its own header.

- [#307](https://github.com/IntraverseGame/se-client-kit/pull/307) [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55) Thanks [@mimshins](https://github.com/mimshins)! - The environment configuration document accepts `http:` on a loopback host in
  `playApiBaseUrl`, `verifyBaseUrl`, `verifyApiBaseUrl`, `gameOrigins`, and
  `operatorOrigins` only when its `environment` is `local`, as `signingPageOrigin`
  and the RPC endpoints already did; a `preview` or `production` document must
  use `https:` in each of them.

- [#79](https://github.com/IntraverseGame/se-client-kit/pull/79) [`0152c38`](https://github.com/IntraverseGame/se-client-kit/commit/0152c383d6255fd76b5952ff57c652d7e8c6bab9) Thanks [@mimshins](https://github.com/mimshins)! - A move or cash-out whose one resend was lost too is no longer shown as a plain
  round in play (W-16). While the round is still `active` with the action neither
  applied nor refused, the Wrapper shows "Your move hasn't been confirmed" (or
  "Your cash-out hasn't been confirmed"), "If it never arrives, the round ends by
  its time limit.", the round id, and "Check again", with the game still waiting.
  "Check again" reads the round once, and the Wrapper reads it once every 30 s in
  the background; neither sends or signs anything. A typed error stops the
  background read until the player tries again or checks again; "Check again",
  like "Try again", now first clears the typed error shown. Any read that settles
  the round replaces the state. The heading is announced politely and takes the
  focus only after the player's own action (W-46).

- [#81](https://github.com/IntraverseGame/se-client-kit/pull/81) [`5478f4c`](https://github.com/IntraverseGame/se-client-kit/commit/5478f4c6db5aca9ee8680454e6e591bbbba3c62a) Thanks [@mimshins](https://github.com/mimshins)! - A round that ended (`won`, `lost`, `canceled`, or the shell's cancel `ended`)
  now shows its result with the next bet beside it: the bet selector and the
  start button, drawn from that Snapshot's own `bet`. The separate "New round"
  control is gone. The Play API's Snapshot read keeps answering the ended round
  until the next start, so a second round in one session no longer waits for an
  `idle` read that never comes. The round id and the verify link stay until the
  round the player started from them is shown; a refused start keeps them.

- [#307](https://github.com/IntraverseGame/se-client-kit/pull/307) [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55) Thanks [@mimshins](https://github.com/mimshins)! - The release's `headers.json` now recommends `X-Content-Type-Options: nosniff`
  for the Wrapper (`/*`) and the verify page (`/verify/*`), as it already did for
  the signing page, and the Pages deploy sends it, so a browser never guesses the
  type of a script or stylesheet the host serves.

- [#85](https://github.com/IntraverseGame/se-client-kit/pull/85) [`5640638`](https://github.com/IntraverseGame/se-client-kit/commit/56406380eadf19b5067ec4889e6343010593a0ec) Thanks [@mimshins](https://github.com/mimshins)! - The Wrapper shows a finished round's payout: beside a `won` result, "Payout"
  with the Snapshot's `payout.formatted`, and beside a `lost` result only when
  `payout.value` is above 0 (compared as a `bigint`). It shows the same beside a
  round that closed before the shell's required cancel arrived. An absent
  `payout` shows nothing, with no error, and no amount is ever computed from
  `currentMultiplier` or anything else.

- [#329](https://github.com/IntraverseGame/se-client-kit/pull/329) [`229fc4b`](https://github.com/IntraverseGame/se-client-kit/commit/229fc4b124500df6829d3d328d33e3883c06fe4a) Thanks [@mimshins](https://github.com/mimshins)! - A start the engine refuses with `SIGNED_START_FAILED` now shows the refusal in
  its failure alert (W-81, W-42): first, on the alert's visible row, "The engine
  refused this start:" with the code and the engine's detail as text, then "The
  request could not be completed." and the reference as before. The refused
  round, which reads idle, is not kept. Other alerts are unchanged.

- [#82](https://github.com/IntraverseGame/se-client-kit/pull/82) [`53b74ae`](https://github.com/IntraverseGame/se-client-kit/commit/53b74aeb3c0ff694e4cfb1ddbde7b3c21de437e2) Thanks [@mimshins](https://github.com/mimshins)! - A later read can carry a lower Snapshot `version` than the one shown, which the
  Wrapper drops (W-29). Where no poll would read the round again, such as a
  move's or cash-out's result, or the start's answer from an ended round, the
  Wrapper now reads the Snapshot again: up to four reads at the polling backoff
  (500 ms, 1 s, 2 s, 2 s), then one every 30 s, until a read is taken. The
  re-reads only read, show no notice, move no focus, and stop on a typed error, a
  blocking state, or the session's end; they leave the shell's cancel reads
  alone. A lower `version` is still never shown.

- [#277](https://github.com/IntraverseGame/se-client-kit/pull/277) [`e233373`](https://github.com/IntraverseGame/se-client-kit/commit/e233373127a39614aa847c547478e1376ff7a216) Thanks [@prhdm](https://github.com/prhdm)! - The Wrapper words a finished round's result from its net outcome: its payout
  against the bet the round staked, both compared as `bigint` base units. It reads
  "You lost" when the payout is 0, whatever the stake (a zero bet included);
  otherwise "You won" only when the payout is above the stake, "Bet returned" when
  it equals it, and "Part of your bet returned" when it is below it, each with its
  icon and text alternative; the state edge flashes on a win
  only. Before, a book round that paid ×0.5 on a €0.20 stake read "You won €0.10".
  When the stake is not known (a round the shell does not hold) or the Snapshot
  carries no payout, a `lost` round reads "You lost" and a `won` one "Round over",
  with the payout and no verdict, as a ×0.5 round cannot be told from a win.
  A zero payout shows no "Payout" row on a `won` Snapshot either, as it did not on
  a `lost` one, so "You lost" never carries "€0.00".
  
  `RoundState` adds `bet`: the bet the round's start sent (`value` in base units
  and `unit`), for a config and a book round alike.

- [#301](https://github.com/IntraverseGame/se-client-kit/pull/301) [`fb90dc8`](https://github.com/IntraverseGame/se-client-kit/commit/fb90dc85cdb0f1cc50e74b4cd255acf7ce26ad21) Thanks [@mimshins](https://github.com/mimshins)! - The session-ended screen of a session that was open now says that a round still in play ends by its rules
  and that its result reaches the player's balance. It names no round and shows
  no id or link; the Wrapper still keeps nothing across a reload.
  
  It does not cover a reload: a reload is a launch with no code and shows the
  relaunch line without it; the later view of the earlier session's round covers
  that.

- [#175](https://github.com/IntraverseGame/se-client-kit/pull/175) [`17908c2`](https://github.com/IntraverseGame/se-client-kit/commit/17908c2b9a29abd1a3433d1a92b5e12992af013b) Thanks [@amirosein-union](https://github.com/amirosein-union)! - Restyle the Wrapper's own UI: dark and light palettes, monospace uppercase
  headings and controls, pill buttons and bet options, a status panel, and a game
  frame that fills the column (taller at phone width). No behavior, protocol, or
  DOM change; the accessibility rules (contrast, 44 px targets, visible focus,
  reduced motion, rem sizing) hold.

- [#187](https://github.com/IntraverseGame/se-client-kit/pull/187) [`794a3d3`](https://github.com/IntraverseGame/se-client-kit/commit/794a3d319f411c716a3e47cca0067830e7db995f) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact reads a book round without `game.terms`
  (V-18, V-21), as the verify API document now has it. A body with both `book` and
  `game.terms`, or with neither, is refused as an API error. A config round's
  `game.terms` keeps its bounds, `maxMultiplierMilli` of at least 1 included.

- [#308](https://github.com/IntraverseGame/se-client-kit/pull/308) [`78eed32`](https://github.com/IntraverseGame/se-client-kit/commit/78eed321cec8779f633659ecc788243d6c81aa17) Thanks [@mimshins](https://github.com/mimshins)! - The verify page recomputes a book round's payout and its won or lost label in
  check 8, from the row it redraws: the payout is the floor of the base bet (the
  bet over the mode's cost, a whole number) times the row's multiplier over 1000,
  and the round is won when that multiplier is above 0 and lost only at 0. A
  `won` or `lost` book round whose checks all match now reads "matches"; one whose
  body carries no table still reads "not recomputed". The payout is shown as the
  game's full payout, not the credit.

- [#226](https://github.com/IntraverseGame/se-client-kit/pull/226) [`41ff781`](https://github.com/IntraverseGame/se-client-kit/commit/41ff78104af0d1bd12e7a95f473d2f7da00e1cc1) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact reads the verify API's `book.table`
  (V-21): a list of at most 250,000 rows, each with `id`, `weight`, and
  `multiplierMilli` as base-10 strings of at most 78 digits. A malformed table, or
  a longer one, is refused as an API error; a well-formed one is accepted. Check
  8 now recomputes the draw and the table's commitment from it; see
  wrapper-verify-book-draw.

- [#313](https://github.com/IntraverseGame/se-client-kit/pull/313) [`d74f8b8`](https://github.com/IntraverseGame/se-client-kit/commit/d74f8b8c5dc1cc734376c8b5db28f16ef6db0db5) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now checks the engine's signed close
  statement of a config round (the verify API's `closeAuthorization`; item 10 of
  check 10, [#292](https://github.com/IntraverseGame/se-client-kit/issues/292)). The page recomputes its digest, recovers the signature to the
  pinned runtime signer under the registry pair the round's signature check
  selected, and compares the statement's last action with the last signed action
  it recomputed (32 zero bytes when the round ended with no action), its payout
  with the payout it recomputed, and its time-limit flag with the round's
  `closeReason`. When these match, the round reads "matches" and says that the
  engine's close statement names the last signed action, so no later action was
  dropped; the statement's result hash is shown as not checked, since the
  document does not say what it is computed from, and its expiry is never
  compared. A statement that does not fit, or that names an action the list does
  not hold, makes check 10 and the verdict a mismatch. A round with no close
  authorization (a canceled round, an older answer) is unchanged: the page still
  says it did not check that the list of signed actions is complete.

- [#305](https://github.com/IntraverseGame/se-client-kit/pull/305) [`5d7ab1c`](https://github.com/IntraverseGame/se-client-kit/commit/5d7ab1ca75f4f3c1ffa6e728759f02628d901162) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact reads the verify API's new optional
  fields: a round's `closeAuthorization` (validated and kept; check 10 checks it,
  see the close authorization entry of the same release), the fields of a
  signed-start book round, and the `received_starts` check name. A body that
  carries them is no longer refused as malformed.

- [#309](https://github.com/IntraverseGame/se-client-kit/pull/309) [`5eb08bf`](https://github.com/IntraverseGame/se-client-kit/commit/5eb08bfe853d2648819c307c27165e4919db8a49) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now checks the closing rules that the
  verify API document states, as item 8 of check 10 ([#292](https://github.com/IntraverseGame/se-client-kit/issues/292)): no signed action
  follows a losing pick, a last pick, or a cash-out, and a cancel is the only
  action of its round. Which pick lost is read from the losing options the page
  recomputed (check 7) over the signed path, so item 8 is "not checked" when the
  earlier items do not match or no losing options were derived; a violation makes
  check 10, and the round, a mismatch that names the action. Item 8 replaces the
  earlier line "this page does not check the closing rules yet". The page still
  says that it did not check that the list of signed actions is complete, or any
  other closing rule.
  A round of more than one step whose check 10 matches reads "not recomputable"
  for its payout and status until [#290](https://github.com/IntraverseGame/se-client-kit/issues/290), which the steps payout entry of the same
  release builds.

- [#304](https://github.com/IntraverseGame/se-client-kit/pull/304) [`4171aa7`](https://github.com/IntraverseGame/se-client-kit/commit/4171aa7be2ad57870f51fc13dc332bc0e2979e8d) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now authenticates a config round's
  signed actions (check 10, items 1 to 4; [#292](https://github.com/IntraverseGame/se-client-kit/issues/292)): the actions' order, their chain
  from the ready hash the page recomputes, each signature recovering to the
  round's action key under the registry the signature check selected, and
  `transcriptHash` equal to the last action's hash. It lists up to 100 actions and
  authenticates up to 1000. A failure of one of these makes the round a mismatch
  naming check 10.

- [#306](https://github.com/IntraverseGame/se-client-kit/pull/306) [`14570be`](https://github.com/IntraverseGame/se-client-kit/commit/14570befec96919d7a3b65444c2aeea777f00ea0) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now reads the signed actions of a config
  round for the path they play (check 10, items 5 to 7 and 9; [#292](https://github.com/IntraverseGame/se-client-kit/issues/292)), as well as
  authenticating them. Each action's text must be the canonical `pick row <r> tile
  <o>`, `cash out`, or `cancel` for its kind and path (a text outside that
  grammar leaves the check "not checked", never a mismatch); the path is the node
  ids survived and then the node picked; each pick is a node of the game's terms
  reachable from the one before, with a tile below its options; and the verify
  API's replay must play the same steps. Check 7 now derives the losing options
  over the signed path when these match, and a Coin Flip's pick is the signed
  move's tile, not the replay's.
  
  A round now reads "matches" only when check 10 matches too, and says that the
  round's key signed the actions (never that the player did) and that the
  list's completeness and the closing rules were not checked (the closing rules
  wait for the backend's published text). An ended round whose signed actions
  were not checked in full (no signed action, a text outside the grammar, no
  replay in the answer, more than 1000 actions) is no longer shown as matching: it
  reads "not recomputable", with its own reason, before the payout reason. A
  round of another shape whose check 10 matches reads "not recomputable" for its
  payout and status until [#290](https://github.com/IntraverseGame/se-client-kit/issues/290) (the steps payout entry of the same release builds
  it), and now says its played path is the round's signed path.
  The actions are listed with the path they play (up to 100 rows each).

- [#312](https://github.com/IntraverseGame/se-client-kit/pull/312) [`2fbb58d`](https://github.com/IntraverseGame/se-client-kit/commit/2fbb58dd56099aa9722a191370ff595065769a3b) Thanks [@mimshins](https://github.com/mimshins)! - The verify page in the release artifact now recomputes the status and the
  payout of a round of more than one step (such as Cash or Crash) in check 7, from
  the game's terms, the signed path, the closing action, and the bet the backend
  signed, as the kernel's published steps payout vectors and the verify API
  document state them: a losing pick is lost and pays 0, a cash-out or a
  surviving last pick is won and pays the schedule's payout, a time limit after a
  surviving pick pays the schedule's payout, won at or above the bet and lost
  below it, and a cancel is canceled. A round whose check 10 matched and whose
  status and payout match now reads "matches"; a mismatch names check 7. An end
  the sources do not cover (a cash-out with no survived pick, a time limit beside
  a closing action, a list that stops at a surviving pick with no time limit)
  still reads "This round's payout and status were not recomputed", and check 7
  says why. The payout is shown as the game's full payout, never the credit, for
  every round the page recomputes.

- [#108](https://github.com/IntraverseGame/se-client-kit/pull/108) [`7ef26c1`](https://github.com/IntraverseGame/se-client-kit/commit/7ef26c1520e66110d08696a466787e6ae252950f) Thanks [@mimshins](https://github.com/mimshins)! - A start voided or refused before any money moved (`FUNDING_UNCONFIRMED`,
  `ENTROPY_UNAVAILABLE`, `PREPARATION_TIMEOUT`, `ROUND_VOIDED`) now shows "Back to
  start" instead of "Try again". The control reads the Snapshot again, as before,
  and the player starts a new round with the start control; it never repeats the
  start.
- Updated dependencies [[`4d5031a`](https://github.com/IntraverseGame/se-client-kit/commit/4d5031ad817cb372c4548d9a198a95c04ad45b3b), [`75a5e3d`](https://github.com/IntraverseGame/se-client-kit/commit/75a5e3d4a1601b363de505f0c227415869bfd33f), [`ee8ffe0`](https://github.com/IntraverseGame/se-client-kit/commit/ee8ffe07ed3c9ca7969ff442cc3f47f6029b0f9e), [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55), [`fa524e6`](https://github.com/IntraverseGame/se-client-kit/commit/fa524e612bffb838f0c67fbbfee86241d0b3a5e1), [`41893b7`](https://github.com/IntraverseGame/se-client-kit/commit/41893b7b30142424ed46f2534d52a394c74da0fc), [`d3393ee`](https://github.com/IntraverseGame/se-client-kit/commit/d3393ee2a104caac4e3623b530bdd3e6ac3f459b), [`aa5da64`](https://github.com/IntraverseGame/se-client-kit/commit/aa5da647de96b140f58808a53be2d5cb2a7e50b9), [`bab05bd`](https://github.com/IntraverseGame/se-client-kit/commit/bab05bdf64d637f19a9439b4dc09bef5c12594bc), [`21aaefc`](https://github.com/IntraverseGame/se-client-kit/commit/21aaefc15aa6cc0013ce86fd188a05bb31163b17), [`eb12f69`](https://github.com/IntraverseGame/se-client-kit/commit/eb12f69b68237a06d1183b9f56f2cd88bb07a7e6), [`622de8f`](https://github.com/IntraverseGame/se-client-kit/commit/622de8fb0c3d4e92f72061a328ec5ee856ae1195), [`c268136`](https://github.com/IntraverseGame/se-client-kit/commit/c2681365be2bed15eb68df767da59bb1c8a78078), [`c02d375`](https://github.com/IntraverseGame/se-client-kit/commit/c02d375b33658021620bb0f0fc13d86f71f7c9d4), [`6d76dd2`](https://github.com/IntraverseGame/se-client-kit/commit/6d76dd21e07a307940110ee443d545a69ad9c802), [`c60ca84`](https://github.com/IntraverseGame/se-client-kit/commit/c60ca844f4ab7d925af31936b26b2a75653bae53), [`a4a2c57`](https://github.com/IntraverseGame/se-client-kit/commit/a4a2c5794573c99131b6b99a427ecda7620902ab), [`a36e756`](https://github.com/IntraverseGame/se-client-kit/commit/a36e756a4465b779fde73167d6c48a43d47ebd55), [`51e45af`](https://github.com/IntraverseGame/se-client-kit/commit/51e45afb1ae429dfda07d161b9cb76ad7f5003a4), [`a66cde6`](https://github.com/IntraverseGame/se-client-kit/commit/a66cde699e684a89ac43ec01d6214e2c48b3306d), [`a6a8ff6`](https://github.com/IntraverseGame/se-client-kit/commit/a6a8ff656d7a6b1fce56dc493479cbc3cbdab1fc), [`237c797`](https://github.com/IntraverseGame/se-client-kit/commit/237c797172d5427e6a9d5728ff29c5b3a63157da), [`36b4c99`](https://github.com/IntraverseGame/se-client-kit/commit/36b4c9973478e33440f793cd6f9c756daafa633d), [`4b7e5de`](https://github.com/IntraverseGame/se-client-kit/commit/4b7e5deb565564d54022159696da8145ced2db45), [`0152c38`](https://github.com/IntraverseGame/se-client-kit/commit/0152c383d6255fd76b5952ff57c652d7e8c6bab9), [`7b7ad1d`](https://github.com/IntraverseGame/se-client-kit/commit/7b7ad1d1e2b4817ae69d19f7caae47d630110af4), [`5439d60`](https://github.com/IntraverseGame/se-client-kit/commit/5439d601474f79263851961d6decbdf5d5684f05), [`95afd7d`](https://github.com/IntraverseGame/se-client-kit/commit/95afd7d38f283f6d1dac584a36f1f0c66169a7f6), [`75a5e3d`](https://github.com/IntraverseGame/se-client-kit/commit/75a5e3d4a1601b363de505f0c227415869bfd33f), [`0cbc2e4`](https://github.com/IntraverseGame/se-client-kit/commit/0cbc2e4c852c1bfba2cb6719c1aee953af30476a), [`13be3e4`](https://github.com/IntraverseGame/se-client-kit/commit/13be3e4e3a490682cce679636272f3dc5276d856), [`560658f`](https://github.com/IntraverseGame/se-client-kit/commit/560658f85a8b89df7881cc3cdc9e545558d1e583), [`b5e8e41`](https://github.com/IntraverseGame/se-client-kit/commit/b5e8e412f56d094222085c26a1142290e99f755d), [`c1c3f1d`](https://github.com/IntraverseGame/se-client-kit/commit/c1c3f1d8e0710c97f6d94f37418d096bc85c250d), [`e233373`](https://github.com/IntraverseGame/se-client-kit/commit/e233373127a39614aa847c547478e1376ff7a216)]:
  - @intraverse/se-client-shell@0.1.0
