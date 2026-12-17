# RFC-012 — Sound over the controller protocol

- Status: archived (built in full, 2026-12-17; accepted by the human,
  2026-12-17, with
  [ADR-020](../../decisions/ADR-020-the-sound-capability-and-sound-message.md);
  decisions 1 to 4 taken by the human on 2026-12-15; decisions 5 to 8 confirmed
  and Q1 answered by the human, decision 9, 2026-12-17, after its browser test
  ran in RFC-013's slice 0; decision 10, the game's blocked-audio report, the
  human's, 2026-12-17). Folded into W-37, W-38, W-49h, W-57, W-58, and the
  reference game's spec; built in the same pull request as RFC-013.
- Author: se-client-kit maintainers
- Created: 2026-12-15
- Relates to: W-37 and W-38 of
  [the controller boundary](../../specs/wrapper/the-game-iframe-and-the-controller-boundary.md);
  W-57 (the menu) and W-58 (when the frame takes input) of
  [the single screen](../../specs/wrapper/the-single-screen.md); W-11 and W-12
  of
  [the action key and what may be stored](../../specs/wrapper/the-action-key-and-what-may-be-stored.md)
  (nothing persists);
  [operator embedding](../../specs/wrapper/operator-embedding.md) (the
  operator's iframe);
  [the reference game](../../specs/client-kit/the-reference-game.md);
  [ADR-014](../../decisions/ADR-014-controller-capabilities-and-layout.md),
  [ADR-017](../../decisions/ADR-017-the-turbo-capability-and-settings-message.md),
  and
  [ADR-018](../../decisions/ADR-018-the-overlap-capability-and-rounds-message.md),
  whose pattern it follows;
  [ADR-020](../../decisions/ADR-020-the-sound-capability-and-sound-message.md)
  (accepted 2026-12-17), which records the protocol choice
- Amends (accepted 2026-12-17): W-37 (the frame's `allow` attribute), W-38 (the
  capability list, the message table, and what else of the session reaches the
  game), W-57 (an item of the menu), W-58 (its rule that a sound or mute toggle
  is not available outside a playable round, and its TODO for Wrapper-side sound
  controls, which this RFC answers; RFC-004 Q13), operator embedding (the
  operator's iframe delegates `autoplay`), and the reference game's spec
  (section E)

## Problem

`se.controller/1` says nothing about sound. A game decides alone whether it
makes a noise, and the player has no control in the Wrapper to silence it. Two
things follow:

- **A game cannot reliably sound at all.** The game frame is a cross-origin
  iframe with `sandbox="allow-scripts allow-same-origin"` and no `allow`
  attribute (W-37). The player presses the Wrapper's own controls, never the
  game's: the frame is inert outside an `active` round (W-58), and a book game
  takes no input at any point. A browser's autoplay policy then keeps the game's
  audio blocked, a Web Audio context stays suspended, and
  `HTMLMediaElement.play()` is refused, because the frame never gets a user
  activation of its own.
- **Where a game does sound, each draws its own mute button**, in its own place,
  and only while its frame takes input. The player cannot mute a book game at
  all once it plays, other than by muting the tab.

## Motivation

The ported games were first written for another host, whose game-client protocol
already carries sound both ways: the host owns a sound toggle and tells the game
in its state copy whether it may sound, and a game's own speaker button asks the
host to change that toggle, which the host applies and confirms. Games written
for it have that code. The Turbo capability (ADR-017) showed the kit's way to
add such a setting: an opt-in capability, a closed Wrapper message, and one
control in the Wrapper, shown only to a game that declared it. Sound fits the
same shape. Game libraries that speak `se.controller/1` have asked for it.

## Decisions

Taken by the human on 2026-12-15, between the options this RFC's draft put to
them.

1. **The control is in the menu.** The Wrapper's sound control is a "Sound"
   switch in the bar's menu (W-57), shown only to a game that declared `sound`.
   The bar's row and its fixed order are unchanged. (Options were a switch in
   the bar beside Turbo, the menu, or both.)
2. **A game's own button may ask.** A game that declared `sound` may ask the
   Wrapper to change the player's choice; the Wrapper applies it to its switch
   and answers with the result, so the game's button and the menu's switch
   always agree. The Wrapper decides; the request is never an action and is
   never signed. (The other option was a Wrapper-only control that the game
   follows.)
3. **The Wrapper sends "audible now", not the bare choice.** The value a game
   receives is true only while the player's choice is on **and** the Wrapper's
   page is visible (`document.visibilityState === "visible"`). The Wrapper sends
   the change when the page is hidden or shown, so a game needs no visibility
   code of its own. (The other option was the player's choice alone, each game
   handling a hidden tab itself.)
4. **Sound is on when a page opens.** Nothing is stored (W-11, W-12), so the
   choice starts on at every page load, and the player switches it off in the
   menu (or in the game) for that page. (The other option was off until the
   player turns it on.)

### Decisions (2026-12-17)

The human asked on 2026-12-17 that Q1 to Q4 be decided now and delegated the
choice. Each answer below is the recommended option, chosen under the human's
delegation on 2026-12-17 and **to be confirmed in review**; none was decided by
the human. The RFC stays a draft, and
[ADR-020](../../decisions/ADR-020-the-sound-capability-and-sound-message.md)
stays proposed until Q1's browser test has run.

5. **Q1, the browsers and the operator's frame.** It cannot be settled without
   real-browser tests: before ADR-020 is accepted, the kit tests
   `allow="autoplay"` in Chromium, Firefox, and WebKit, and on a page framed by
   an operator page that carries `allow="autoplay"`. The fallback is decided now
   for a steps game only: where the permission does not reach the game's frame,
   the game resumes its audio on its first press inside its own frame, which is
   possible only while W-58 leaves the frame without `inert` (a steps round's
   playable state). A book game's frame never takes input (W-58), so that
   fallback cannot reach it, and its fallback stays open (Q1). A book game
   granted [RFC-013](./RFC-013-game-owned-hud-and-the-game-sdk.md)'s HUD (a
   draft) has a live frame in `idle` and during playback (RFC-013 section E), so
   the first-press fallback reaches it; only a book game without that grant
   keeps the open question. The recommended answer: such a book game stays
   silent where the permission does not reach, and the Wrapper's menu says that
   sound is unavailable in this browser.
6. **Q2, covers.** "Audible now" is also false while a Wrapper cover hides the
   frame.
7. **Q3, the operator.** No operator mute through `se.operator/1` in this RFC;
   the menu's switch is enough. A later protocol change, if an operator asks.
8. **Q4, an operator's first-load default.** None: decision 4's "on at every
   load" stands. Nothing persists (W-11, W-12), and the launch gains no input.

### Decisions (2026-12-17, acceptance)

9. **Q1, answered; decisions 5 to 8 confirmed** (H, 2026-12-17). The human asked
   that RFC-013's slice 0 also test `allow="autoplay"` across origins and two
   frames deep, and that where it fails an ungranted book game stays silent and
   the menu says sound is unavailable in this browser. Measured headless
   (`e2e/tests/t95-sound.spec.ts`, T-95, an operator page framing the Wrapper
   framing the game, each on its own site): in **Chromium** a press in the
   Wrapper unlocks the game's audio only when every frame in the chain carries
   `allow="autoplay"` (the operator's frame and the game's); in **Firefox** any
   press in the tab unlocks every frame's audio; in **WebKit** a press in the
   Wrapper never unlocks the game's audio, so the game needs a gesture of its
   own. The fallbacks: a game resumes its audio on its first press inside its
   own frame where it can have one (a steps round's playable state, W-58, or any
   live state of a game granted RFC-013's HUD, W-109); a book game without that
   grant, where the press cannot reach it, stays silent, and the menu shows
   "Sound is unavailable in this browser" in place of the switch (W-57). Real
   Safari and iOS are not run: RFC-013 decision 115 trusts Playwright's WebKit
   with touch emulation. How the Wrapper tells that the press cannot reach the
   game is left to the implementation's pull request (a TODO in W-57; answered
   by decision 10).
10. **The game reports audio that stayed blocked** (H, 2026-12-17). The game
    reports it with `sound { blocked }` (W-38). The SDK sends it on its own for
    the `AudioContext` the game passes to `connect` (`audio`): 500 ms after a
    `sound` that says `on: true`, a context still `"suspended"` gives
    `blocked: true`, and its later `"running"` gives `blocked: false`; each new
    `sound` starts again. While a game reports blocked, the Wrapper's menu says
    "Sound is blocked in this browser. Tap the game to hear it." (D, the
    integrator's wording; truthful because a press in the game's own frame
    unlocks its audio), or "Sound is unavailable in this browser" for a game
    whose frame takes no press (W-57); the notice clears on `blocked: false` or
    the Wrapper's next `sound`.

## Proposed solution

### A. The `sound` capability and the `sound` message

1. ADR-014's closed capability list grows by `"sound"`:
   `["inset", "turbo", "overlap", "sound"]`. An unknown capability still fails
   the `hello`.
2. **Wrapper to game**, only to a game whose accepted `hello` declared `sound`:
   `{ schema: "se.controller/1", type: "sound", on: boolean }`, exactly these
   fields. `on` is decision 3's "audible now": the player's choice and the
   page's visibility. The Wrapper sends it:
   - right after it accepts the `hello`, in the order of ADR-017 and ADR-018:
     `snapshot` (if one is due), `layout`, `settings`, `sound`, then `rounds`
     when its own rule sends it;
   - again on every change of `on`, and never twice in a row with the same
     value, except as the answer of item 3.
3. **Game to Wrapper**, from a game whose accepted `hello` declared `sound`:
   `{ schema: "se.controller/1", type: "sound", on: boolean }`, exactly these
   fields: the player pressed the game's own sound button. The Wrapper accepts
   it only while W-58 leaves the frame without `inert`, because at any other
   time no press in the frame is possible, so the message is not the player's.
   The shell's bridge checks the message against the schema and the declared
   capability and hands a valid one to the Wrapper through a callback (as it
   hands over the capabilities, `onCapabilities`); it knows no round (W-38's
   boundary), so the Wrapper, which owns `inert` (W-58), accepts or drops the
   request and sends the answer through a bridge method. Accepted, it sets the
   player's choice to the request's `on` value, and the menu's switch with it,
   and **always** answers with a `sound` message carrying the resulting "audible
   now", even when nothing changed, so a game's button returns to the truth.
   Refused (no capability, the frame inert, a malformed message), it is ignored,
   as any message that fails W-38's schema is, and gets no answer. So a game
   **does not change its own button on a press**: it sends the request and shows
   only what the next `sound` it receives says; the button keeps the last
   `sound` the Wrapper sent until then.
4. The `sound` message carries no volume, no channel, and no reason. A game
   sounds while the last `sound` it received said `on: true`, and is silent (it
   pauses or mutes its audio; it need not stop its timeline) while it said
   `on: false`.

### B. The menu's "Sound" switch

5. The menu (W-57) gains one item, a switch named "Sound" (`role="switch"`,
   `aria-checked`), right after "This session", only for a game whose accepted
   `hello` declared `sound`, and only while the game is compatible. It shows the
   player's choice, not "audible now" (a hidden page cannot be seen anyway).
   Pressing it flips the choice; the menu stays open. Its look follows the Turbo
   switch's track and thumb (ADR-017's note of 2026-12-11) at the menu's scale;
   the exact look is design work, under
   [Design work](../../AGENTS.md#design-work).
6. The choice starts on at every page load (decision 4) and lives in memory only
   (W-11, W-12): nothing is stored, logged, or sent anywhere but to the game.

### C. Letting the game sound

7. The game frame gains `allow="autoplay"` (a Permissions Policy delegation to
   D), set at mount for every game, because the attribute is read when the frame
   navigates, before any `hello`. The player's press on the Wrapper's own
   controls then counts for the frame: a game may start its audio without a
   press of its own. The sandbox is unchanged. A game that did not declare
   `sound` gains the same ability; it could already make any noise once it had
   an activation, and the protocol cannot police a game's audio either way
   (tradeoffs).
8. **The operator's iframe delegates it too.** `autoplay`'s default allowlist is
   `'self'`, so a Wrapper an operator embeds from another origin has no
   `autoplay` of its own to delegate, and item 7 grants nothing, unless the
   operator's iframe carries `allow="autoplay"`. Operator embedding's advice on
   that iframe gains it: set `allow="autoplay"` on the Wrapper's iframe for the
   game's sound to play.
9. The Wrapper itself makes no sound.

### D. Compatibility

10. Compatibility runs one way, as in ADR-014: a game without `sound` on this
    Wrapper changes nothing and sees no "Sound" item; a game that declares
    `sound` on an older Wrapper has its `hello` ignored. Wrapper releases that
    accept `sound` ship before any game sends it.
11. The fallback of ADR-017 decision 5 (extended by ADR-018) covers `sound`: a
    game that declared it and has had no `sound` message within its own timeout
    (2 s in the reference game) sends a plain `hello` once. A game with no
    Wrapper `sound` (the fallback, or a host without the capability) **keeps its
    own sound control and its own default**, as it would on a host with no
    toggle. A `sound` message that arrives late is still taken.

### E. The reference game

12. The reference game declares `sound` and honours it as the example: a short
    tone on a pick and on the result, made with Web Audio's oscillator (no
    asset, no dependency), silent while `on` is false; and a sound button of its
    own, shown while its copy is `active` (a press may still be refused), that
    sends the request of item 3 and follows the answer.

## Alternatives

- **The flag in the Snapshot copy** (the other host's way). The copy is built
  from W-38's allow-list out of a validated Snapshot; a setting the player chose
  in the Wrapper is not part of the round's state, and adding it would send a
  new copy, with a new `version`, on every switch. ADR-017 rejected the same for
  turbo. Rejected.
- **A field of `settings`** (`settings { turbo, sound }`). `settings` is closed
  to exactly `turbo` and goes only to a `turbo` game; widening it would change
  its schema for games already shipped, or make its fields depend on two
  capabilities. A message of its own keeps each capability's message exact.
  Rejected.
- **A request verb on `action`**, as the other host carries it. `action` is a
  pick the shell validates and signs (W-23); a setting is neither. Rejected.
- **A switch in the bar beside Turbo, or in both places.** Decided against by
  the human (decision 1).
- **Volume or channels** (music, effects). No game asked; one boolean is what
  the other host carries and what a player expects of a mute. Deferred.
- **Remembering the choice** (storage or the operator's launch). Conflicts with
  W-11 and W-12; would need its own spec, as ADR-017 found for turbo. Deferred.
- **No `allow="autoplay"`**: the protocol would tell a game it may sound when
  the browser would not let it. Rejected.
- **`allow="autoplay"` only for a game whose `hello` declared `sound`**: not
  possible as the protocol stands. The browser reads a frame's `allow` when the
  frame navigates, and the `hello` comes from the page that navigation loads, so
  the Wrapper cannot know the capability in time; changing `allow` later takes
  effect only at the next navigation, which would reload the game after its
  `hello` (its state lost, its load paid twice, and a second `hello` to answer).
  Knowing it before the load would need a per-version flag the Wrapper does not
  have (the game's origin and path name no capability); that is a contract
  change, deferred. A game that has not opted in gains audio without a press of
  its own and no Wrapper control to silence it, accepted in the tradeoffs.

## Tradeoffs

- **The Wrapper cannot enforce silence.** A game that ignores `on: false`, or
  plays audio without declaring `sound`, is that game's bug, as a game that
  declares `turbo` and ignores it is (ADR-017 decision 4). The menu's switch is
  a request to a cooperating game; muting the tab stays the player's sure way.
- **`allow="autoplay"` for every game** widens what any game may do without a
  press: start sound. It grants nothing else (no data, no input, no top
  navigation), and the sandbox stands. The alternative, a frame that may never
  sound, defeats the capability.
- **Sound on at every load** (decision 4) means a game that declares `sound`
  sounds from its first round on every page, with no memory of a player who
  muted it on the last page.
- **A game's request is accepted only while its frame takes input.** A book
  game's frame never takes input, so a book game's own button can never ask; its
  sound is controlled from the menu alone.
- One more value reaches the game: "audible now", derived from the player's
  switch and the page's visibility. It is not a secret and identifies no one.

## Impact

- **Protocol:** W-38's capability list and message table (one new type, both
  directions); W-37 (`allow="autoplay"`).
- **Shell:** the bridge's closed schema for `sound` both ways and the capability
  list; a callback that hands a valid request to the Wrapper and a method that
  sends `sound` with its send rule; the controller protocol's types. The bridge
  decides no acceptance (it knows no round).
- **Wrapper:** the menu's "Sound" item; the "audible now" value from the page's
  `visibilitychange`; the request's acceptance by W-58's state; the frame's
  `allow`. Design work: `pnpm dev:design` and `pnpm check:a11y` cover the menu's
  new switch.
- **Operator embedding:** its iframe advice gains `allow="autoplay"` (item 8).
- **Reference game:** item 12.
- **Tests:** unit tests of the schema both ways and the send rule (on a change
  only; the answer always; never to a game without the capability; refused while
  inert); component tests of the menu item; an e2e spec with the reference game
  (the switch reaches the game, the game's button reaches the switch, a hidden
  page sends `on: false`, the fallback on an older Wrapper).
- **Games outside the kit:** a game library that speaks `se.controller/1`
  declares `sound`, honours `on`, and keeps its own control after the fallback.

## Migration considerations

- Ship the Wrapper that accepts `sound` first; games declare it after (item 10).
- A game that already sounds without the capability keeps doing so; declaring
  `sound` is what puts it under the menu's switch.
- No contract copy changes: the controller protocol is the kit's own (W-38).

## Unresolved questions

- **Q1. Browsers and the operator's frame.** Does `allow="autoplay"` let a
  cross-origin frame start Web Audio and media after a press in the parent on
  Firefox and on Safari (macOS and iOS), and does it still work two levels down,
  with the Wrapper itself in an operator's cross-origin iframe that carries
  `allow="autoplay"` (item 8)? _Answered 2026-12-17 under the human's
  delegation, to be confirmed in review (decision 5): tested in the browsers
  before ADR-020 is accepted; where the permission does not reach, a steps game
  resumes its audio on its first press in its own frame, possible only in a
  steps round's playable state (W-58)._ _Answered by the human, 2026-12-17
  (decision 9): tested headless in Chromium, Firefox, and WebKit, framed by an
  operator page; a book game without RFC-013's grant stays silent where the
  press cannot reach, and the menu says that sound is unavailable in this
  browser._
- **Q2. Covers.** Should "audible now" also be false while a Wrapper cover hides
  the frame (session ended, an error state), or does the game's own state
  (`idle`, a held copy) already keep it quiet? _Answered 2026-12-17 under the
  human's delegation, to be confirmed in review (decision 6): yes, false while a
  cover hides the frame._
- **Q3. The operator.** Should an operator page be able to mute the game through
  `se.operator/1` (for example, its own lobby music), or is the menu enough?
  _Answered 2026-12-17 under the human's delegation, to be confirmed in review
  (decision 7): the menu is enough; no operator mute in this RFC._
- **Q4. A first-load default from the operator.** Decision 4 fixes "on"; should
  the operator's launch be able to say "off" for a site whose players expect
  silence, given W-11 and W-12? _Answered 2026-12-17 under the human's
  delegation, to be confirmed in review (decision 8): no; "on at every load"
  stands._
