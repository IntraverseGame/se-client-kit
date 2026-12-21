# RFC-001 — The operator launch contract: the handshake, resize, lobby, and deposit

- Status: active (partly accepted; Q4 and Q10 open). The outcome is in
  [ADR-006](../../decisions/ADR-006-the-operator-protocol-se-operator-1.md),
  [ADR-011](../../decisions/ADR-011-no-hello-where-the-parent-is-proven.md),
  [ADR-007](../../decisions/ADR-007-no-public-suffix-list.md), and
  [`specs/wrapper/operator-embedding.md`](../../specs/wrapper/operator-embedding.md)
  (W-49 to W-49f), which are canonical.

## Problem

The Wrapper runs in an iframe on the SE origin, embedded by an operator page on
origin A, and hosts the game in a second iframe on origin D. The Wrapper accepts
a message from the operator only when `event.source === window.parent` and
`event.origin` is in `operatorOrigins`, replies only to that origin, and parses
against a closed schema. Three things need a defined protocol to be testable:

- the handshake: its messages, who sends first, its versioning, its
  `targetOrigin` rules, its timeouts, and what a missing or invalid handshake
  does. Where `location.ancestorOrigins` is missing, only a handshake can name
  the parent;
- `resize`, `lobby`, and `deposit`, which the Boundary section names as messages
  to the operator page;
- defense in depth for clickjacking: `frame-ancestors` is the primary control
  but is a response header the deploy side fills, so a missing or wrong header
  leaves only the Wrapper's own checks.

The backend has no mechanism for `resize`, `lobby`, or `deposit`; the lobby and
deposit reach the Wrapper only as operator-supplied URLs in the Snapshot's
`context.links` (each an `https:` URL); and the backend's only capability notion
is the Snapshot's own variant negotiation. Capabilities never come from the
operator handshake.

## Proposal (as accepted)

1. **A separate protocol, `se.operator/1`** (`/2` is proposed in
   [ADR-016](../../decisions/ADR-016-the-operator-protocol-se-operator-2.md)),
   between the operator page (the Wrapper's `window.parent`) and the Wrapper,
   apart from `se.controller/1`: different trust, cadence, and audience, and one
   channel's message never parses on the other. A closed schema; nothing secret.
2. **The operator page sends first**, and the Wrapper records the first
   well-formed `hello` from `window.parent` before its configuration is
   validated, checks it after, and answers a later valid `hello` with `welcome`
   again. The redeem, the start, and every signature wait for the handshake. It
   is required on a framed browser where `location.ancestorOrigins` is missing
   and optional where it proves a single listed parent (ADR-011). Only direct
   embedding (`window.parent === window.top`) is supported. The timeout is 10 s,
   final.
3. **`resize`** carries a height bounded at 16384 CSS pixels (ADR-010 gives it
   its meaning).
4. **Lobby and deposit are navigations** to the Snapshot's `context.links`, not
   messages: the lobby's origin must be on `operatorOrigins`, the deposit may be
   any `https:` URL. Neither control is offered while `starting`, `active`, or
   `resolving`, or while an action is pending. After a deposit in another tab,
   one debounced read happens when the page becomes visible again
   (`visibilitychange`).
5. **No operator-origin binding:** any listed operator origin may frame any
   launch; a later contract change may serve the session's operator origin on
   `sessions:redeem`.
6. **The refusal log** is one event, `embedding.refused`, with the reasons
   `nested`, `operator-not-allowed`, and `handshake-timeout` among others.
   `operatorOrigins`, `gameOrigins`, and the SE origin share no entry; a
   configuration that breaks this is refused.
7. **The launch code's lifetime** is 60 s from the operator's Launch call; the
   kit's worst case before the redeem is about 25 s. That holds only while
   W-43's 15 s and the 10 s handshake stay at or below those defaults; raising
   either needs the backend told first.

## Open questions

- **Q4: a standalone launch.** Today a launch that is not framed needs no
  handshake and the links navigate the Wrapper's own window. Whether to require
  framing is undecided.
- **Q10: a listed operator that disguises the Wrapper.** A residual risk with no
  technical control in the first release (a contractual control on listed
  operators); whether a technical control (a visibility check; no cross-browser
  API exists today) comes later is undecided.
