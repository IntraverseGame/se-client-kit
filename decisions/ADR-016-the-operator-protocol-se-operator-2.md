# ADR-016 — The operator protocol `se.operator/2`: a separate protocol, operator first with record-then-check, lobby and deposit as navigations, and one message that a round failed its check

- Status: proposed
- Date: 2026-12-08

## Context

The Wrapper runs in an iframe on the SE origin, embedded by an operator page on
origin A, and hosts the game in a second iframe on origin D. The operator page
and the Wrapper need an origin- and source-checked handshake, and the Wrapper
needs to tell the operator a few things. Without a handshake, a framed Wrapper
cannot learn its parent's origin on a browser without
`location.ancestorOrigins`.

Operators build against this protocol, and a change reaches every integration.
What the backend provides: the launch handshake is this repository's to design;
the backend has no mechanism for `resize`, `lobby`, or `deposit`; the lobby and
the deposit reach the Wrapper only as operator-supplied URLs in the Snapshot's
`context.links`; and capabilities come from the backend's Snapshot negotiation,
never from the operator handshake.

The player-seeded start (ADR-015) adds an event the operator has a legitimate
interest in: the Wrapper checked a round against the commitment it kept, and the
round failed the check. The operator cannot learn it any other way, and the
Wrapper is the only code that knows it.

Relates to: [ADR-011](./ADR-011-no-hello-where-the-parent-is-proven.md) (no
`hello` where the parent is proven),
[ADR-015](./ADR-015-the-player-seeded-start-in-the-kit.md) (decision 4),
[ADR-010](./ADR-010-resize-height-is-a-minimum.md),
[specs/wrapper/operator-embedding.md](../specs/wrapper/operator-embedding.md)
(W-49 to W-49f, W-88), and
[the game iframe and the controller boundary](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
(`se.controller/1`, W-38)

## Decision

1. **A separate protocol, `se.operator/2`,** between the operator page (the
   Wrapper's `window.parent`) and the Wrapper, apart from the game's
   `se.controller/1`. It has four messages: `hello` (operator to Wrapper),
   `welcome`, `resize`, and `roundFailed` (Wrapper to operator). Every message
   is a plain object with exactly its fields and carries a `schema` and a
   `type`; none carries a secret, round id, session id, or amount. The Wrapper
   has one `message` listener that routes by `event.source` before it parses
   (the parent to this channel, the game frame to the controller bridge), so a
   message valid on one channel never parses on the other. The protocol carries
   no capability declaration. The message set is closed; a further change is
   `se.operator/3` by a new ADR that replaces this one.
2. **Versions on the wire.** `hello`, `welcome`, and `resize` carry
   `schema: "se.operator/1"`; `roundFailed` carries `schema: "se.operator/2"`.
   The Wrapper sends each message with its own schema, so the two never mix
   inside one message, and it parses the parent's messages as `/1` only. How an
   operator page's own listener treats a `schema` it does not know is the
   operator's code; the operator integration guidance says to ignore it.
3. **The operator page sends first, and the Wrapper records, then checks.** The
   operator page posts `hello` to the Wrapper's window with `targetOrigin` set
   to the SE origin, and repeats it until `welcome` arrives. The Wrapper records
   the first well-formed `hello` from `window.parent`, with its browser-set
   origin, before its configuration is validated, and checks it against
   `operatorOrigins` once it is; the first valid `hello` fixes the operator
   origin for the document's life, and a later one from that origin is answered
   with `welcome` again. Until the handshake is accepted on a framed page, the
   Wrapper redeems nothing, starts no round, signs nothing, and mounts no game;
   with no valid `hello` within 10 s of validation it shows the
   configuration-error state, finally. Only direct embedding
   (`window.parent === window.top`) is supported. The handshake is skipped where
   `location.ancestorOrigins` proves a single listed parent
   ([ADR-011](./ADR-011-no-hello-where-the-parent-is-proven.md)); it is required
   where that list is missing.
4. **Lobby and deposit are navigations, not messages.** They are the player's
   clicks on the Wrapper's own anchors, which follow the Snapshot's
   `context.links`: the lobby navigates the top-level window (`target="_top"`)
   and must be on `operatorOrigins`; the deposit opens a new browsing context
   (`noopener noreferrer`) and may be any `https:` URL. No URL is ever taken
   from a message, and no message, poll, timer, or game message causes a
   navigation.
5. **`resize`'s `height`** is a minimum, never a size
   ([ADR-010](./ADR-010-resize-height-is-a-minimum.md)).
6. **`roundFailed`** is sent Wrapper to operator and says that a round failed
   its check. Its fields are the schema and the type and nothing else. **It
   names no round**: the operator learns that a check failed, not which round.
   It is sent once for each round that fails its check, from the failed-round
   state (W-88), on a framed page with an accepted operator origin; an unframed
   page sends nothing (there is no operator). The operator integration guidance
   in this repository documents the message and its guarantee that it names no
   round.

The normative text, its states table, its log reasons, and the test plan are in
[specs/wrapper/operator-embedding.md](../specs/wrapper/operator-embedding.md).

## Consequences

- Where `location.ancestorOrigins` is missing, an integration needs a few lines
  of operator script (`hello` until `welcome`); the operator guidance says to
  send `hello` everywhere. The lobby and deposit need no script at all.
- Gating the redeem adds a `postMessage` round trip to the launch where the
  handshake is required; a missing operator script costs up to the 10 s timeout
  before the error is shown. The launch code lives 60 s from the operator's
  Launch call, which covers the kit's worst case of about 25 s. The 60 s holds
  only while W-43's 15 s and the 10 s handshake timeout stay at or below those
  defaults; raising either, by a change of the default or by an environment's
  configuration, needs the backend told first.
- An aggregator that nests the Wrapper two levels deep is not supported.
- The lobby's top-level navigation depends on the browsers' user-activation rule
  for cross-origin frames and on the operator not sandboxing the iframe.
- An operator whose lobby is on another origin must list that origin, which also
  lets it frame the Wrapper.
- An operator that ignores `roundFailed` works as before; one that handles it
  cannot tie the message to a bet without the player's help (the round id stays
  private to the player, who has the verify link).
- The Wrapper carries two schema strings on the operator channel.

## References

- [specs/wrapper.md](../specs/wrapper.md) (W-49's summary, the Boundary, the
  configuration rules, the test plan),
  [specs/wrapper/operator-embedding.md](../specs/wrapper/operator-embedding.md).
- The HTML standard: `postMessage`, `location.ancestorOrigins` and its masking,
  and the user-activation rule for top-level navigation from a frame.
- Backend-owned contracts, by name: the launch URL contract, the Snapshot schema
  `se.snapshot/1` (`context.links`), `sessions:redeem`.
