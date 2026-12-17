# `@intraverse/se-client-example-vanilla-ts`

A minimal game HUD on the SuperEngine game SDK,
`@intraverse/se-client-game-sdk-ts`, in plain TypeScript and the DOM, built with
Vite. It plays book rounds and draws its own stake buttons and Bet button while
the Wrapper grants it the HUD.

**This is an example, not a production game.** It is never published. Copy what
you need.

## What it shows

- `connect` with the `reveal` and `controls` capabilities, the `playback`
  presentation, and `toasts: "game"` (every round status by default).
- The HUD drawn only while `sdk.grant.granted` is true, so the Wrapper's bar
  plays the game without the grant (a grant withdrawn later reloads the frame,
  which connects again ungranted).
- The stake ladder from the `money` event, shown as the Wrapper's `formatted`
  text and armed with `setStake`; the armed stake marked with `aria-pressed`.
- `start` with the armed stake, called from the Bet button's click: one press,
  one bet.
- Every refusal caught as a `ControllerError` and shown in the game's own words;
  the statuses of `toasts: "game"` in a live region.
- Each result shown from its snapshot, then `revealed` once per round.
- A Content Security Policy that allows only the page's own scripts and
  stylesheets.

## Run it

From a clone of the repository, serve it, then open it in the SDK playground
with this game's address
([testing](https://github.com/IntraverseGame/se-client-kit/blob/main/docs/game-sdk/testing.md#the-playground)):

```sh
pnpm install
pnpm --dir examples/vanilla-ts exec vite
pnpm dev:playground
```

The game serves on port 5190.

## More

- [The game SDK's guides](https://github.com/IntraverseGame/se-client-kit/blob/main/docs/game-sdk/README.md)
- [The walkthrough](https://github.com/IntraverseGame/se-client-kit/blob/main/docs/game-sdk/walkthrough.md)
