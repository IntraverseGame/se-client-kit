# RFC-009 — One player-seeded start for every round, and no blockchain read in the browser

- Status: active (the proposal as trimmed; its outcome is in
  [ADR-015](../../decisions/ADR-015-the-player-seeded-start-in-the-kit.md),
  [ADR-016](../../decisions/ADR-016-the-operator-protocol-se-operator-2.md),
  [the signed start](../../specs/wrapper/the-signed-start.md), and
  [the verify page](../../specs/verify-page.md))
- Relates to: the backend's accepted decision on the one player-seeded start
  (its ADR on that start, and the RFC behind it), cited by name.

## Problem

Randomness that mixes in a chain block needs the browser to read chains to check
it, with paid provider keys in the page, and makes a round wait for a blockchain
before the player can move. The block does not protect the player.

## Proposal

One rule for every game: the engine and the browser each lock in a random value
before seeing the other's, and the result comes from both. The page reads no
chain, so no provider key and no RPC origin is needed to play.

1. **The seed is made before the bet.** The shell makes 32 fresh random bytes.
   If the player typed a seed (1 to 64 UTF-8 bytes), the player's seed is a hash
   that mixes the typed value and the fresh bytes; otherwise it is the fresh
   bytes. The bet carries only the hash of that seed (`playerSeedHash`). Both
   parts are shown to the player after the round. The formulas and their tags
   are the backend's, vendored as vectors; the kit implements them in `signing`.
   (W-83)
2. **The commitment.** The answer to the bet is a Snapshot that carries the
   engine's signed commitment: the round, its stake, currency and game, `H(s)`,
   the hash of the player's seed, the player's key, the hash of the record that
   opens the round, and a start deadline. The shell refuses unless every field
   is the one it asked for or holds, the signature is the engine's under the
   pinned domain, the deadline is still ahead, and `H(s)` differs from the seed
   hash. **A round with no valid commitment never proceeds**: the page shows the
   failed-round state and nothing is signed. (W-84)
3. **The start, the receipt, and the resend.** The shell signs one start with
   the action key, reveals both seed parts, and sends it on a route that needs
   no session. It resends the same bytes until it holds the engine's signed
   receipt or the deadline passes. A receipt that says the start was late shows
   the refused state with the verify link. A book round's result is in the same
   answer. A config round's `seedHash` arrives in the next Snapshot, and the
   shell computes the transcript root from it and the commitment's record hash.
   (W-86)
4. **The reveal check.** When the engine reveals `s`, the shell checks `H(s)`
   against the commitment it kept and recomputes the round seed. For a config
   round it checks the seed's hash against the Snapshot's `seedHash`; a
   mismatch, or a missing `seedHash` once `s` is revealed, fails. A book round's
   outcome and payout are recomputed by the verify page, not the shell, and an
   ended round with no `s` is covered there too. A failed check puts the page in
   the **failed-round state**: the verify link, one message on the operator
   channel (ADR-016), and no further bets in the page. (W-87, W-88)
5. **The evidence store.** The browser keeps the round's evidence in the tab's
   `sessionStorage`: both seed parts, the commitment, the signed start, and the
   receipt, written before each step that needs it. **The session token and the
   action key are never stored**, so a reload ends the session. This is the
   first exception to "secrets in memory only" (ADR-015). The open round and any
   start without a receipt are never evicted, finished rounds leave oldest
   first, and a full store refuses the bet. (W-85) After a reload the page says
   the session has ended and offers each kept round's verify link; it resends a
   kept book start that has no receipt. A new launch in the same tab first
   resends such a start, waits for its receipt or the deadline, deletes all kept
   evidence, then boots. (W-89, W-90)
6. **The verify page.** The verify link carries the round's evidence in its
   fragment, which a browser never sends to a server. The fragment can hold a
   seed the player typed; it is the player's own data, never leaves the browser,
   and the page removes it from the address bar after reading. The page checks
   every signature and the result itself, and fails the round when evidence and
   engine data disagree. It also reads the round's record from the contract the
   commitment's domain names, through one public endpoint that needs no key (the
   environment configuration's record endpoint), and compares it with the record
   the evidence implies. (V-36 to V-40)

## Tradeoffs

- A reload abandons a config round in play (the key is gone). The page says so
  before the first bet.
- Fairness rests on the evidence the player keeps. A player who closes the tab
  with no link and no download has only the engine's word.
- A start that arrives late is refused by the engine; the kit's resend and the
  five-minute deadline make that rare but do not remove it.

## Outcome

- [ADR-015](../../decisions/ADR-015-the-player-seeded-start-in-the-kit.md): the
  seed, the evidence store, and the commitment rule;
  [ADR-016](../../decisions/ADR-016-the-operator-protocol-se-operator-2.md): the
  operator message.
- [The signed start](../../specs/wrapper/the-signed-start.md) (W-82 to W-90,
  W-97 to W-99) and the verify page (V-36 to V-40).
