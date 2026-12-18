# The HUD lifecycle

## Connecting

Call `connect` once, as your page starts:

```ts
const sdk = await connect({
  capabilities: ["inset", "controls"],
  presentations: ["playback"],
  toasts: "game",
});
```

The SDK sends `hello` with your capabilities and its own name and version. With
`controls` it adds `reveal`, which the grant needs, and by default it declares
every round status. It resolves on the Wrapper's first answer; it never rejects.
When the frame's URL has no valid `parentOrigin`, the SDK talks to nobody and
prints one console warning per page saying so.

## The grant, in two phases

1. **The version gate.** The Wrapper checks the SDK version your game runs
   ([compatibility](./compatibility.md)). A version below the Wrapper's own
   floor gets no grant and plays under the bar; a version the operator's
   configuration blocks is not launched.
2. **The answer.** The Wrapper answers `controls`: granted or not, and with the
   grant the session's `mode` (`"real"` or `"demo"`), its currency `unit`, its
   `decimals`, and your `toasts` choice.
3. **The acknowledgement.** On a granted answer the SDK acknowledges it
   (`controlsAck`) and only then resolves `connect` with `sdk.grant.granted`
   true. The grant takes effect when the Wrapper accepts the acknowledgement: it
   shrinks its bar to a thin band, and sends `money`, then `autoplayPolicy`, the
   latest `snapshot`, `layout` (the height of its own band), and `status` (with
   `toasts: "game"`).

So decide once, when `connect` resolves:

```ts
hud.hidden = !sdk.grant.granted;
```

**A withdrawn grant reloads your frame.** If the acknowledgement reaches the
Wrapper after its 5 s deadline, or the browser turns out unable to prove a
press, the Wrapper withdraws the grant: it reloads your frame without the grant,
and your game starts again, `connect` resolving not granted, under the Wrapper's
bar. A withdrawn grant never comes back in that page.

## The Wrapper's band

While granted, the Wrapper keeps a thin, opaque band of its own along the bottom
of your frame, on its bar's background, holding its menu, its "Stake" and
"Balance" chips, its demo badge, its toast, and the receipt. The `layout` event
gives its height in CSS pixels, whether or not you declared `inset`: keep your
controls and your text above it. Your game is never sent the balance.

## The events

`sdk.on(event, listener)` returns its unsubscribe function, and gives the latest
value at once if there is one.

| Event            | When                                                    |
| ---------------- | ------------------------------------------------------- |
| `snapshot`       | the round changed                                       |
| `money`          | granted: the ladder, the armed stake, payout, or banked |
| `autoplayPolicy` | granted: the session's autoplay counts, on a change     |
| `status`         | granted with `toasts: "game"`: a status for you to show |
| `layout`         | the band the Wrapper covers at the bottom, in CSS px    |
| `settings`       | with `turbo`, not granted: the player's turbo switch    |
| `sound`          | with `sound`, not granted: whether your game may sound  |
| `rounds`         | with `overlap`: the most book rounds in flight          |

`layout` comes with `inset` (the bar's band) and, while granted, always (the
Wrapper's own band).

With `toasts: "game"`, show `preparing`, `settling`, `autoplay`, and
`confirming` (the Wrapper is asking the player to confirm) in your own art and
clear them on `none`. The Wrapper always shows blocking states, and the
"unconfirmed" and "offline" statuses, itself.

## The commands

Each command gets exactly one answer, `ok` or a refusal ([errors](./errors.md)).
The Wrapper checks every command, whatever your game sends; the SDK is a
convenience, not the boundary.

| Command        | Needs a press                      | What the Wrapper checks                                   |
| -------------- | ---------------------------------- | --------------------------------------------------------- |
| `setStake(v)`  | no                                 | `v` is on the ladder; your frame is live; no autoplay run |
| `start(v)`     | yes, and uses it up                | in order, below                                           |
| `cashOut()`    | yes                                | a cash-out is open; your frame is live                    |
| `pick(s, o)`   | yes, while granted, and uses it up | the round's own rules                                     |
| `revealed(id)` | no                                 | nothing                                                   |
| `autoplay(r)`  | yes                                | see [autoplay](./autoplay.md)                             |

`start` is checked in this order; the first failure answers:

1. Your frame is live, no free bet is armed in the Wrapper's menu, and no
   autoplay run is going, else `not_now`.
2. The amount is the armed stake, else `stale`.
3. The amount is on the current ladder, else `not_on_ladder`.
4. If the player cancelled a confirm in the last 30 s, a stake above the last
   one the player bet with gets `cancelled` at once, with no dialog. Only a
   start at or below that one going ahead ends this hold; arming a stake does
   not.
5. No start is in flight (one at a time, for an `overlap` game too), and the
   minimum gap since the last start has passed (the session's minimum interval,
   never less than 500 ms), else `too_soon`.
6. A real press of the player in your frame, which the Wrapper then uses up,
   else `no_activation`.
7. After 25 starts from your game since the player's last press on the Wrapper's
   own interface, the Wrapper asks "Keep playing at" the stake, unless step 8's
   confirm is due (a start opens at most one dialog); Stop, or no answer within
   30 s, answers `cancelled`.
8. A stake above the last one the player bet with in this session needs the
   player's confirm in the Wrapper's own dialog, else `cancelled`.
9. The stake is at most the balance, else `insufficient`.

`ok` means the Wrapper's call returned; the round's state follows in `snapshot`
and `money`. While a confirm is open your frame is inert, and with
`toasts: "game"` you get the `confirming` status.

**One press, one pick.** While granted, each `pick` also uses up the player's
press, as `start` does: one pick per press.

## When your frame takes input

While granted, your frame is live in `idle`, between rounds, during a book
round's playback, and in an `active` round. The Wrapper makes it inert in a
blocking state, while it checks a round, while a start or a cash-out is in
flight, while its autoplay dialog or its stake confirm is open, and under its
covers. Commands sent then get `not_now`.

## Closing

`sdk.close()` stops listening; pending commands reject `closed`.
