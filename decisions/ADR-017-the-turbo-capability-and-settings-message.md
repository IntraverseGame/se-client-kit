# ADR-017 — The `turbo` capability and the `settings` message, within `se.controller/1`

- Status: accepted (by the human, 2026-12-17; decision 5 extended by
  [ADR-018](./ADR-018-the-overlap-capability-and-rounds-message.md), accepted:
  the fallback also covers `rounds`, and a late `rounds` is still taken; and by
  [ADR-020](./ADR-020-the-sound-capability-and-sound-message.md), proposed: the
  fallback also covers `sound`, and `sound` follows `settings` in the message
  order)
- Date: 2026-12-08 (decided as RFC-010 section C by the human on 2026-12-08,
  simplified the same day to a single turbo toggle; the button's look noted
  2026-12-09; the control changed to a switch 2026-12-11; accepted by the human
  on 2026-12-17)
- Relates to: [RFC-010](../rfcs/archived/RFC-010-play-controls-part-2.md) (play
  controls, part 2); [ADR-014](./ADR-014-controller-capabilities-and-layout.md)
  (whose decisions 1 and 3 it extends);
  [RFC-005](../rfcs/archived/RFC-005-control-bar-v2.md) section 10 (which it
  reverses on turbo);
  [W-37 and W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)

## Context

RFC-005 left a game's playback speed to the game and said the controller
protocol does not change. The human reversed that on 2026-12-08: the Wrapper
offers a turbo toggle, in its control bar, to games that can honour it, so a
game does not have to draw its own and the control is in the same place in every
game. The value is not kept (decision 3), so the player sets it again on each
page. A game must say it can honour it, and the Wrapper must tell the game the
current value. W-38's schema is closed and versioned, and games and Wrappers
deploy independently, so how to carry it is hard to reverse once games ship it.
ADR-014 already created the mechanism: an optional `capabilities` array in
`hello`, from a closed list. (A first draft of this ADR offered three speeds and
a "skip screens" switch in the menu; the human simplified it to one toggle.)

## Decision

1. The addition stays on **`se.controller/1`**. ADR-014's closed capability list
   grows by `"turbo"`: the list was `["inset"]` and becomes
   `["inset", "turbo"]`.
2. A game whose accepted `hello` declares `turbo` receives a new Wrapper
   message: `{ schema: "se.controller/1", type: "settings", turbo: boolean }`
   (exactly these fields). It is sent after the `hello` is accepted and again
   only on a change (never twice with the same value), and never to a game that
   did not declare `turbo`.
3. The Wrapper shows one **Turbo** switch in its control bar (`role="switch"`,
   `aria-checked`, named "Turbo"), only when the game declared `turbo`, and
   hides it once the game is found incompatible. The default is off. The value
   lives in memory only (W-11, W-12); nothing is stored.

   _Note, 2026-12-09 (approved by the human on #374): the button's look. Off, it
   has the neutral control colours; pressed, the busy deep green with an accent
   border and a filled accent bolt, never the start control's accent fill. The
   bolt shows at every width: a 2.75rem square under 66rem; from 66rem, 7.25rem
   wide with the label "Turbo" and, while pressed, an `aria-hidden` "on". The
   protocol is unchanged._

   _Note, 2026-12-11 (decided by the human): the toggle button becomes a switch
   (`role="switch"`, `aria-checked`) with the free-bet switch's track and thumb.
   Off, its track is ringed in the muted colour; on, the thumb moves to the end
   of a track filled in the muted colour, the border turns muted, and the bolt
   is filled: a setting, not a proof, so never mint, and never the start
   control's paper fill. Where the row is tight, under 50rem and from 62rem to
   70rem, it is a 2.75rem square, the bolt over the track; from 50rem to 62rem
   and from 70rem, 7.75rem wide with the bolt, the label "Turbo", and the track
   (T-70). The "on" word is gone: the track shows the state. The protocol is
   unchanged._

4. **Turbo is a rendering hint.** It never shortens autoplay's `minIntervalMs`
   (the operator's floor stands) and never changes any shell check, signature,
   or Play API call. The Wrapper cannot enforce that a game honours it.
5. **Compatibility runs one way**, as in ADR-014: an old game on a new Wrapper
   works; a new game on an older Wrapper has its `hello` ignored, so Wrapper
   releases that accept `turbo` ship before any game sends it.
   - **Message order** after an accepted `hello`: the snapshot, then `layout`
     (if `inset` was declared), then `settings` (if `turbo` was declared).
   - **Fallback**, extending ADR-014 decision 3: a game that declared
     capabilities falls back to a plain `hello` once if any expected message
     (`layout` for `inset`, `settings` for `turbo`) does not arrive within its
     own timeout (2 s in the reference game). This closes the gap where a
     turbo-only game on an older Wrapper would get no answer. After the fallback
     the game defaults only what did not arrive: a received `layout` is kept
     (the bar is still there), a missing one is 0, and missing settings mean
     turbo off. It still accepts late messages.
6. An unknown capability string is still refused (ADR-014 decision 2), and the
   `settings` message is checked against the closed schema by the Wrapper before
   sending; the value comes from the Wrapper's own toggle, never from a game.
7. The reference game declares `turbo` and honours it as the example: turbo on,
   its transitions last 0 ms; off, 150 ms.

## Alternatives considered

- `se.controller/2`: a second schema and a negotiation for one capability.
  Rejected, as in ADR-014.
- Keeping speed a game's own control (RFC-005 section 10): not in the Wrapper's
  bar, and each game draws its own. Reversed.
- Three named speeds and a "skip win screens" switch in a menu group (the first
  design): more to build, test, and explain than the need; simplified to one
  toggle by the human.
- Sending `settings` to every game: a game that did not ask would see an
  unexpected message; a closed-schema game could reject it. Rejected.
- Persisting the toggle (storage or the operator's launch): the only way a
  player would set it once across games and reloads; conflicts with W-11 and
  W-12 and needs its own spec. Rejected for now.

## Consequences / tradeoffs

- A Wrapper page hosts one game and keeps the value in memory, so the toggle is
  off at first on every page and the player sets it again after a reload or in
  another game, as with a game's own control. The gain is one control in a
  consistent place, not a remembered setting.
- W-38's "nothing else of the session goes to the game" gains one more derived
  value the player chose, `turbo`; it is not a secret.
- A game that declares `turbo` and ignores it is that game's bug; the Wrapper
  cannot detect it, and the operator's floor on autoplay is unaffected.
- A new game on an older Wrapper waits for a `settings` that never comes, then
  falls back: a delay, not a failure.
- A later capability needs a spec change; a breaking change needs
  `se.controller/2` and a superseding ADR.

## References

- [RFC-010](../rfcs/archived/RFC-010-play-controls-part-2.md), section C
- [ADR-014](./ADR-014-controller-capabilities-and-layout.md)
- [W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
- [the reference game](../specs/client-kit/the-reference-game.md)
