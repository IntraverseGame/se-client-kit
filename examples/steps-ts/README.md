# `@intraverse/se-client-example-steps-ts`

A minimal `steps` game on the SuperEngine game SDK,
`@intraverse/se-client-game-sdk-ts`, in plain TypeScript and the DOM, built with
Vite. The player picks an option at each step and may cash out between steps;
while the Wrapper grants the HUD, the game also draws its own stake buttons, Bet
button, and Cash out button.

**This is an example, not a production game.** It is never published. Copy what
you need.

## What it shows

- `connect` with the `reveal` and `controls` capabilities, the `steps`
  presentation (every round status by default).
- The current step's options as buttons, built from the snapshot's `step` and
  `config.steps`, and `pick(step, option)` from the player's own press, in both
  modes: granted, it settles on the Wrapper's answer; without the grant, on the
  snapshots that follow.
- The HUD (stakes, Bet, Cash out) drawn only while `sdk.grant.granted` is true,
  so the Wrapper's bar bets and cashes out without the grant (a grant withdrawn
  later reloads the frame, which connects again ungranted).
- `cashOut()` from the Cash out button, enabled while the round is active and
  the `money` event carries a banked amount, labelled with the Wrapper's
  `formatted` text.
- Every refusal caught as a `ControllerError` and shown in the game's own words,
  including a not-granted pick's `superseded`.
- Each result shown from its snapshot, then `revealed` once per round.

## Run it

From a clone of the repository, serve it, then open it in the SDK playground
with this game's address and steps rounds (`&rounds=steps`)
([testing](https://github.com/IntraverseGame/se-client-kit/blob/main/docs/game-sdk/testing.md#the-playground)):

```sh
pnpm install
pnpm --dir examples/steps-ts exec vite
pnpm dev:playground
```

The game serves on port 5192.

## More

- [The game SDK's guides](https://github.com/IntraverseGame/se-client-kit/blob/main/docs/game-sdk/README.md)
- [Fallback, and picks without the grant](https://github.com/IntraverseGame/se-client-kit/blob/main/docs/game-sdk/fallback.md)
