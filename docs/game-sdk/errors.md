# Errors

Every command of the SDK (`setStake`, `start`, `cashOut`, `pick`, `revealed`,
`autoplay`) returns a promise that rejects with a `ControllerError` when it does
not succeed. Its `reason` is one of the codes below, from a closed list; its
`docs` links to the code's heading on this page. The Wrapper never sends text:
show your own words for each code, in your own art.

```ts
try {
  await sdk.start(armed.value);
} catch (error) {
  if (error instanceof ControllerError) showRefusal(error.reason);
}
```

With `debug: true` on `connect`, the SDK also explains each refusal in the
console. The Wrapper's checks are listed in
[the HUD lifecycle](./hud-lifecycle.md#the-commands).

## `not_legal`

A pick named an option that is not a legal move of the current step. Pick only
an option below the current step's `optionCount` that the round still offers.

## `not_active`

A pick came while the round is not `active`. Offer picks only while the latest
snapshot's `status` is `active`.

## `busy`

A pick came while another pick is still in flight. Wait for the first to settle
before you send the next.

## `invalid`

A command's fields are malformed. The SDK builds every message for you, so this
means an argument it could not send as given, for example a `step` or `option`
that is not a whole number.

## `stale`

`start` named an amount that is not the armed stake. Start with the armed stake,
`money.armed.value`, or arm the stake first with `setStake` and wait for it to
settle.

## `no_activation`

The Wrapper saw no fresh press of the player. A start, a cash-out, a granted
pick, and an autoplay request each need a real press (a click, a tap, or a key)
in your frame, within the browser's activation window; a start uses that press
up, so one press gives one start. Call the command from your click or key
handler, never from a timer or a loop. A press on the Wrapper's own controls
(its menu, a dialog, a cover) never counts for your game. See
[security](./security.md).

## `too_soon`

A start came while another is in flight, or before the minimum gap since the
last accepted start: the session's minimum interval, and never less than 500 ms.
An autoplay request within 10 s of the last one gets it too. Disable your Bet
button until the last start settles.

## `not_on_ladder`

The amount is not one of the stakes of the last `money` event. Offer only
`money.stakes`, and arm with an `Amount`'s `value` as it came.

## `insufficient`

The stake is above the player's balance. Your game is never told the balance:
say that the balance is too low; the Wrapper's menu shows it. The Wrapper checks
this only after your start has used the player's press.

## `not_granted`

A HUD command (`setStake`, `start`, `cashOut`, `autoplay`) came while the HUD
grant is not in effect: before the grant, after it was withdrawn, or in a
session without it. The SDK refuses these itself, without sending them, while
`sdk.grant.granted` is false. Draw your HUD only while it is true, and hide it
when `connect` resolves without it. A grant withdrawn later reloads your frame
ungranted. See [fallback](./fallback.md).

## `not_now`

The Wrapper does not take the command in its current state: your frame is inert
(a blocking state, a check of the round, a start or cash-out in flight, its own
dialog or confirm open), a free bet is armed in its menu, an autoplay run is
going, autoplay is off in this session, a dialog or run is already open, or
there is no cash-out open. Wait for the next snapshot and try again on the
player's next press.

## `cancelled`

The player closed the Wrapper's dialog: the autoplay dialog, the confirm the
Wrapper shows for a stake above the last one the player bet with, or its "Keep
playing" check (answered Stop, or not answered within 30 s). It also comes at
once, with no dialog, for a start above the last stake the player bet with, less
than 30 s after the player cancelled a confirm, until a start at or below that
stake goes ahead (arming a stake does not end it). Nothing was started; do not
retry the same start.

## `failed`

The Wrapper's own call failed. It shows the status to the player itself; take
the round's state from the next snapshot.

## `timeout`

No answer came in time: the SDK waits 35 s for the answer to a command (an
autoplay request waits for the player), and a ninth command while eight are
pending gets no answer. A not-granted pick also ends with it when no snapshot
settles it. The command may still have landed: take the round's state from the
next snapshot.

## `closed`

You called `sdk.close()`; every pending command rejects with this.

## `superseded`

A pick without the grant: the next snapshot of that round shows another option
picked, or a snapshot of another round came. The round moved on without your
pick.
