# The HUD lifecycle

## Connecting

Call `connect` once, as your page starts:

```ts
const sdk = await connect({
  capabilities: ["inset", "reveal", "controls"],
  presentations: ["playback"],
  statuses: ROUND_STATUSES,
  toasts: "game",
});
```

The SDK sends `hello` with your capabilities and its own name and version. It
resolves on the Wrapper's first answer; it never rejects.

## The grant, in two phases

1. **The version gate.** The Wrapper checks the SDK version your game runs
   ([compatibility](./compatibility.md)). A blocked version gets no grant, and
   the game is not launched.
2. **The answer.** The Wrapper answers `controls`: granted or not, and with the
   grant the session's `mode` (`"real"` or `"demo"`), its currency `unit`, its
   `decimals`, and your `toasts` choice.
3. **The acknowledgement.** On a granted answer the SDK acknowledges it
   (`controlsAck`) and only then resolves `connect` with `sdk.grant.granted`
   true. The grant takes effect when the Wrapper accepts the acknowledgement: it
   hides its bar, and sends `money`, then `autoplayPolicy`, the latest
   `snapshot`, `layout` (0, with `inset`), and `status` (with `toasts: "game"`).

If the acknowledgement reaches the Wrapper after its 5 s deadline, the Wrapper
keeps its bar and withdraws the grant once: the SDK emits `grantWithdrawn` and
rejects your pending HUD commands with `not_granted`. The Wrapper also withdraws
a grant when the browser turns out unable to prove a press. A withdrawn grant
never comes back in that page.

```ts
const showHud = (shown: boolean) => {
  hud.hidden = !shown;
};
showHud(sdk.grant.granted);
sdk.on("grantWithdrawn", () => showHud(false));
```

## The events

`sdk.on(event, listener)` returns its unsubscribe function, and gives the latest
value at once if there is one.

| Event            | When                                                    |
| ---------------- | ------------------------------------------------------- |
| `snapshot`       | the round changed                                       |
| `money`          | granted: the ladder, the armed stake, payout, or banked |
| `autoplayPolicy` | granted: the session's autoplay counts, on a change     |
| `status`         | granted with `toasts: "game"`: a status for you to show |
| `grantWithdrawn` | the grant was withdrawn                                 |
| `layout`         | with `inset`: the band the bar covers (0 while granted) |
| `settings`       | with `turbo`, not granted: the player's turbo switch    |
| `sound`          | with `sound`, not granted: whether your game may sound  |
| `rounds`         | with `overlap`: the most book rounds in flight          |

With `toasts: "game"`, show `preparing`, `settling`, and `autoplay` in your own
art and clear them on `none`. The Wrapper always shows blocking states, and the
"unconfirmed" and "offline" statuses, itself.

## The commands

Each command gets exactly one answer, `ok` or a refusal ([errors](./errors.md)).
The Wrapper checks every command, whatever your game sends; the SDK is a
convenience, not the boundary.

| Command        | Needs a press       | What the Wrapper checks                                   |
| -------------- | ------------------- | --------------------------------------------------------- |
| `setStake(v)`  | no                  | `v` is on the ladder; your frame is live; no autoplay run |
| `start(v)`     | yes, and uses it up | in order, below                                           |
| `cashOut()`    | yes                 | a cash-out is open; your frame is live                    |
| `pick(s, o)`   | yes, while granted  | the round's own rules                                     |
| `revealed(id)` | no                  | nothing                                                   |
| `autoplay(r)`  | yes                 | see [autoplay](./autoplay.md)                             |

`start` is checked in this order; the first failure answers:

1. Your frame is live, no free bet is armed in the Wrapper's menu, and no
   autoplay run is going, else `not_now`.
2. The amount is the armed stake, else `stale`.
3. The amount is on the current ladder, else `not_on_ladder`.
4. No start is in flight (up to the `rounds` depth for an `overlap` game), and
   the minimum gap since the last start has passed (the session's minimum
   interval, never less than 500 ms), else `too_soon`.
5. A real press of the player in your frame, which the Wrapper then uses up,
   else `no_activation`.
6. The stake is at most the balance, else `insufficient`.
7. A stake above the last one the player bet with in this session needs the
   player's confirm in the Wrapper's own dialog, else `cancelled`.

`ok` means the Wrapper's call returned; the round's state follows in `snapshot`
and `money`.

## When your frame takes input

While granted, your frame is live in `idle`, between rounds, during a book
round's playback, and in an `active` round. The Wrapper makes it inert in a
blocking state, while it checks a round, while a start or a cash-out is in
flight, while its autoplay dialog or its stake confirm is open, and under its
covers. Commands sent then get `not_now`.

## Closing

`sdk.close()` stops listening; pending commands reject `closed`.
