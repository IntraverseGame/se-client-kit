# ADR-016 — The operator protocol `se.operator/2`: version 1 plus one message, that a round failed its check

- Status: proposed (to be accepted by the human maintainer); supersedes, once
  accepted, [ADR-006](./ADR-006-the-operator-protocol-se-operator-1.md)
- Date: 2026-12-08
- Relates to:
  [RFC-009](../rfcs/active/RFC-009-one-player-seeded-start-in-the-kit.md)
  (section 4), [ADR-015](./ADR-015-the-player-seeded-start-in-the-kit.md)
  (decision 4), [ADR-011](./ADR-011-no-hello-where-the-parent-is-proven.md),
  [RFC-001](../rfcs/active/RFC-001-operator-launch-contract.md),
  [specs/wrapper/operator-embedding.md](../specs/wrapper/operator-embedding.md)
  (W-49b, W-88)

## Context

ADR-006 froze `se.operator/1` at three messages (`hello`, `welcome`, `resize`)
and forbids a round id, session id, secret or amount in any of them (W-49b); a
change to the set is `se.operator/2` by a new ADR that supersedes ADR-006.

The player-seeded start (ADR-015) adds an event the operator has a legitimate
interest in: the Wrapper checked a round against the commitment it kept, and the
round failed the check. The operator cannot learn it any other way, and the
Wrapper is the only code that knows it.

## Decision

1. **`se.operator/2` is `se.operator/1` plus one message.** Every message of
   version 1 (`hello`, `welcome`, `resize`), its fields, the handshake, the
   operator-first rule, the origin checks and the lobby and deposit navigations
   are unchanged and keep their rules from ADR-006 and ADR-011, which this ADR
   restates only by reference.
2. **The new message** is sent Wrapper to operator, with
   `schema: "se.operator/2"`, and says that a round failed its check. It is a
   plain object with exactly its fields: the schema, the type (provisionally
   `roundFailed`, the human to confirm the name), and nothing else. **It names
   no round**, and carries no round id, session id, token, key, seed, amount, or
   evidence: the operator learns that a check failed, not which round.
3. **Version 1 listeners are expected to keep working.** The Wrapper sends every
   version 1 message exactly as before, with `schema: "se.operator/1"`, and
   sends the new message only with `schema: "se.operator/2"`. The Wrapper sends
   nothing else in version 2, so the two versions never mix inside one message,
   and it still parses the parent's messages as version 1 only. How an operator
   page's own listener treats a `schema` it does not know is the operator's
   code, so this is an expectation and not a guarantee; the operator integration
   guidance (added with the code, decision 5) says to ignore it.
4. **Once per failed round.** The message is sent once for each round that fails
   its check, from the failed-round state (W-88). It is sent whether or not the
   page is framed with a handshake; an unframed page sends nothing (there is no
   operator).
5. **The operator integration guidance** in this repository gains the message
   and its guarantee that it names no round.
6. A further change to the message set or a message's fields is `se.operator/3`
   by a new ADR that supersedes this one.

## Alternatives considered

- **Put a round id in the message.** Useful to an operator's support, but
  W-49b's rule (no round id) protects the player's privacy from the page that
  frames the Wrapper, and the verify link already lets the player report a
  round. Rejected.
- **A field added to a version 1 message.** Breaks the frozen set and every
  strict listener. Rejected.
- **No message; show the failed round to the player only.** The operator would
  not learn of a check failure until the player reports it. Rejected for the
  failed-round state's purpose.
- **A new protocol apart from `se.operator`.** Two channels for one counterparty
  and one trust level. Rejected.

## Consequences / tradeoffs

- An operator integration gains one optional message to handle; one that ignores
  it works as before.
- The operator learns that a round failed but not which; it cannot tie the
  message to a bet without the player's help.
- The Wrapper carries two schema strings on the operator channel.
- ADR-006's decisions 2 and 3 stand unchanged; only decision 1's "frozen within
  `/1`, a change is `/2`" is acted on here.

## References

- [ADR-006](./ADR-006-the-operator-protocol-se-operator-1.md) (superseded; its
  decisions on the handshake and on lobby and deposit are carried into version 2
  unchanged).
- [specs/wrapper/operator-embedding.md](../specs/wrapper/operator-embedding.md).
