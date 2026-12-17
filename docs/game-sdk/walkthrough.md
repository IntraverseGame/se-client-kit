# Walkthrough: from install to your first bet

This walkthrough takes you from an empty folder to a bet placed with your own
button, in the SDK playground, on your machine. It should take you less than 30
minutes. Our CI runs this page as written, code blocks included, on every
change.

Use Chrome or Safari for this walkthrough: the HUD grant needs a browser in
which the Wrapper can prove the player's press, and desktop Firefox is not one
([browser support](./compatibility.md#browser-support)).

You need Node.js 24 and npm, and, for the playground, a clone of
[`se-client-kit`](https://github.com/IntraverseGame/se-client-kit/blob/main/README.md)
with pnpm (the version its `package.json` names).

## 1. Create the game

```sh install
mkdir my-game
cd my-game
npm init -y
npm pkg set type=module
npm i @intraverse/se-client-game-sdk-ts
npm i -D vite@8.3.8
```

The SDK has no runtime dependencies and never contacts any origin. Vite only
serves your page while you develop; use any bundler you like.

## 2. The page

Your game runs in the Wrapper's iframe. This page has a result line and your own
Bet button, hidden until the Wrapper grants you the HUD.

```html file=index.html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>My game</title>
  </head>
  <body>
    <p id="result">Waiting for the Wrapper</p>
    <button
      id="bet"
      type="button"
      hidden
    >
      Bet
    </button>
    <script
      type="module"
      src="/src/main.ts"
    ></script>
  </body>
</html>
```

## 3. The game

```ts file=src/main.ts
import { connect, ControllerError } from "@intraverse/se-client-game-sdk-ts";

const bet = document.getElementById("bet") as HTMLButtonElement;
const result = document.getElementById("result") as HTMLParagraphElement;

// Say hello to the Wrapper and ask for the HUD grant (`controls` brings
// `reveal` with it). `connect` never rejects.
const sdk = await connect({
  capabilities: ["controls"],
  presentations: ["playback"],
});

// Draw your HUD only when granted; otherwise the Wrapper's bar plays. A grant
// withdrawn later reloads this page, which then connects ungranted.
bet.hidden = !sdk.grant.granted;

// The armed stake: a string of base units and the Wrapper's own text for it.
let armed = "";
sdk.on("money", money => {
  armed = money.armed?.value ?? "";
  bet.textContent = `Bet ${money.armed?.formatted ?? ""}`;
});

// A bet starts only from the player's own press in your frame.
bet.addEventListener("click", async () => {
  try {
    await sdk.start(armed);
  } catch (error) {
    if (error instanceof ControllerError) {
      result.textContent = `Not placed: ${error.reason}`;
    }
  }
});

// Show each result, then tell the Wrapper the reveal is done, once per round.
let shown = "";
sdk.on("snapshot", snapshot => {
  if (snapshot.presentation !== "playback") return;
  const draw = snapshot.config.draw;
  const round = snapshot.roundId;
  if (draw === undefined || round === undefined || round === shown) return;
  shown = round;
  result.textContent = `${snapshot.status} ×${draw.payoutMultiplier}`;
  void sdk.revealed(round);
});
```

## 4. Serve it

```sh serve
npx vite --port 5173 --strictPort
```

## 5. Open it in the playground

The playground is a development Wrapper with a fake Play API that runs in the
page; no account, no money, nothing leaves your machine but the page itself.

**Without a clone**, open the hosted playground, in Chrome, with your game's
address:

<!-- TODO(hosted-playground): the hosted playground's public origin (the `PAGES_PLAYGROUND_PROJECT` Pages project), once its first deploy has run. -->

```text
https://<hosted playground>/playground/?game=http%3A%2F%2Flocalhost%3A5173%2F
```

If your browser refuses to let a public page frame your `localhost` game, run
the playground locally instead.

**Locally**, in your clone of `se-client-kit`:

```sh
pnpm install
pnpm dev:playground
```

Then open this address, which frames your game:

```text playground
http://localhost:5181/playground/?game=http%3A%2F%2Flocalhost%3A5173%2F
```

## 6. Place a bet

Your Bet button shows the armed stake, for example "Bet 1.00". Press it. The
playground's message panel shows your `start`, the Wrapper's `ok`, the
`snapshot` of the settled round, and your `revealed`; your page shows the
result.

If your Bet button never shows, the grant was refused: add `debug: true` to the
`connect` options and read the console, which logs every message both ways and
explains each refusal ([troubleshooting](./troubleshooting.md)).

That is the whole loop. Next:

- Hide your HUD and play under the Wrapper's bar when the grant is refused: add
  `&grant=0` to the playground's address ([fallback](./fallback.md)).
- Add a stake picker with `sdk.setStake`
  ([the HUD lifecycle](./hud-lifecycle.md), [money](./money.md)).
- Handle every refusal ([errors](./errors.md)), and test your game with the fake
  Wrapper ([testing](./testing.md)).
- Check your game against the [certification checklist](./certification.md).
