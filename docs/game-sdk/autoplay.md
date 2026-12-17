# Autoplay

A granted game may offer autoplay in its own HUD. The run itself is always the
Wrapper's: the player confirms it in the Wrapper's dialog, every round of it is
the Wrapper's own start under the server's policy, and the Wrapper's menu has
"Stop autoplay" while it runs.

## The policy

The `autoplayPolicy` event says what this session allows:

- `counts`: the round counts a request may name, ascending, or `null` when
  autoplay is off here (the session's policy is off, or a free bet is armed in
  the Wrapper's menu);
- `requireLossLimit`: whether a run needs a loss limit.

Offer autoplay only while `counts` is not `null`, and only those counts.

## The request

From the player's press on your autoplay control:

```ts
await sdk.autoplay({
  rounds: 25,
  lossLimit: lossLimit.value,
  stopOnWin: true,
});
```

The Wrapper checks, in order: autoplay off gets `not_now`; `rounds` must be one
of the `counts` and each limit a base-unit string, or the request is ignored and
gets no answer at all; a dialog or a run already open gets `not_now`; a request
within 10 s of the last one gets `too_soon`; and it needs a fresh press, else
`no_activation`.

Then the Wrapper opens its own dialog with your values as suggestions the player
confirms. Your `winLimit`, and your `lossLimit` while the session does not
require one, prefill its fields. When `requireLossLimit` is `true`, the
loss-limit field starts empty whatever you suggest, and the player types it. The
promise resolves when the player starts the run, and rejects `cancelled` when
they close the dialog. For a `steps` game, the player also chooses the run's
strategy in that dialog; your game neither sees nor chooses it.

## During a run

With `toasts: "game"` you get the `autoplay` status. Your `start`, `setStake`,
`autoplay`, and picks get `not_now`, while `cashout` stays allowed (the player's
own press); show the rounds from their snapshots as usual, and call `revealed`
for each.
