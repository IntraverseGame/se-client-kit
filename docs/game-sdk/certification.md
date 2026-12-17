# Certification checklist

Check every item before you submit a game for the HUD grant. Each one can be
tried in the playground ([testing](./testing.md#the-playground)).

## The grant and the fallback

- [ ] The game declares `controls` (which brings `reveal`), every round status
      (the default), and the presentations it plays.
- [ ] It draws its HUD only while `sdk.grant.granted` is true.
- [ ] It plays a whole round under the Wrapper's bar with the grant refused
      (`&grant=0`), and honours `inset` if it declared it.
- [ ] It shows a demo session the same way (`&mode=demo`); the Wrapper's own
      badge says it is a demo.

## Commands

- [ ] `start`, `cashOut`, a granted `pick`, and `autoplay` are called only from
      the player's own press; never from a timer, a loop, or on load.
- [ ] Bet is disabled while a start is in flight and while a round is open.
- [ ] `start` names `money.armed.value`; the stake control offers only
      `money.stakes`.
- [ ] Every refusal ([errors](./errors.md)) is handled: the game shows its own
      words, never a raw code, and never gets stuck.
- [ ] After a `timeout` or `failed`, the game follows the next snapshot.

## Money

- [ ] Amounts are shown only as the Wrapper's `formatted` text.
- [ ] No amount is held or compared as a JavaScript `number`.
- [ ] The game never shows or implies a balance.

## Rounds

- [ ] Each round's result is shown from its snapshot, then `revealed` is called
      once for it, within 10 s.
- [ ] An `expired` or `canceled` round is shown as such.
- [ ] Reloading the page mid-round shows the round as the snapshot says.

## Interface

- [ ] Nothing in the game imitates the Wrapper's receipt, menu, chip, badge,
      covers, or dialogs.
- [ ] The game calls `setSound` only from the player's press on its own sound
      button, and uses nothing it can infer of the Wrapper's state (a free bet
      armed, a press on the Wrapper, a dialog open;
      [security](./security.md#what-a-game-can-still-learn-and-change)) to steer
      the player.
- [ ] No control of the game sits under the Wrapper's own parts over the frame
      (while granted, its band at the bottom, `layout` high): they always stay
      on top, so a control under them cannot be pressed.
- [ ] The [accessibility checklist](./accessibility.md) passes.
- [ ] With `toasts: "game"`, the game shows `preparing`, `settling`, `autoplay`,
      and `confirming`, and clears them on `none`.

## Build

- [ ] The SDK version is current, and the console shows no deprecation warning
      (`&sdk=deprecated` shows what one looks like).
- [ ] The page sets a Content Security Policy and loads no third-party script.
- [ ] `@intraverse/se-client-game-sdk-ts/testing` is not in the production
      bundle.
- [ ] `debug` is off in production.
