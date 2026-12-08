# ADR-015 — The player-seeded start in the kit: a seed before the bet, an evidence store, and no round without a valid commitment

- Status: proposed (recommended by
  [RFC-009](../rfcs/active/RFC-009-one-player-seeded-start-in-the-kit.md); to be
  accepted by the human maintainer); would supersede, once accepted,
  [ADR-013](./ADR-013-solana-entropy-sources.md) for rounds started under the
  `player-seed` rule set. ADR-013 stands for `block` rounds until rollout step 4
  (decision 6)
- Date: 2026-12-08
- Relates to:
  [RFC-009](../rfcs/active/RFC-009-one-player-seeded-start-in-the-kit.md);
  [RFC-007](../rfcs/archived/RFC-007-solana-entropy-in-the-browser.md)
  (withdrawn for new rounds);
  [RFC-008](../rfcs/active/RFC-008-signed-start-for-book-rounds.md) (amended);
  the backend's accepted decision on the one player-seeded start (its ADR on
  that start), cited by name; [ADR-001](./ADR-001-toolchain-and-signing.md) (no
  new runtime dependency); [ADR-008](./ADR-008-pages-deploy-with-wrangler.md)
  and [ADR-009](./ADR-009-production-pages-deploy-trigger-and-source.md) (a note
  each, below); [the signed start](../specs/wrapper/the-signed-start.md) (W-82
  to W-90, W-97 to W-99) and
  [what may be stored](../specs/wrapper/the-action-key-and-what-may-be-stored.md)
  (W-11, W-12, W-85)

## Context

Under today's rules (`block`) a round's randomness mixes in a Solana block, the
shell and the verify page read chains to check it, and the shell keeps every
secret and all evidence in memory (W-11, W-12; RFC-008 question 2). The backend
has accepted a second rule set, `player-seed`, in which the engine and the
browser each lock in a random value before seeing the other's, for every game,
with no chain read in the browser. The kit must handle both until the old rule
set is gone.

Four choices are costly to undo: where the seed is made and what travels with
the bet; the first exception to "secrets in memory only", because a public
repository and the player's shared devices make storage a security decision;
what the page does when the engine's commitment is wrong; and what becomes of
the vendored sets the old rule set used, given that vectors are append-only.

## Decision

1. **The seed is made before the bet, and only its hash travels with it.** The
   shell draws 32 fresh bytes; if the player typed a seed, the player's seed is
   the backend's tagged hash of the typed bytes and the fresh bytes, else the
   fresh bytes. The bet carries the tagged hash of the player's seed
   (`playerSeedHash`). Both seed parts are stored (decision 2) before the bet
   leaves. The shell refuses a commitment whose `H(s)` equals the seed hash.
   Formulas and tags are the backend's, vendored as vectors and implemented in
   `signing` with the dependency it already has.
2. **An evidence store, and the exception to "secrets in memory only".** The
   rule in `AGENTS.md` (and W-11, W-12) stays for what it protects: **the
   session token and the action key, and any key material or token-derived
   value, are never written to any storage and never leave memory.** The
   exception is a closed list of evidence: both seed parts (secret until the
   start is revealed, and no more than the player's own data), the engine's
   commitment, the player's signed start (a signature, not key material), the
   engine's receipt, the round id, the game kind (`book` or `config`), and the
   round secret `s` only after the engine revealed it (public then). It lives
   only in the tab's `sessionStorage`, under named keys, behind a port the shell
   owns (the Wrapper injects the adapter and falls back to memory when storage
   is blocked). `localStorage`, cookies, IndexedDB and the other storages stay
   forbidden. Rules:
   - Each item is written before the step that needs it: the seed and the
     commitment before the start reveals the seed, the signed start before it is
     first sent.
   - The store has a size cap. The open round and any start with no receipt are
     never evicted; finished rounds leave oldest first. When storage is full the
     bet is refused.
   - A reload keeps the evidence and ends the session (the key is gone). The
     page says so before the first bet.
   - A new launch resends any kept book start that has no receipt, waits for its
     receipt or the deadline, then deletes all kept evidence before it boots.
   - The scans that forbid storage today (the secret scans, the earlier-round
     tests) are rewritten to allow exactly the named keys and still fail on a
     token or a key. Never weakened.
3. **The page never proceeds without a valid commitment, and resends until it
   holds a receipt.** A commitment that fails any check (signature, round,
   stake, currency, game, version, key, seed hash, `H(s)` differing from the
   seed hash, a deadline still ahead) shows the failed-round state and stops: no
   start is signed. A bet with no answer is resolved by polling the Snapshot; if
   the engine made no round, the seed is dropped. The signed start is stored,
   then sent with the same bytes until a receipt arrives or the start deadline
   passes; a resend never replaces the seed or the signature.
4. **A wrong or missing reveal fails the round, visibly.** At the end the shell
   checks `H(s)` against the stored commitment and recomputes the round seed and
   the result. A failed check or a missing `s` puts the page in the failed-round
   state: the verify link, one message on the operator channel
   ([ADR-016](./ADR-016-the-operator-protocol-se-operator-2.md)), and no further
   bets in the page. The page never falls back to the engine's version.
5. **The verify link carries the evidence in its fragment.** The fragment can
   hold a typed seed. It is the player's own data, never sent anywhere, bounded,
   validated field by field, and removed from the address bar after it is read.
6. **Retiring vendored vector sets** (used by rollout step 4, never earlier). A
   set may be retired only when the engine has stopped publishing it and the
   code that reads it is deleted in the same change. Retiring means removing the
   set from the lock, the catalog and the package in one release, never editing
   a file in place, and never publishing a set under a retired name again; the
   name is never reused. Sets the verify page needs to check old rounds stay as
   long as an old round can be served: the kernel's `v1` vectors,
   `player-start/v1`, and the `se.snapshot/1` schema and vectors. The
   `entropy/v1/solana` set and the Solana Snapshot vectors are the first
   candidates, at step 4. The lists in `AGENTS.md` and the contracts spec change
   in the retiring change, and the `contracts-drift` job must agree with the
   backend's manifest first.
7. **ADR-013 for new rounds, and a note on ADR-008 and ADR-009.** The
   `entropyChainKind` field, the genesis hashes in code and the tip check stay
   for `block` rounds and are deleted at step 4. For `player-seed` rounds the
   shell reads no chain and the Wrapper needs no RPC origin; the verify page
   reads one record through one public endpoint (the new configuration field,
   V-40). Until step 4 nothing is removed from any configuration document or
   secret, and new fields are optional.

## Alternatives considered

- **Memory only** (RFC-008 question 2). Rejected: a reload loses the only copy
  that proves the commitment, and a book start with no receipt could not be
  resent.
- **`localStorage` or IndexedDB.** Rejected: the evidence would outlive the tab
  on a shared device. `sessionStorage` is per tab, on the kit's own origin, and
  the game's origin cannot read it.
- **Keep the action key too, so a reload continues a config round.** Rejected: a
  key in storage is the failure this repository exists to prevent.
- **Proceed on an unchecked commitment and verify later.** Rejected: the first
  signature would already have been made over an unchecked statement.
- **Retire a vector set by editing it in place.** Rejected: vectors are
  append-only.

## Consequences / tradeoffs

- The first exception to the storage rule is a closed list: reviewers can check
  it by key name, and the scans fail on anything else.
- Evidence in the tab is readable by script on the Wrapper's own origin; it
  holds no secret, and a changed copy fails its signature check.
- A reload abandons a config round in play; a book start without a receipt is
  resent by the new page.
- The shell, `signing`, `snapshot`, `play-client` and the verify page carry both
  rule sets until step 4, so the bundles grow before they shrink.
- A player with no link and no download has only the engine's word for the round
  once the tab closes.

## Notes on earlier decisions

- **[ADR-008](./ADR-008-pages-deploy-with-wrangler.md).** The environment
  documents' closed field list and the `connect-src` built from the entropy
  sources are unchanged by this decision; they change at step 4, when the
  Wrapper's `connect-src` becomes `'self'` and the verifier lists only its
  record endpoint's origin. Decision 8 (a staging run with a quorum of one)
  stops mattering for new rounds.
- **[ADR-009](./ADR-009-production-pages-deploy-trigger-and-source.md).** The
  rule that the configuration tool refuses what the deploy would refuse stands;
  the production quorum and cluster rules go with step 4.

## References

- [RFC-009](../rfcs/active/RFC-009-one-player-seeded-start-in-the-kit.md),
  [the signed start](../specs/wrapper/the-signed-start.md), the verify page
  (V-36 to V-40).
- The backend's accepted decision on the one player-seeded start, and its
  published vectors (`round-commitment/v1`, `player-start/v2`, the kernel's
  round-seed file), by name.
