# `@intraverse/se-client-reference-game`

A minimal game for the SuperEngine Wrapper: it plays Coin Flip and, as rows of
tiles, any other `steps` round, Cash or Crash included, and shows the draw of a
book round (the `playback` presentation).

**This is not a production game.** It exists for the kit's own tests, as the
game the end-to-end suite loads, and as a sample for game developers who build a
game for the Wrapper. It has no artwork, no sound, and no translations. It plays
whatever `steps` configuration the Snapshot carries: Coin Flip's one step of two
options as heads or tails, and any other as a row of tiles per step. The
cash-out is the Wrapper's control, not the game's. On a book round it shows the
drawn row, its display multiplier, and the round's events as plain text, at once
and with no animation; it knows nothing of a game's event types, and a book
round takes no pick.

**Status:** pre-release. It is an application, not an npm package, and is never
published.

## What it shows

How a game talks to the Wrapper through the controller protocol
`se.controller/1`, and nothing more:

- It runs in a sandboxed iframe at its own origin and holds no key, no token,
  and no amount. The Wrapper shows the bet and the money; the game shows the
  round and asks for a pick.
- It takes only the type definitions of the protocol, with `import type` from
  `@intraverse/se-client-shell/controller`. That subpath has types only, and the
  game's build refuses any package at run time, so no code of the kit or of any
  other package reaches its bundle.
- Its page carries a Content Security Policy that allows only its own scripts
  and stylesheets.
- On load it sends `hello`, declaring the `steps` and `playback` presentations,
  all seven round statuses, and the `inset`, `turbo`, and `reveal` capabilities.
- It accepts a message only from its parent window, at its parent's origin, and
  only when the message matches the protocol exactly: a `snapshot` with the
  game's copy of the round, a `reject` for its own pick, a `layout` (the band
  the Wrapper's bar covers), or a `settings` (the player's turbo setting).
  Anything else is ignored. It posts only to its parent's origin.
- It declares the `inset` capability in its `hello`: the Wrapper then gives its
  frame the whole stage and tells it the band its control bar covers. The game
  keeps its whole interface above that band, and only its background runs under
  the bar.
- It declares the `turbo` capability too: with turbo on its transitions last 0
  ms, and with it off 150 ms.
- It declares the `reveal` capability too: after it shows a round's result, it
  plays its reveal (its transition) and then tells the Wrapper `revealed` with
  that round's id, once per round, so the Wrapper's bar shows the result no
  sooner than the game does.
- Fallback: once, if an expected `layout` or `settings` is missing after 2
  seconds (a Wrapper that does not know a capability ignores such a `hello`), it
  says a plain `hello` and defaults only what did not arrive (no band, turbo
  off); late messages are still taken.
- It learns its parent's origin from the `parentOrigin` query parameter of its
  URL, checked against `location.ancestorOrigins` where the browser has it. When
  it cannot tell, it talks to nobody.
- It builds at most 32 tiles per row and 100 rows; a Snapshot beyond either is
  refused like any other malformed one.
- It renders every status (`idle`, `starting`, `active`, `resolving`, `won`,
  `lost`, `canceled`, and an expired round; on a book round `idle`, `starting`,
  `won`, and `lost`), asks for a pick (a side, or a tile of the row being
  played) with an `action` message, holds the calls until a newer Snapshot or a
  `reject` answers, and explains each reject reason (`not_legal`, `not_active`,
  `busy`, `invalid`).
- On a finished round it shows the known multiplier in place of result words.
  The controller supplies no money: the monetary payout belongs to the Wrapper.
- Its finished heading shows the reported display multiplier, including zero, or
  “Round over” when none was supplied. It never calculates a monetary result.
- It never goes back to an older Snapshot (a lower `version`).

## Accessibility

The page follows the Wrapper's rules where they apply: the round's state is
announced politely, a refused pick as an alert, every control has a text label,
focus moves to the round's heading when the calls go away while one of them is
focused or once the player's own pick is answered, and never otherwise, targets
are at least 44 by 44 CSS pixels, focus is always visible, there is no motion
when the system asks for reduced motion, and sizes are in rem so the page scales
with the text. It follows the Snapshot's light or dark appearance. Its text is
English only.

## More

- [The reference game](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/client-kit/the-reference-game.md)
  in the kit specification
- [The game iframe and the controller boundary](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
  in the Wrapper specification

Contributing: see
[CONTRIBUTING.md](https://github.com/IntraverseGame/se-client-kit/blob/main/CONTRIBUTING.md).
