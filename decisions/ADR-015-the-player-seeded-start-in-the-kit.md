# ADR-015 — The player-seeded start in the kit: a seed before the bet, an evidence store, and no round without a valid commitment

- Status: proposed
- Date: 2026-12-08

## Context

A round's randomness comes from two random values, one locked in by the engine
and one by the browser, each before seeing the other's, for every game, with no
chain read in the browser (the backend's decision). The shell keeps every secret
in memory (W-11, W-12), and the kit must keep enough evidence to check the
engine's commitment and reveal, and to resend a start.

Three choices are costly to undo: where the seed is made and what travels with
the bet; the first exception to "secrets in memory only", because a public
repository and the player's shared devices make storage a security decision; and
what the page does when the engine's commitment is wrong.

Relates to: the backend's accepted decision on the one player-seeded start (its
ADR on that start), cited by name; [ADR-001](./ADR-001-toolchain-and-signing.md)
(no new runtime dependency);
[ADR-016](./ADR-016-the-operator-protocol-se-operator-2.md);
[the signed start](../specs/wrapper/the-signed-start.md) (W-82 to W-90, W-97 to
W-99) and
[what may be stored](../specs/wrapper/the-action-key-and-what-may-be-stored.md)
(W-11, W-12, W-85)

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
6. **Vendored vector sets are append-only.** A set is retired only when the
   engine has stopped publishing it and the code that reads it is deleted in the
   same change: removed from the lock, the catalog, and the package in one
   release, never edited in place, and its name never reused. Sets the verify
   page needs to check old rounds stay as long as an old round can be served
   (the kernel's `v1` vectors, `player-start/v1`, and the `se.snapshot/1` schema
   and vectors). The `contracts-drift` job must agree with the backend's
   manifest first.
7. **No chain read in the browser.** The shell reads no chain and the Wrapper
   needs no RPC origin; the verify page reads the round's record through one
   public endpoint (the configuration field `recordEndpoint`, V-40), in at most
   three calls ([ADR-026](./ADR-026-the-batched-record-check.md)).

## Consequences

- The first exception to the storage rule is a closed list: reviewers can check
  it by key name, and the scans fail on anything else.
- Evidence in the tab is readable by script on the Wrapper's own origin; it
  holds no secret, and a changed copy fails its signature check.
- A reload abandons a config round in play; a book start without a receipt is
  resent by the new page.
- A player with no link and no download has only the engine's word for the round
  once the tab closes.

## References

- [The signed start](../specs/wrapper/the-signed-start.md), the verify page
  (V-36 to V-40).
- The backend's accepted decision on the one player-seeded start, and its
  published vectors (`round-commitment/v1`, `player-start/v2`, the kernel's
  round-seed file), by name.
