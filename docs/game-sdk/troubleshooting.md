# Troubleshooting

Turn on `debug: true` in `connect` first: the SDK then logs every message both
ways and explains each refusal in the console. Turn it off for production.

## `connect` resolves, but `granted` is false

- **No `parentOrigin`.** Your game was opened directly, or its URL lost the
  `parentOrigin` parameter, or carries it twice, or it is not a plain origin.
  The SDK then talks to nobody. Open the game through a Wrapper or the
  playground.
- **The embedding origin disagrees.** The browser reports another embedding
  origin than `parentOrigin`.
- **The session has no grant** for your game, or the Wrapper refused it: the
  `controls` answer says `granted: false`. In the playground, check for
  `&grant=0` on the address.
- **The browser cannot prove a press.** The Wrapper grants nothing where it
  cannot check and use up the player's press (desktop Firefox today; see the
  [support table](./compatibility.md#browser-support)).
- **The operator's iframe** does not allow `payment` and `web-share`
  ([below](#the-operators-iframe)).
- **The Wrapper is older than the HUD.** No `controls` answer comes; the SDK
  falls back in tiers ([fallback](./fallback.md)).
- **The version is below the Wrapper's floor**: the `controls` answer says
  `sdk.status: "blocked"`, the console shows one error, and your game plays
  under the bar. If the operator's configuration blocks it, the Wrapper shows
  "This game needs an update" instead ([compatibility](./compatibility.md)).

## The operator's iframe

When an operator embeds the Wrapper in its own page, its iframe must allow the
features the Wrapper uses to check and use up the player's press:

```html
<iframe
  src="(the Wrapper's launch URL)"
  allow="autoplay WRAPPER_ORIGIN; payment WRAPPER_ORIGIN; web-share WRAPPER_ORIGIN"
></iframe>
```

with `WRAPPER_ORIGIN` replaced by the origin of the Wrapper page the launch
finally loads, the one the operator checks the Wrapper's messages against (the
launch URL's origin when the launch URL is the Wrapper's own). The origin is
written out because a bare feature name delegates only to the origin of the
`src` URL: a launch URL that redirects to the Wrapper on another origin would
lose all three.

Without `payment` and `web-share`, the Wrapper cannot prove a press. Where the
browser lets the Wrapper read its permissions (Chromium), every game in that
page gets `granted: false` and plays under the Wrapper's bar. Elsewhere your
game is granted, its first bet press is refused `no_activation`, and the Wrapper
reloads your frame without the grant ([fallback](./fallback.md)). Without
`autoplay`, your game's sound may stay blocked until the player taps your frame
([sound](./sound.md)). The operator sets this, not your game: if your HUD shows
in the playground but never at an operator, ask the operator to check its
iframe.

## The grant was withdrawn

Your game loads a second time, and the second `connect` resolves not granted.
The Wrapper withdrew the grant and reloaded your frame: it accepted no
acknowledgement within 5 s (your page was busy for that long right after
`connect`, for example loading assets on the main thread), or the browser turned
out unable to use up the player's press. The Wrapper's bar plays the game for
the rest of the page's life.

## `start` is refused

- `no_activation`: you called it without a fresh press in your frame, or after
  the browser's activation window (about 5 s) passed, or the player's last press
  was on the Wrapper's own interface. Call `start` directly from the press's
  handler; do not wait for an animation or a network call first.
- `stale`: arm the stake with `setStake` and wait for it, or start with
  `money.armed.value`.
- `too_soon`: a start is in flight, or less than the minimum gap passed. Disable
  Bet until the last start settles.
- `not_now`: your frame is inert, a free bet is armed, or autoplay is running.

Every code is explained in [errors](./errors.md).

## A console warning: the SDK is deprecated

The Wrapper marked your SDK version deprecated: the warning names the date from
which it is blocked, and the advisory. Update the SDK before that date. Your
game plays as usual until then.

## Nothing in your frame reacts

While the Wrapper shows a blocking state, checks a round, has a start or
cash-out in flight, or has its own dialog open, your frame is inert: it takes no
input. It comes back on its own.

## The result stays hidden for a while

With `reveal`, the Wrapper holds a result until your game calls `revealed` for
it, or for at most 10 s. Call it once your reveal ends.

## The hosted playground does not show your game

The hosted playground is a public page that frames your game on `localhost`. If
your browser asks whether to allow the site access to local devices or the local
network, allow it for the playground's site. If the browser blocks the frame
instead, run the playground locally with `pnpm dev:playground`
([testing](./testing.md#the-playground)).
