# Testing your game

## Unit tests with the fake Wrapper

`@intraverse/se-client-game-sdk-ts/testing` exports `createFakeWrapper`, a fake
parent Wrapper for Vitest or Jest. It answers your `hello`, grants or refuses
the HUD, sends money and snapshots, records every message your game sends, and
runs the SDK's timers on a manual clock, so your tests need no browser, no
frame, and no real time.

It checks nothing your game sends: it proves your game's own logic, not the
Wrapper's rules. Never import it from production code.

Give your game's code the `connect` to use, so a test can pass the fake one:

```ts
// game.ts
import type {
  ConnectOptions,
  GameSdk,
} from "@intraverse/se-client-game-sdk-ts";

export const startGame = async (
  connect: (options: ConnectOptions) => Promise<GameSdk>,
): Promise<GameSdk> => {
  const sdk = await connect({
    capabilities: ["controls"],
    presentations: ["playback"],
  });
  // ...draw the HUD, subscribe to events
  return sdk;
};
```

```ts
// game.test.ts
import { ControllerError } from "@intraverse/se-client-game-sdk-ts";
import { createFakeWrapper } from "@intraverse/se-client-game-sdk-ts/testing";
import { expect, it } from "vitest";

import { startGame } from "./game.ts";

const stakes = [
  { value: "100", formatted: "1.00" },
  { value: "200", formatted: "2.00" },
];

it("starts at the armed stake and shows a refusal", async () => {
  const wrapper = createFakeWrapper({ answer: "grant" });
  const sdk = await startGame(wrapper.connect);
  expect(sdk.grant.granted).toBe(true);
  wrapper.money({ stakes, armed: stakes[0], payout: null, banked: null });

  const starting = sdk.start("100");
  const start = wrapper.last("start");
  expect(start?.amount).toBe("100");
  wrapper.reject(start?.id ?? "", "insufficient");
  await expect(starting).rejects.toBeInstanceOf(ControllerError);
});

it("plays without the grant on an older Wrapper", async () => {
  const wrapper = createFakeWrapper({ answer: "silent" });
  const connecting = startGame(wrapper.connect);
  wrapper.advance(10_000); // every fallback tier's wait passes
  const sdk = await connecting;
  expect(sdk.grant.granted).toBe(false);
});
```

What else it does:

- `answer`: `"grant"` (default), `"refuse"`, or `"silent"`; `mode`, `unit`,
  `decimals`, `toasts`, and `sdk` (the version gate's answer, for example
  `{ status: "deprecated", requiredFrom: "2027-03-01" }`) shape the answer.
- `received` and `last(type)`: what your game sent.
- `snapshot`, `money`, `autoplayPolicy`, `status`, and `send`: send any Wrapper
  message.
- `ok(id)` and `reject(id, reason)`: answer a command.
- `advance(ms)`: run the SDK's timers (the fallback tiers, the commands'
  timeouts).
- `console`: the SDK's `warn`, `error`, and `debug` lines, for example its
  deprecation warning.

See [the reference](./reference.md#fakewrapper).

## The playground

The playground is a development Wrapper, with a fake Play API that runs in the
page, that frames your game from your machine. In a clone of
[`se-client-kit`](https://github.com/IntraverseGame/se-client-kit/blob/main/README.md):

```sh
pnpm install
pnpm dev:playground
```

Or, with no clone, use the hosted playground,
`https://<hosted playground>/playground/`, with the same address and options; it
frames only `localhost` and `127.0.0.1` games, and a browser may refuse to let a
public page frame them, so the local one is the fallback.

<!-- TODO(hosted-playground): the hosted playground's public origin (the `PAGES_PLAYGROUND_PROJECT` Pages project), once its first deploy has run. -->

Open `http://localhost:5181/playground/?game=` followed by your game's address,
URL-encoded (it must be on `localhost` or `127.0.0.1`). Its message panel shows
every message both ways. Add to the address:

- `&grant=0`: the HUD grant refused, to test your fallback;
- `&grant=silent`: no answer at all, as from a Wrapper older than the HUD, so
  the SDK falls back in tiers;
- `&mode=demo`: a demo session;
- `&rounds=steps`: Coin Flip `steps` rounds instead of book rounds (the default,
  `&rounds=book`);
- `&sdk=deprecated` or `&sdk=blocked`: the version gate's answers, with the
  playground's banner;
- `&outcome=lost`, `&outcome=expired`, or `&outcome=failed`: how the next rounds
  end (an expired round is `canceled` with `closeReason: "expired"`, its stake
  refunded); they are won by default;
- `&balance=` and an amount in base units: the player's balance, so a start
  above it is refused `insufficient`.

Its buttons withdraw a grant that took effect ("Withdraw the grant": your frame
reloads, ungranted), take the session offline and back ("Go offline"), and fail
the check of the current round ("Fail verification of this round"), so you can
see what your game does while the Wrapper covers it.

The [walkthrough](./walkthrough.md) uses it from start to finish.
