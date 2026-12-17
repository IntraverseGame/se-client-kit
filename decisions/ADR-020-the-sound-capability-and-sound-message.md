# ADR-020 — The `sound` capability and the `sound` message, within `se.controller/1`

- Status: accepted (2026-12-17, with
  [RFC-012](../rfcs/archived/RFC-012-sound.md): its Q1 browser test ran in
  RFC-013's slice 0 (T-95), and its Q1 to Q4 answers, among them "audible now"
  also false while a Wrapper cover hides the frame, were confirmed by the human,
  RFC-012 decision 9)
- Date: 2026-12-15 (the protocol choice of RFC-012; its decisions 1 to 4 taken
  by the human on 2026-12-15); accepted 2026-12-17
- Relates to: [RFC-012](../rfcs/archived/RFC-012-sound.md) (sound over the
  controller protocol);
  [ADR-014](./ADR-014-controller-capabilities-and-layout.md) (whose decisions 1
  and 3 it extends);
  [ADR-017](./ADR-017-the-turbo-capability-and-settings-message.md) and
  [ADR-018](./ADR-018-the-overlap-capability-and-rounds-message.md) (whose
  message order and fallback it extends);
  [W-37 and W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md);
  [W-57 and W-58](../specs/wrapper/the-single-screen.md) (the menu, and when the
  frame takes input);
  [operator embedding](../specs/wrapper/operator-embedding.md) (the operator's
  iframe)

## Context

A game in the Wrapper's frame cannot reliably sound: the frame has no `allow`
attribute and never gets a press of its own, so the browser blocks its audio.
Where a game does sound, the player has no control in the Wrapper to silence it.
The host the ported games were first written for carries sound both ways, and
the kit added Turbo (ADR-017) as an opt-in capability with a closed message and
one control. W-38's schema is closed and versioned, and games and Wrappers
deploy independently, so how sound is carried is hard to reverse once games ship
it.

## Decision

1. The addition stays on **`se.controller/1`**. ADR-014's closed capability list
   grows by `"sound"`.
2. One new message type, **`sound`**, with exactly the fields `schema`, `type`,
   and `on` (a boolean), in both directions, only between the Wrapper and a game
   whose accepted `hello` declared `sound`:
   - **Wrapper to game:** whether the game may sound now: the player's choice
     **and** the Wrapper's page being visible. Sent after the accepted `hello`
     (order: `snapshot`, `layout`, `settings`, `sound`, then `rounds` by its own
     rule), and on every change, never twice in a row with the same value except
     as an answer.
   - **Game to Wrapper:** the player pressed the game's own sound button. The
     shell's bridge checks it against the schema and the declared capability and
     hands it to the Wrapper through a callback; the bridge knows no round
     (W-38). The Wrapper accepts it only while W-58 leaves the frame without
     `inert`; an accepted request sets the player's choice to the request's `on`
     value and is always answered, through a bridge method, with a `sound`
     message carrying the result. A refused request gets no answer, so a game
     changes its own button only on a `sound` it receives, never on the press.
3. The Wrapper's control is a **"Sound" switch in the bar's menu** (W-57), only
   for a game that declared `sound`. The choice starts **on** at every page load
   and lives in memory only (W-11, W-12).
4. The game frame gets **`allow="autoplay"`** at mount, for every game, so a
   press on the Wrapper's controls lets the game start its audio. An operator
   that embeds the Wrapper from another origin sets `allow="autoplay"` on its
   own iframe too, because `autoplay`'s default allowlist is `'self'` and the
   Wrapper can delegate only what it was given (operator embedding).
5. **Compatibility runs one way**, as in ADR-014; the fallback of ADR-017
   decision 5 covers `sound`: no `sound` within the game's timeout, a plain
   `hello` once, and the game keeps its own sound control and default.
6. Sound is a request to a cooperating game: the Wrapper cannot enforce silence,
   and no shell check, signature, or Play API call depends on it.

## Alternatives considered

- The flag in the Snapshot copy: a player's setting is not round state, and each
  switch would send a new copy. Rejected, as for turbo.
- A `sound` field of `settings`: widens a closed message already shipped, or
  makes its fields depend on two capabilities. Rejected.
- A verb of `action`: `action` is a pick the shell validates and signs.
  Rejected.
- `se.controller/2`: a second schema for one capability. Rejected, as in
  ADR-014.
- A switch in the bar beside Turbo: decided against by the human; the bar's row
  stays as it is.
- `allow="autoplay"` only for a game whose `hello` declared `sound`: not
  possible as the protocol stands. The browser reads a frame's `allow` when the
  frame navigates, and the `hello` comes from the page that navigation loads, so
  the Wrapper cannot know the capability in time; changing `allow` later takes
  effect only at the next navigation, which would reload the game after its
  `hello` (its state lost, its load paid twice, and a second `hello` to answer).
  Knowing it before the load would need a per-version flag the Wrapper does not
  have (the game's origin and path name no capability); that is a contract
  change, deferred. A game that has not opted in gains audio without a press of
  its own and no Wrapper control to silence it, accepted above.

## Consequences / tradeoffs

- Every game frame may start audio without a press of its own; the sandbox is
  unchanged and nothing else is granted.
- A game that ignores `on: false` is that game's bug; muting the tab stays the
  player's sure way.
- A book game's own button can never ask (its frame never takes input); the menu
  is its only control.
- A new game on an older Wrapper waits for a `sound` that never comes, then
  falls back and keeps its own control: a delay, not a failure.
- W-38's "nothing else of the session goes to the game" gains one more derived
  value, "audible now" (the player's switch and the page's visibility); it is
  not a secret, and the game could read the visibility itself.
- Sound in an operator's page needs the operator's iframe to delegate
  `autoplay`; an operator that does not gets a silent game, not a failure.
- In WebKit the Wrapper's press does not unlock the game frame's audio; the game
  says so with `sound { blocked: true }` (RFC-012 decision 10, 2026-12-17), and
  the Wrapper can ask for a tap in the game.
- How the engines treat the delegation was measured headless (RFC-012 Q1, T-95):
  in Chromium a press in the Wrapper unlocks the game's audio only when every
  frame in the chain carries `allow="autoplay"`; in Firefox any press in the tab
  unlocks every frame's audio; in WebKit a press in the Wrapper never unlocks
  the game's audio, so the game needs a press of its own. A book game without
  RFC-013's HUD grant takes no press, so where the press cannot reach it stays
  silent and the menu says sound is unavailable in this browser.
- A game granted RFC-013's HUD owns sound: the menu's switch is hidden and no
  `sound` is sent to it (W-107, W-108).

## References

- [RFC-012](../rfcs/archived/RFC-012-sound.md)
- [ADR-014](./ADR-014-controller-capabilities-and-layout.md),
  [ADR-017](./ADR-017-the-turbo-capability-and-settings-message.md),
  [ADR-018](./ADR-018-the-overlap-capability-and-rounds-message.md)
- [W-37, W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md),
  [W-57, W-58](../specs/wrapper/the-single-screen.md)
- [Operator embedding](../specs/wrapper/operator-embedding.md)
