# The game SDK

`@intraverse/se-client-game-sdk-ts` lets a game running inside the SuperEngine
Wrapper talk to it: play rounds and, when the Wrapper grants it, draw its own
HUD (the stake control, the bet button, the cash-out, and autoplay) in its own
art. The SDK is `0.x`: its API may change before `1.0.0`
([compatibility](./compatibility.md)).

Start here:

- [The quick start](../../packages/game-sdk-ts/README.md#quick-start), five
  minutes, in the package's README.
- [The walkthrough](./walkthrough.md): from an empty folder to a bet with your
  own button, in the SDK playground.
- [The examples](../../examples/): a DOM HUD in plain TypeScript, a canvas HUD
  in PixiJS, and a `steps` game with picks and a cash-out.

The guides:

- [Concepts](./concepts.md): the Wrapper, your frame, the protocol, the grant.
- [The HUD lifecycle](./hud-lifecycle.md): connecting, the grant, the commands
  and what the Wrapper checks, the events.
- [Fallback](./fallback.md): playing without the grant, which every game must
  do.
- [Money](./money.md): amounts, the stake ladder, and what you are never sent.
- [Autoplay](./autoplay.md): asking for a run the Wrapper plays.
- [Sound](./sound.md): who owns sound, the `sound` event, and audio the browser
  keeps blocked.
- [Security](./security.md): what the Wrapper enforces, and what you must do.
- [Accessibility](./accessibility.md): the checklist.
- [Certification](./certification.md): the checklist before you submit a game.
- [Testing](./testing.md): unit tests with the fake Wrapper, and the playground.
- [Errors](./errors.md): every refusal, and what to do about it.
- [Troubleshooting](./troubleshooting.md).
- [Compatibility](./compatibility.md): versions, the version gate, the support
  promise, and the deprecation policy.
- [The API reference](./reference.md).
