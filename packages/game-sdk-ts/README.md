# `@intraverse/se-client-game-sdk-ts`

The TypeScript game SDK for SuperEngine: the `se.controller/1` protocol's types
and a game-side client that talks to the Wrapper embedding your game. With the
HUD grant, your game draws its own stake control, bet button, cash-out, and
autoplay; without it, your game plays under the Wrapper's bar.

**Status:** pre-release (`0.x`): the API may change before `1.0.0`.

## Install

```sh
pnpm add @intraverse/se-client-game-sdk-ts
```

It has no runtime dependencies and never contacts any origin.

## Quick start

Your game runs in the Wrapper's iframe, whose URL carries `parentOrigin`.
Connect once, then draw your HUD only while the grant holds:

```ts
import {
  connect,
  ControllerError,
  ROUND_STATUSES,
} from "@intraverse/se-client-game-sdk-ts";

const sdk = await connect({
  capabilities: ["inset", "reveal", "controls"],
  presentations: ["steps"],
  statuses: ROUND_STATUSES,
  toasts: "game",
});

if (sdk.grant.granted) {
  showHud();
  sdk.on("money", money => {
    // Show `formatted`; compare with BigInt(value); never a JavaScript number.
    renderStakes(money.stakes, money.armed);
  });
  sdk.on("grantWithdrawn", () => {
    hideHud(); // play as an ordinary game from now on
  });
} else {
  hideHud(); // the Wrapper's bar plays the game
}

sdk.on("snapshot", snapshot => renderRound(snapshot));

// From the player's own click or key press in your frame:
betButton.addEventListener("click", async () => {
  try {
    await sdk.start(armedStake.value);
  } catch (error) {
    if (error instanceof ControllerError) showRefusal(error.reason);
  }
});
```

Every game must play without the grant: an older Wrapper, a session without the
grant, or an engine without the browser signal the Wrapper needs all leave
`sdk.grant.granted` false.

## Testing your game

`@intraverse/se-client-game-sdk-ts/testing` is a fake parent Wrapper for unit
tests (Vitest or Jest). It answers the `hello`, grants or refuses, sends money
and Snapshots, records what your game sends, and runs the SDK's timers on a
manual clock. Never import it from your game's production code.

```ts
import { createFakeWrapper } from "@intraverse/se-client-game-sdk-ts/testing";

const wrapper = createFakeWrapper({ answer: "grant" });
const sdk = await wrapper.connect(options);
const starting = sdk.start("100");
const sent = wrapper.last("start");
wrapper.ok(sent?.id ?? "");
await starting;
```

## Entry points

- `@intraverse/se-client-game-sdk-ts`:
  - `connect(options)`: sends the `hello`, falls back in tiers on an older
    Wrapper, acknowledges a granted answer, and resolves with the client; it
    never rejects. `ConnectOptions` names the capabilities, presentations,
    statuses, `toasts`, the tier timeout (`timeoutMs`, 2000 by default),
    `debug`, which logs every message both ways and explains each refusal, and
    `audio` (`AudioOutput`, the game's `AudioContext`): with `sound`, the SDK
    tells the Wrapper when the context stays suspended 500 ms after a `sound`
    that says `on: true`, and when it runs again.
  - The client (`GameSdk`): `grant` (`Grant`, with the version gate's answer,
    `SdkGate`); the commands `setStake`, `start`, `cashOut`, `pick`, `revealed`,
    and `autoplay` (`AutoplayRequest`); `setSound`, the game's own sound button;
    `on(event, listener)` with the events of `Events` (`snapshot`, `money`,
    `status`, `layout`, `settings`, `sound`, `rounds`, `autoplayPolicy`,
    `grantWithdrawn`), each giving its latest value at once; and `close`.
  - `ControllerError`: every refused command rejects with one, its `reason` from
    a closed list (`ControllerErrorReason`) and its `docs` link.
  - The protocol's message types and vocabulary (`HelloMessage`,
    `WrapperMessage`, `Amount`, `Money`, `RejectReason`, `ROUND_STATUSES`, and
    the rest).
- `@intraverse/se-client-game-sdk-ts/testing`: `createFakeWrapper`, with the
  types `FakeWrapper` and `FakeWrapperOptions`.

## Guarantees and constraints

- It talks only to `window.parent`, at the origin the frame URL's `parentOrigin`
  names (once, a serialized origin, agreeing with the browser's report of the
  embedding origin where there is one); otherwise it talks to nobody and the
  grant is false.
- A command settles on the Wrapper's answer, or rejects `timeout` after 35 s
  (`autoplay` waits for the player); at most 8 are pending. Without the grant,
  `setStake`, `start`, `cashOut`, and `autoplay` reject `not_granted` and are
  not sent; a `pick` settles on the Snapshots that follow it.
- Amounts are strings of base units with the Wrapper's own text, never a
  JavaScript `number`; no balance is ever sent.
- On a deprecated SDK version it prints one console warning per page naming the
  date it is blocked from; on a blocked one, one console error, and the game
  plays without the HUD.
- The Wrapper checks every command whatever the game sends: the SDK is a
  convenience, not the security boundary.

## More

- [The game-owned HUD](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/wrapper/the-game-owned-hud.md)
  in the Wrapper specification
- [The game iframe and the controller boundary](https://github.com/IntraverseGame/se-client-kit/blob/main/specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
  in the Wrapper specification
- [The game SDK package decision](https://github.com/IntraverseGame/se-client-kit/blob/main/decisions/ADR-024-the-game-sdk-package.md)

Contributing: see
[CONTRIBUTING.md](https://github.com/IntraverseGame/se-client-kit/blob/main/CONTRIBUTING.md).
