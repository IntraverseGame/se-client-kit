# RFC-013 — The verify page checks a batched record

- Status: active (the proposal as trimmed; its outcome is in
  [ADR-026](../../decisions/ADR-026-the-batched-record-check.md) and
  [the batched record](../../specs/verify-page/the-batched-record.md))
- Relates to: the backend's decision to record rounds in signed batches;
  [ADR-015](../../decisions/ADR-015-the-player-seeded-start-in-the-kit.md).

## Problem

Check 20 reads one round from its registry contract. The engine will also record
rounds in batches: it signs a statement of each record, puts the statements in a
Merkle tree, and writes one signed root to a second contract. The registry then
holds nothing for the round, so the page would fail every batched round after 25
hours.

## Proposal

1. **The chain decides.** The page asks the registry first. A round the registry
   holds is checked as today, and fails when the verify data says `batched`.
   Only when the registry holds none, and the verify data says `batched`, does
   the page look for the root. The served form alone never makes a check pass.
   It makes one rule weaker: a config round that staff voided after its start,
   with no statement, is "not checked", where the per-round form fails it after
   25 hours. (V-46, V-47)
2. **The page recomputes the whole path**: the evidence hash of each statement,
   the engine's signature on it, the leaf, the Merkle path, the signed batch
   head, and then the root on chain, with its sequence number and leaf count.
   (V-47)
3. **The terms are compared by the page.** In the per-round form the contract
   compares a config round's terms hash with the registered one. In the batched
   form no contract does, so the page reads it. (V-47, item 6)
4. **A missing step is late, then a failure**: 25 hours from the time the record
   was due, as today. (V-47)
5. **A declared incident is shown and changes nothing.** (V-48, V-49)
6. **Check 10 reads the signed `closed` statement**, and a batched round that
   carries a close authorization fails. (V-23, item 10)

## Tradeoffs

- Up to three reads of the public endpoint for a batched round, where today
  there is one. No library and no new origin is added.
- The end time that starts the window of the last record is not signed. The page
  bounds it with the receipt's time (the start deadline without one), so a false
  one delays a failure by a day at most.
- A page with no `recordRootRegistry` in its configuration says "record not
  checked" for a batched round. It does not fail it.
