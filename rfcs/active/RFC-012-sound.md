# RFC-012 — Sound over the controller protocol

- Status: draft, with open questions (Q1 to Q4). The outcome is in
  [ADR-020](../../decisions/ADR-020-the-sound-capability-and-sound-message.md),
  W-37 and W-38 of
  [the controller boundary](../../specs/wrapper/the-game-iframe-and-the-controller-boundary.md),
  W-57 and W-58 of
  [the single screen](../../specs/wrapper/the-single-screen.md), and
  [operator embedding](../../specs/wrapper/operator-embedding.md); the specs are
  canonical.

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

## Proposal (as accepted)

An opt-in capability, a closed message, and one control in the Wrapper, shown
only to a game that declared it, following the pattern of Turbo (ADR-017).

1. **The `sound` capability and message.** ADR-014's closed capability list
   includes `"sound"`. The message
   `{ schema: "se.controller/1", type: "sound", on: boolean }` goes both ways,
   only between the Wrapper and a game whose accepted `hello` declared `sound`.
   - **Wrapper to game:** "audible now": true only while the player's choice is
     on **and** the Wrapper's page is visible
     (`document.visibilityState === "visible"`), so a game needs no visibility
     code of its own. Sent after the accepted `hello` and on every change, never
     twice in a row with the same value except as an answer.
   - **Game to Wrapper:** the player pressed the game's own sound button. The
     Wrapper accepts it only while W-58 leaves the frame without `inert`;
     accepted, it sets the player's choice (and the menu's switch) to the
     request's `on` and **always** answers with a `sound` message carrying the
     resulting "audible now". Refused, it is ignored and gets no answer, so a
     game changes its own button only on a `sound` it receives, never on the
     press. The shell's bridge checks the schema and the declared capability and
     hands a valid request to the Wrapper through a callback; it knows no round.
   - The message carries no volume, channel, or reason. A game is silent (it
     pauses or mutes its audio; it need not stop its timeline) while the last
     `sound` it received said `on: false`.
2. **The menu's "Sound" switch** (W-57), right after "This session", only for a
   game that declared `sound` and is compatible (`role="switch"`,
   `aria-checked`). It shows the player's choice. The choice starts **on** at
   every page load and lives in memory only (W-11, W-12).
3. **Letting the game sound.** The game frame gets `allow="autoplay"` at mount,
   for every game (the attribute is read when the frame navigates, before any
   `hello`), so a press on the Wrapper's own controls counts for the frame. An
   operator's iframe must carry `allow="autoplay"` too, because `autoplay`'s
   default allowlist is `'self'`. The Wrapper itself makes no sound.
4. **Compatibility** is ADR-014 decision 3: a game that declares `sound` on an
   older Wrapper has its `hello` ignored and, after its own timeout, sends a
   plain `hello` once and keeps its own sound control and default; a late
   `sound` is still taken.
5. **The reference game** declares `sound` and honours it: a short Web Audio
   oscillator tone on a pick and on the result (no asset, no dependency), silent
   while `on` is false, and a sound button of its own shown while its copy is
   `active`.

## Tradeoffs

- The Wrapper cannot enforce silence: a game that ignores `on: false`, or plays
  audio without declaring `sound`, is that game's bug; muting the tab stays the
  player's sure way.
- `allow="autoplay"` for every game widens what any game may do without a press:
  start sound. It grants nothing else, and the sandbox stands.
- Sound on at every load means a game that declares `sound` sounds from its
  first round on every page, with no memory of a player who muted it on the last
  page.
- A book game's frame never takes input, so a book game's own button can never
  ask; its sound is controlled from the menu alone.
- Volume or channels, and remembering the choice, are not part of this RFC
  (remembering conflicts with W-11 and W-12).

## Open questions

- **Q1. Browsers and the operator's frame.** Does `allow="autoplay"` let a
  cross-origin frame start Web Audio and media after a press in the parent on
  Firefox and on Safari (macOS and iOS), and does it still work two levels down,
  with the Wrapper itself in an operator's cross-origin iframe that carries
  `allow="autoplay"`? To be tested on Chromium, Firefox, Safari, and iOS, framed
  by an operator page; if not, the doc names what a game must do there.
- **Q2. Covers.** Should "audible now" also be false while a Wrapper cover hides
  the frame (session ended, an error state), or does the game's own state
  already keep it quiet?
- **Q3. The operator.** Should an operator page be able to mute the game through
  the operator protocol (for example, its own lobby music), or is the menu
  enough?
- **Q4. A first-load default from the operator.** Should the operator's launch
  be able to say "off" for a site whose players expect silence, given W-11 and
  W-12?
