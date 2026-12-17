# `@intraverse/se-client-example-pixi`

A minimal game HUD on the SuperEngine game SDK,
`@intraverse/se-client-game-sdk-ts`, drawn with PixiJS (`pixi.js`) and built
with Vite. It plays book rounds and draws its own stake chips and Bet button on
the canvas while the Wrapper grants it the HUD.

**This is an example, not a production game.** It is never published. Copy what
you need.

## What it shows

- `connect` with the `reveal` and `controls` capabilities, the `playback`
  presentation, and `toasts: "game"` (every round status by default).
- The HUD container shown only while `sdk.grant.granted` is true, so the
  Wrapper's bar plays the game without the grant (a grant withdrawn later
  reloads the frame, which connects again ungranted).
- Stake chips built from the `money` event's ladder, labelled with the Wrapper's
  `formatted` text, armed with `setStake` on `pointertap`.
- `start` with the armed stake from the Bet button's `pointertap`: a press on
  the canvas is the player's press, one start per press.
- PixiJS's accessibility layer on every button (`accessible`, `accessibleTitle`,
  `accessibleType`), and a live region that says the armed stake, each result,
  each status, and each refusal, since a canvas has no text of its own.
- Each result shown from its snapshot, then `revealed` once per round.
- A Content Security Policy that allows only the page's own scripts, with
  `pixi.js/unsafe-eval` imported so that PixiJS needs no `unsafe-eval`.

## Run it

From a clone of the repository, serve it, then open it in the SDK playground
with this game's address
([testing](https://github.com/IntraverseGame/se-client-kit/blob/main/docs/game-sdk/testing.md#the-playground)):

```sh
pnpm install
pnpm --dir examples/pixi exec vite
pnpm dev:playground
```

The game serves on port 5191.

## More

- [The game SDK's guides](https://github.com/IntraverseGame/se-client-kit/blob/main/docs/game-sdk/README.md)
- [Accessibility on a canvas](https://github.com/IntraverseGame/se-client-kit/blob/main/docs/game-sdk/accessibility.md)
