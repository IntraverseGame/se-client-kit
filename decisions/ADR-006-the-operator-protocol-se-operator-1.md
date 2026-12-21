# ADR-006 — The operator protocol `se.operator/1`: a separate protocol, operator first with record-then-check, and lobby and deposit as navigations

- Status: accepted
- Date: 2026-10-20

## Context

The Wrapper runs in an iframe on the SE origin, embedded by an operator page on
origin A, and hosts the game in a second iframe on origin D. The operator page
and the Wrapper need an origin- and source-checked handshake: without one, a
framed Wrapper cannot learn its parent's origin on a browser without
`location.ancestorOrigins` (Firefox), and fails closed there.

Operators build against this protocol, and a change reaches every integration.
What the backend provides: the launch handshake is this repository's to design;
the backend has no mechanism for `resize`, `lobby`, or `deposit`; the lobby and
the deposit reach the Wrapper only as operator-supplied URLs in the Snapshot's
`context.links`; and capabilities come from the backend's Snapshot negotiation,
never from the operator handshake.

## Decision

1. **A separate protocol, `se.operator/1`,** between the operator page (the
   Wrapper's `window.parent`) and the Wrapper, apart from the game's
   `se.controller/1`. It has three messages: `hello` (operator to Wrapper),
   `welcome` and `resize` (Wrapper to operator). Every message carries
   `schema: "se.operator/1"` and a `type`, is a plain object with exactly its
   fields, and carries no secret, round id, session id, or amount. The Wrapper
   has one `message` listener that routes by `event.source` before it parses
   (the parent to this channel, the game frame to the controller bridge), so a
   message valid on one channel never parses on the other. Within `/1` the
   message set is frozen; a change is `se.operator/2`. The protocol carries no
   capability declaration.
2. **The operator page sends first, and the Wrapper records, then checks.** The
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
3. **Lobby and deposit are navigations, not messages.** They are the player's
   clicks on the Wrapper's own anchors, which follow the Snapshot's
   `context.links`: the lobby navigates the top-level window (`target="_top"`)
   and must be on `operatorOrigins`; the deposit opens a new browsing context
   (`noopener noreferrer`) and may be any `https:` URL. No URL is ever taken
   from a message, and no message, poll, timer, or game message causes a
   navigation.

The normative text, its states table, its log reasons, and the test plan are in
[specs/wrapper/operator-embedding.md](../specs/wrapper/operator-embedding.md);
the reasoning is in
[RFC-001](../rfcs/active/RFC-001-operator-launch-contract.md).
[ADR-016](./ADR-016-the-operator-protocol-se-operator-2.md) (proposed) proposes
`se.operator/2`, which adds one message to this set.

## Consequences

- Where `location.ancestorOrigins` is missing, an integration needs a few lines
  of operator script (`hello` until `welcome`); the lobby and deposit need no
  script at all.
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
- A change to the message set or a message's fields is a new protocol version,
  through a new ADR.
