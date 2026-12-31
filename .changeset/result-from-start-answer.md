---
"@intraverse/se-client-shell": minor
"@intraverse/se-client-wrapper": minor
---

The player sees a round one request sooner: a book round's result, and a steps
round's board, come from the start's answer, and the Snapshot is read in the
background.

What a game developer needs to know. No message changed, and no game needs a new
build.

- A steps game is no longer sent `starting` for the round it starts: its first
  copy of the round is `active`.
- A book game's first copy of a round can be its result, with no `starting`
  before it.
- For a game without `overlap`, a later copy that only repeats one already
  given (same round, status, and step) is not sent.
- A book game that declares `reveal` without `overlap` behaves as before: the
  result comes with the Snapshot read.

The bridge gains an optional `onSent` and `sendSnapshot`'s `unlessRepeated`, and
the Wrapper records the local `se.play.press`, `se.play.game`, and
`se.play.bar` performance marks. Nothing is sent or stored.
