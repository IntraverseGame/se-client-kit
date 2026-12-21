# ADR-021 — The demo signer pin: a second signer and a derived domain for demo rounds

- Status: proposed
- Date: 2026-12-16

## Context

A demo round (Fun Mode) is played with play money and never reaches a registry.
The backend signs its commitment, start receipt, draw authorization, and close
authorization with a **demo key**, never the engine key the registries trust,
under an EIP-712 domain whose `chainId` is `0x44454D4F` (ASCII "DEMO", no
network's) and whose `verifyingContract` is the demo key's own address. The
kit's whole commitment check rests on one trust anchor, the pinned configuration
(a value a response carries is compared with it, never used in its place), so
the kit has to pin what verifies a demo round too, or accept a signer it was
never told about.

Relates to: the backend's Fun Mode decision, for the demo key and its signing
domain; [ADR-015](./ADR-015-the-player-seeded-start-in-the-kit.md) (the
commitment check and its single trust anchor);
[W-84 to W-86](../specs/wrapper/the-signed-start.md) (the commitment, start, and
receipt checks); [V-3, V-3b, V-3d and V-41](../specs/verify-page.md) (the verify
page's pins and its demo round);
[the shell package](../specs/client-kit/the-shell-package.md) (the session
configuration)

## Decision

1. **`demoSigner`**, an optional non-zero address, joins the environment
   configuration (the Wrapper's and the verifier's documents alike), next to
   `runtimeSigner`. It is a chain pin: a field of `PAGES_CHAIN_PINS`, and
   **never a field of an `earlierPins` entry** (a demo key is not rotated in; a
   leaked one is replaced).
2. **The demo domain is derived, never configured:** `{ name, version }` as the
   registries', `chainId` the constant `0x44454D4F`, `verifyingContract` the
   `demoSigner`. It is one domain for config and draw rounds. Nothing in a
   response selects it.
3. **The shell chooses by the Snapshot's `context.mode`.** `"demo"` (the backend
   sends it only for demo, and the schema allows `"real"` too) pins `demoSigner`
   and the demo domain; anything else pins `runtimeSigner` and the registry
   domain of the game kind. The choice is checked, not trusted: a demo round
   signed by the real key, or a real round signed by the demo key, fails the
   commitment check (`signature`). A demo round with no `demoSigner` pinned
   fails closed (`signer`). The receipt is checked against the signer the
   commitment passed with. A kept book start (W-89) is verified under the first
   of the two pins its commitment verifies under, since no session is there to
   say which.
4. **The verify page substitutes the pins for a demo round**: when the body says
   `demo: true` and the document has a `demoSigner`, the round is read under the
   demo signer and the derived domain, with no `earlierPins`; without a
   `demoSigner` it is refused at check 12, never read under the real pins. A
   round that is not marked demo is never read under the demo pin. Check 20 is
   not checked for a demo round ("Demo round, not recorded on chain") and does
   not qualify the verdict.
5. The Wrapper never offers a deposit in a demo session, and a demo session
   never carries one; that is the Wrapper's rule and has no bearing on the pin.

## Consequences

- A demo round fails closed until `demoSigner` is in `PAGES_CHAIN_PINS` and
  Pages is redeployed; with the backend's demo off, nothing breaks.
- A leaked demo key lets someone sign fake demo evidence only: no registry
  trusts it, and its chain id is not a real network. The key is replaced by a
  new pin.
- The Wrapper's and the verifier's validators and the Pages tool each gain the
  field, and the parity test keeps them alike.

## References

- The runbook's "Setting `demoSigner`"
  ([client-kit-release](../runbook/client-kit-release.md)).
