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
- **`reveal` is missing.** A `hello` with `controls` must declare `reveal`.
- **The session has no grant** for your game, or the Wrapper refused it: the
  `controls` answer says `granted: false`. In the playground, check for
  `&grant=0` on the address.
- **The browser cannot prove a press.** The Wrapper grants nothing where it
  cannot check and use up the player's press (desktop Firefox today).
- **The Wrapper is older than the HUD.** No `controls` answer comes; the SDK
  falls back in tiers ([fallback](./fallback.md)).
- **The version is blocked.** The console shows one error naming the advisory,
  and the Wrapper shows "This game needs an update"
  ([compatibility](./compatibility.md)).

## The grant was withdrawn

`grantWithdrawn` fires when the Wrapper accepted no acknowledgement within 5 s
(your page was busy for that long right after `connect`, for example loading
assets on the main thread), or when the browser turned out unable to use up the
player's press. Hide your HUD; the Wrapper's bar plays the game for the rest of
the page's life.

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
