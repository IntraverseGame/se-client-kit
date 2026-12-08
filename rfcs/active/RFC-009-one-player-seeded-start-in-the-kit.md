# RFC-009 — One player-seeded start for every round, and no blockchain read in the browser

- Status: active (proposed 2026-12-08; the kit's side of the backend's accepted
  one player-seeded start decision, built in rollout step 1 as a kit that
  handles both rule sets)
- Author: se-client-kit maintainers
- Created: 2026-12-08
- Relates to: the backend's accepted decision on the one player-seeded start
  (its ADR on that start, and the RFC behind it), cited by name;
  [the signed start](../../specs/wrapper/the-signed-start.md);
  [the verify page](../../specs/verify-page.md);
  [ADR-015](../../decisions/ADR-015-the-player-seeded-start-in-the-kit.md) and
  [ADR-016](../../decisions/ADR-016-the-operator-protocol-se-operator-2.md).
- Withdraws: [RFC-007](../archived/RFC-007-solana-entropy-in-the-browser.md),
  for rounds started under the new rules.
- Amends: [RFC-008](./RFC-008-signed-start-for-book-rounds.md).

## Problem

A round's randomness mixes in a Solana block today, and the browser reads Solana
to check it: the shell's tip check for a config round (W-26b), the shell's slot
read for a book round (W-78), and the verify page's block check (V-12, check 6).
The block does not protect the player. It costs paid providers whose keys ship
in the page, and it is the kit's largest body of code that only reads chains. A
config round also waits for a commitment on Etherlink before the player can
move, and the kit's start for a book round (RFC-008) signs over a slot the
browser had to pick.

## Motivation

- **One rule for every game.** The engine and the browser each lock in a random
  value before seeing the other's; the result comes from both. The page reads no
  chain, so no provider key and no RPC origin is needed to play.
- **A faster start.** No round waits for a blockchain.
- **One flow, one set of tests**, in place of a config flow (tip check, bind
  verification) and a book flow (signed start with a slot).

## Proposed solution

The kit handles two **rule sets** and chooses by the document it is given:

- **`block`**: today's rules. Old rounds only. Nothing in them changes in this
  RFC.
- **`player-seed`**: this RFC, for both kinds of game. A round never changes
  rule set. The Snapshot's version says which: `se.snapshot/1` is `block`,
  `se.snapshot/2` is `player-seed`.

### 1. The seed is made before the bet

The shell makes 32 fresh random bytes. If the player typed a seed (1 to 64 UTF-8
bytes), the player's seed is a hash that mixes the typed value and the fresh
bytes; otherwise it is the fresh bytes. The bet carries only the hash of that
seed (`playerSeedHash`). Both parts are shown to the player after the round. The
formulas and their tags are the backend's, vendored as vectors; the kit
implements them in `signing`. (W-83)

### 2. The commitment

The answer to the bet is a Snapshot that carries the engine's signed commitment:
the round, its stake, currency and game, `H(s)`, the hash of the player's seed,
the player's key, the hash of the record that opens the round, and a start
deadline. The shell refuses unless every field is the one it asked for or holds,
the signature is the engine's under the pinned domain, the deadline is still
ahead, and `H(s)` differs from the seed hash. **A round with no valid commitment
never proceeds**: the page shows the failed-round state and nothing is signed.
(W-84)

### 3. The start, the receipt, and the resend

The shell signs one start with the action key, reveals both seed parts, and
sends it on a route that needs no session. It resends the same bytes until it
holds the engine's signed receipt or the deadline passes. A receipt that says
the start was late shows the refused state with the verify link. A book round's
result is in the same answer. A config round's `seedHash` arrives in the next
Snapshot, and the shell computes the transcript root from it and the
commitment's record hash; play then continues as today. (W-86)

### 4. The reveal check

When the engine reveals `s`, the shell checks `H(s)` against the commitment it
kept and recomputes the round seed. For a config round it checks the seed's hash
against the Snapshot's `seedHash`; a mismatch, or a missing `seedHash` once `s`
is revealed, fails. A book round's outcome and payout are recomputed by the
verify page, not the shell, and an ended round with no `s` is covered there too,
since the Snapshot publishes no reveal interval. A failed check puts the page in
the **failed-round state**: the verify link, one message on the operator channel
(ADR-016), and no further bets in the page. (W-87, W-88)

### 5. The evidence store

The browser keeps the round's evidence in the tab's `sessionStorage`: both seed
parts, the commitment, the signed start, and the receipt. It is written before
each step that needs it (the seed and commitment before the start is revealed,
the signed start before it is first sent). **The session token and the action
key are never stored**; they stay in memory, so a reload ends the session. This
is the first exception to "secrets in memory only" (ADR-015). Storage has a size
cap; the open round and any start without a receipt are never evicted, finished
rounds leave oldest first, and a full store refuses the bet. (W-85)

After a reload the page says the session has ended and offers each kept round's
verify link; it resends a kept book start that has no receipt. A new launch in
the same tab first resends such a start, waits for its receipt or the deadline,
deletes all kept evidence, then boots. (W-89, W-90)

### 6. The verify page

The verify link carries the round's evidence in its fragment, which a browser
never sends to a server. The fragment can hold a seed the player typed. It is
the player's own data, it never leaves the browser, and the page removes it from
the address bar after reading. The page chooses the rule set from the evidence,
checks every signature and the result itself, and fails the round when evidence
and engine data disagree. It also reads the round's record from the contract the
commitment's domain names, through one public endpoint that needs no key, and
compares it with the record the evidence implies. (V-36 to V-39)

### 7. Settings

`refuseOldRuleStarts` (default false) makes the shell refuse a start answered
under `block`. The environment configuration gains the verify page's record
endpoint. Neither removes anything: the chain-reading code, its configuration
and its secrets go in a later step. (W-97, V-40)

## Alternatives

- **Keep `block` and add the player's seed.** Keeps every chain read and the
  config wait. Rejected: it keeps the cost this RFC removes.
- **Keep the evidence in memory only** (RFC-008, question 2). A reload then
  loses the one copy that proves the commitment, and a book start without a
  receipt could not be resent. Rejected for the exception in ADR-015.
- **`localStorage` or IndexedDB for the evidence.** Survives the tab, so the
  next person on a shared device could read it. Rejected; `sessionStorage` ends
  with the tab (OQ-9 stays rejected for the same reason).
- **Evidence only in a downloaded file.** The player would have to act before
  closing the tab. The link and a download carry the same content.
- **A new Snapshot schema version without a rule-set switch in the shell.** The
  Snapshot version is the rule set's marker; no second marker is added.

## Tradeoffs

- Two flows run until the old one is deleted; the kit's size and tests grow
  before they shrink.
- A reload abandons a config round in play (the key is gone). The page says so
  before the first bet.
- Fairness rests on the evidence the player keeps. A player who closes the tab
  with no link and no download has only the engine's word.
- A start that arrives late is refused by the engine; the kit's resend and the
  five-minute deadline make that rare but do not remove it.

## Impact

- `contracts`, `signing`, `snapshot`, `play-client`, `shell`, the Wrapper and
  the verify page change; `signing` gains the three messages and the hashes (no
  new dependency); the e2e suite's fake Play API answers from vendored vectors.
- Specs: [the signed start](../../specs/wrapper/the-signed-start.md) (W-82 to
  W-90, W-97 to W-99), the verify page (V-36 to V-40), the shell and the other
  package specs, and the amended ids listed in the specs' amendment notes.
- Public names added: the setting `refuseOldRuleStarts`, the operator message of
  ADR-016, and the verify page's record-endpoint field.

## Migration considerations

Rollout follows the backend's four steps, from the kit's side:

1. **This change**: a kit that handles both rule sets. `refuseOldRuleStarts`
   false everywhere. The kit can be deployed before the engine switches.
2. The engine and `refuseOldRuleStarts` switch together, per environment,
   staging first.
3. The engine stops reading chains once no `block` round is open.
4. The chain-reading code, its configuration fields, its secrets and its
   response-header origins are deleted, and the vendored sets used only by it
   are retired (ADR-015 states the rule). RFC-007 is archived then.

New configuration fields are optional, so a kit built before the secret changes
still loads it. Old rounds stay verifiable under `block` for good.

## Unresolved questions

Tracked in the Wrapper spec's decided questions: the evidence store's size cap
(OQ-19), the words the player reads (OQ-20), the public names this change adds
(OQ-21), and how the player's typed seed works while the engine still answers
under `block` (OQ-22), and that no recorded verify bodies exist yet for the new
rule set (OQ-23), and where the game's identity comes from, since the launch
does not carry it (OQ-24).
