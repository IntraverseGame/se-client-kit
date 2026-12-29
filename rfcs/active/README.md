# Active RFCs

Proposals and accepted proposals with an open question. Use an RFC when a change
is significant, cross-cutting, or contested; a small, well-understood change
goes straight into a spec.

- File name `RFC-NNN-<slug>.md`, from
  [the RFC template](../../.ai/templates/rfc.md); status `draft`, `active`, or
  `accepted`.
- An RFC never overrides accepted specs or ADRs.
- An RFC states the problem, the proposal, and the open questions. Once
  accepted, its outcome lives in `specs/` (and an ADR if the choice is hard to
  reverse) and the RFC is trimmed to the proposal as accepted and a pointer to
  that outcome.
- When only part of an RFC is accepted, it stays here with status `active`; the
  open points stay open. It is archived once the last one is decided.
- Public: no secrets, internal hostnames, or personal data.

| RFC                                                        | Status   | Proposal                                                                                                                                               |
| ---------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [RFC-001](./RFC-001-operator-launch-contract.md)           | active   | the operator launch handshake, `resize`, lobby, deposit (ADR-006, ADR-011); Q4 (a standalone launch) and Q10 (a disguised Wrapper) open                |
| [RFC-002](./RFC-002-preview-mode-of-the-e2e-suite.md)      | accepted | a `preview` Playwright project for the backend-owned preview-stack run: variables, launch hook, allow-listed network, Cash or Crash page; Q11 open     |
| [RFC-009](./RFC-009-one-player-seeded-start-in-the-kit.md) | active   | the kit's side of the one player-seeded start: a seed before the bet, the evidence store, the commitment and reveal checks, no chain read (ADR-015)    |
| [RFC-010](./RFC-010-play-controls-part-2.md)               | active   | autoplay per operator (the Snapshot's `context.autoplay`), loss and win limits on a run, a turbo toggle (ADR-017); Q1 (autoplay of config rounds) open |
| [RFC-011](./RFC-011-overlapping-book-rounds.md)            | draft    | overlapping book rounds: manual bets of a book game in parallel up to a depth of 8, for a game that declares `overlap` (ADR-018)                       |
| [RFC-012](./RFC-012-sound.md)                              | draft    | sound over the controller protocol: a `sound` capability and message both ways, a "Sound" switch in the menu, `allow="autoplay"` (ADR-020)             |
| [RFC-013](./RFC-013-the-batched-record-check.md)           | active   | the verify page checks a record written in a signed batch: the registry first, then the statement, the path, the head, and the root on chain (ADR-026) |
