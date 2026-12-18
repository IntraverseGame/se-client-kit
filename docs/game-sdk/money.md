# Money

A granted game is sent amounts so that it can draw its stake control and its
result in its own art. It is sent no more than that.

## Amounts

Every amount is an `Amount`, exactly two fields:

- `value`: base units as a decimal string (`"0"`, or up to 30 digits with no
  leading zero), in the grant's `unit` and `decimals`;
- `formatted`: the Wrapper's own text for it, for example `"1.00"`.

The rules:

- **Show `formatted`.** Never format `value` yourself, and never show an amount
  you computed from it.
- **Never a JavaScript `number`.** A `number` loses precision above 2^53. To
  compare or sort, use `BigInt(value)`; to send, pass `value` back as it came.

```ts
const higher = BigInt(a.value) > BigInt(b.value);
await sdk.setStake(stake.value);
```

## The `money` event

- `stakes`: the ladder, a non-empty array of amounts, ascending. Offer only
  these. It is never capped by the balance.
- `armed`: the armed stake: the session's default until your game arms one with
  `setStake`.
- `payout`: the round's payout, once the round carries one.
- `banked`: the banked amount of the open round (a `steps` game).

It comes when the grant takes effect and again on every change, never twice with
the same values.

## What you are never sent

No balance, no key, no token, no signature, no player identity, and no detail of
a free bet. A start above the balance is refused `insufficient`, after it used
the player's press and after any confirm, so a game learns nothing of the
balance without a press. The Wrapper's chips show the player the armed stake and
the true balance.

## The armed stake and its confirm

`start` must name the armed stake, else `stale`. The Wrapper shows the armed
stake in its own chip beside its menu. When a start's stake is higher than the
last stake the player bet with in this session (at first, the session's default
stake), the Wrapper asks the player to confirm it in its own dialog, which also
shows "Your last bet" and its amount once the player has had a bet accepted in
the session; a cancelled confirm rejects the start `cancelled`. A stake at or
below it goes straight through.

After a Cancel, every start above the last stake the player bet with is refused
`cancelled` at once, with no dialog, until a start at or below it goes ahead or
30 s pass (arming a stake does not end it): do not retry it.

After 25 starts from your game since the player last pressed the Wrapper's own
interface, the Wrapper asks "Keep playing at" the stake, for example "Keep
playing at €1.00?". A start opens at most one dialog: when the stake also needs
the confirm above, only the confirm opens. Stop, or no answer within 30 s,
rejects the start `cancelled` and keeps the count; Keep playing, or the
confirm's Confirm, lets it through and starts the count again, as a press on the
Wrapper's own controls does.

The Wrapper's two chips, side by side, show the armed stake ("Stake") and the
player's balance ("Balance"); while a result is held for your reveal, the
balance reads "Updating…".

## Free bets

The Wrapper's menu offers the player's free bets, and a free-bet round starts
only from the Wrapper's own control there. While a free bet is armed, your
`start` and `autoplay` get `not_now`.
