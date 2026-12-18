# Concepts

## The Wrapper and your frame

The **Wrapper** is the page the player plays in. It holds the player's key,
signs every action, talks to the server, shows the receipt of every round and
how to check it, and owns the player's money. Your **game** runs in an iframe
inside it, on your own origin, sandboxed. Your game never sees the key, the
player's identity, or the balance, and never sends anything to the server
itself.

The two talk through `postMessage` with a small protocol, `se.controller/1`. The
SDK speaks it for you: it checks that every message comes from the parent window
at the parent's origin, and posts only there.

## The parent origin

The Wrapper loads your frame with a `parentOrigin` query parameter: its own
origin. The SDK requires it, once, as a plain origin (`https://host[:port]`, or
`http:` on a loopback host). Where the browser reports the embedding origin
(`location.ancestorOrigins`), the two must agree. Otherwise the SDK talks to
nobody and `connect` settles without the grant. Opening your game directly, not
in a Wrapper, is such a case.

## Intents, not actions

Your game sends **intents**: arm this stake, start a round, cash out, pick this
option, the reveal is done. The Wrapper checks each one and, when it accepts it,
does the real work itself, signed by the player's key. Your game learns the
outcome from the `ok` or `reject` answer and from the round's next snapshot.

## Presentations

A game declares how it plays rounds:

- `steps`: the player plays a round step by step, picking an option at each
  step, and may cash out between steps (Cash or Crash, for example).
- `playback`: a book round; the server draws a whole row of your math package,
  and your game plays it back.

## Capabilities

A game declares, in its `hello`, what it honours. The list is closed:

- `inset`: your game draws its scene under the Wrapper's bar and keeps its own
  interface above the band the `layout` event names.
- `turbo`: your game honours the player's turbo switch (`settings`).
- `overlap`: your game can be given book rounds back to back (`rounds`).
- `reveal`: your game plays each result's reveal and then calls `revealed`; the
  Wrapper holds that result for at most 10 s until then.
- `sound`: your game honours the player's sound switch (`sound`).
- `controls`: your game asks for the HUD grant. It needs `reveal`, which the SDK
  adds for you.

## The HUD grant

When the Wrapper grants your game the HUD, its own control bar shrinks to a thin
band along the bottom (the receipt, the menu, and the chips) and your game draws
the stake control, the bet button, the cash-out, and the autoplay settings. The
Wrapper grants it only when the session allows it for your game, the browser can
prove a real press, and your SDK version is not blocked. A game that is not
granted plays under the Wrapper's bar, as every game did before the HUD; every
game must support that ([fallback](./fallback.md)).

Even with the grant, the Wrapper keeps every part that fairness and evidence
need, over your frame, where your game cannot paint: the receipt and its check
state, its menu with the true balance and a "Cash out" item while a cash-out is
open, a chip showing the armed stake, the demo badge, every blocking cover, and
its dialogs. See [the HUD lifecycle](./hud-lifecycle.md).

## Snapshots

The Wrapper sends your game a copy of the round, the **snapshot**, every time it
changes: its status (`idle`, `starting`, `active`, `resolving`, `won`, `lost`,
`canceled`), the steps or the drawn book row, and display multipliers. It never
carries an amount; amounts come in the `money` event, to a granted game only
([money](./money.md)). Your game handles all seven statuses; the SDK declares
them by default.

## Demo mode

A session may be a demo: the grant's `mode` is `"demo"`, no real money moves,
and the Wrapper shows its own demo badge. Your game plays the same way.
