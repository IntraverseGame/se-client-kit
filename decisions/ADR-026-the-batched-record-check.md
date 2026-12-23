# ADR-026 — The batched record check: the chain decides the form, and the root registry is pinned

- Status: proposed
- Date: 2026-12-23

## Context

A round's record can reach the chain in the registry contract, or in a signed
batch whose Merkle root is in the `RecordRootRegistry` contract. The verify data
says which, but that data is the engine's and is not trusted. The page also
needs the second contract's address from somewhere.

Relates to: [ADR-015](./ADR-015-the-player-seeded-start-in-the-kit.md), decision
7 (the page's chain read);
[the batched record](../specs/verify-page/the-batched-record.md) (V-46 to V-48);
[RFC-013](../rfcs/active/RFC-013-the-batched-record-check.md).

## Decision

1. **The registry is read first, and what it holds wins.** The batched form is
   considered only for a round the registry does not hold, and a `batched` round
   the registry does hold fails: the form is fixed when the round is created. A
   served form never turns a failure into a pass.
2. **`recordRootRegistry`**, an optional non-zero address, joins the verifier's
   configuration document next to `recordEndpoint`. It is a chain pin. It is
   never in the Wrapper's document, and the page never takes the address from a
   response.
3. **The signer set is the configuration's**: the pinned engine signer and that
   of each `earlierPins` pair with the same registry domain. A statement and its
   batch head may have different signers of the set, because a key can change
   between the two signatures.
4. **At most three reads per visit** (`getRound`, `rootOf`, `gameTerms`),
   through the one record endpoint, each encoded and decoded by hand. No
   dependency is added.
5. **`signing` holds the two messages**, `RecordStatement` and `BatchHead`,
   pinned by the backend's published vectors. The leaf and the Merkle path are
   the verify page's own code: no other app needs them.
6. **A declared incident is information.** It changes no status, window, or
   verdict.

## Consequences

- A batched round is "record not checked" until `recordRootRegistry` is in
  `PAGES_CHAIN_PINS` and Pages is redeployed. No round fails for its absence.
- A change of the engine signer needs the outgoing pair in `earlierPins` before
  its last batch head is posted, as it does for the per-round form.
- An endpoint that lies can hide a record or show a false root. It is the same
  trust the per-round read has, and anyone can repeat the reads.
- The page does not check who signed the head stored on chain, and a registry's
  owner can block or void roots, which the page then shows as a missing or
  voided record.

## References

- The runbook's "Setting `recordRootRegistry`"
  ([client-kit-release](../runbook/client-kit-release.md)).
