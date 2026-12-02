# Active RFCs

Proposals that are not accepted yet. Use an RFC when a change is significant,
cross-cutting, or contested; a small, well-understood change goes straight into
a spec.

- File name `RFC-NNN-<slug>.md`, from
  [the RFC template](../../.ai/templates/rfc.md); status `draft` or `active`.
- An RFC never overrides accepted specs or ADRs.
- When accepted, its durable content moves into `specs/` (and an ADR if the
  choice is hard to reverse), its status becomes `archived`, and the file moves
  to [`../archived/`](../archived/).
- When only part of an RFC is accepted, it stays here with status `active` and a
  dated Decisions section that names, for each accepted point, the spec or ADR
  that now holds it; the open points stay open. It is archived once the last one
  is decided.
- Public: no secrets, internal hostnames, or personal data.

| RFC                                                   | Status | Proposal                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ----------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [RFC-001](./RFC-001-operator-launch-contract.md)      | active | the operator launch handshake (`se.operator/1`), `resize`, lobby, deposit; mostly accepted 2026-10-18 (Q2 narrowed 2026-11-10, ADR-011) (in the specs, ADR-006, ADR-007); Q4 and Q10 open (Q16 decided 2026-10-20)                                                                                                                                                                                                                                                                                                                                                                                 |
| [RFC-002](./RFC-002-preview-mode-of-the-e2e-suite.md) | active | a `preview` Playwright project for the backend-owned preview-stack run (T-10 to T-12, W-29): variables, launch hook, allow-listed network, Cash or Crash page, pin recipe; built (#127), its decisions of 2026-10-26 in the e2e suite; Q11 open (Q12 and Q13 settled)                                                                                                                                                                                                                                                                                                                              |
| [RFC-007](./RFC-007-solana-entropy-in-the-browser.md) | active | Solana entropy in the tip check (W-26b) and the verify page's check 6 (#235): `entropyChainKind` per source, genesis hashes in code, base58 in the verify page, the browser's RPC rules; Q1 to Q16 decided; ADR-013 accepted 2026-11-20; slices 1 to 7 merged (#251, #252, #263, #253)                                                                                                                                                                                                                                                                                                             |
| [RFC-008](./RFC-008-signed-start-for-book-rounds.md)  | active | a signed start for book rounds (the backend's RFC-021 / ADR-068): the client seed after `H(s)`, the finalized slot with the engine's as fallback, one `PlayerStart` per round, `rounds:submitStart`, and the verify page's checks; accepted 2026-12-02 (#320) and folded into the specs (W-75 to W-81, V-24); Q1 decided (`drawRegistryDomain`, built); Q2 decided (memory only); Q3 drafted (PROVISIONAL) and Q4 open; `signing`, `play-client`, `shell`, the Wrapper, and the verify page built (V-24: checks 5 to 7 amended and check 11, labels PROVISIONAL; the on-chain draw record pending) |
