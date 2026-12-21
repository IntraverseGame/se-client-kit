# ADR-010 — `resize`'s height is a minimum, never a size

- Status: accepted
- Date: 2026-10-30

## Context

The operator protocol has one message the Wrapper sends on its own, `resize`,
whose `height` is "the height the Wrapper's content needs" (W-49b). The single
screen makes the Wrapper fill its iframe's viewport. Measured as the `<body>`'s
box, `height` would only echo the height the operator page already gave, and it
could loop: an operator page that sets the iframe's height from it, with a
border or padding under `box-sizing: border-box`, gives the Wrapper a smaller
viewport than the value it set, which the Wrapper reports, and the box shrinks
on every frame. The protocol fixes the message set and fields, not how `height`
is computed.

Relates to: [ADR-006](./ADR-006-the-operator-protocol-se-operator-1.md) (the
operator protocol, whose messages this ADR leaves unchanged),
[W-49d](../specs/wrapper/operator-embedding.md) and
[W-57](../specs/wrapper/the-single-screen.md#the-height)

## Decision

1. `resize`'s `height` is **the least height the Wrapper's content needs at its
   current width and text size**: the bar's reserved height, measured and
   rounded up, plus the stage's minimum (`H_min`, W-57). It is never the
   viewport's height or the `<body>`'s box, and it does not change with the
   round's state or the iframe's height.
2. An operator page uses it as a **minimum** (`min-height`) and gives the iframe
   its own box; it never sets the iframe's height from it.
3. This is **within the operator protocol**: the message, its fields, their type
   and bound, and the stated meaning in W-49b are unchanged, and the operator
   page MAY still ignore the message (W-49d).

## Consequences

- An operator page that sets the iframe's height from `resize` shrinks its
  iframe to the Wrapper's minimum; the embedding guide's sample uses
  `min-height`.
- No loop is possible: the value depends only on the width and the text size.

## References

- [Operator embedding](../specs/wrapper/operator-embedding.md), W-49b and W-49d
