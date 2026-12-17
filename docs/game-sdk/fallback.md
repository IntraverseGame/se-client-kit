# Fallback: playing without the grant

Every SDK game must play without the HUD grant. Your game is not granted when:

- the session does not grant your game the HUD, or the Wrapper refuses it;
- the Wrapper is older than the HUD and does not know `controls`;
- the browser cannot prove the player's press (desktop Firefox today, for
  example), or turns out unable to after the grant (the grant is withdrawn);
- your acknowledgement came too late (the grant is withdrawn);
- your SDK version is below the Wrapper's own floor (`sdk.status: "blocked"`);
- the frame's URL has no valid `parentOrigin`, so the SDK talks to nobody.

Then `sdk.grant.granted` is false: hide your HUD. The Wrapper's control bar
plays your game, as for any game: the player sets the stake and bets in the bar,
and your game shows the round from its snapshots.

```ts
hud.hidden = !sdk.grant.granted;
```

A withdrawn grant reloads your frame: your game starts again, and `connect`
resolves not granted. There is no event to handle.

Without the grant, `setStake`, `start`, `cashOut`, and `autoplay` reject
`not_granted` at once and are never sent.

## The fallback in tiers

`connect` sends up to three `hello`s, each after the previous one's wait
(`timeoutMs`, 2000 ms by default) passed with no answer:

1. your full `hello`, with `controls`;
2. the same without `controls` and without every capability a Wrapper older than
   the HUD does not know (it knows `inset`, `turbo`, `overlap`, and `reveal`);
3. a plain `hello`, with no capability.

A tier that would repeat the one before it is skipped. The Wrapper's first
message after any `hello` settles `connect`: a `controls` answer as it says,
anything else (a snapshot from an older Wrapper) as not granted. With no message
by the last tier's wait, `connect` resolves not granted, and the SDK still takes
the Wrapper's messages when they come. Once settled, it never acknowledges a
late grant, so the Wrapper keeps its bar.

The SDK keeps honouring every capability of every `hello` it sent. Declare
`inset`, `turbo`, `overlap`, and `sound` beside `controls` when your game
supports them: they take effect only when the grant is refused, so one build
serves both modes.

## What changes without the grant

- **Layout.** With `inset`, the `layout` event gives the height of the band the
  Wrapper's bar covers; keep your interface above it.
- **Turbo and sound.** With `turbo` and `sound`, the `settings` and `sound`
  events give the player's switches; your own sound button calls
  `sdk.setSound(on)`, and you change it only on the `sound` event. Pass your
  `AudioContext` as `audio` so the Wrapper learns when the browser keeps it
  blocked ([sound](./sound.md)).
- **Picks.** The Wrapper answers a pick without the grant only with a refusal.
  So `pick(step, option)` resolves when a snapshot of the same round shows that
  step's `selectedIndex` equal to `option`, rejects `superseded` when it shows
  another option or another round comes, rejects with the Wrapper's reason on a
  refusal, and else rejects `timeout`.
- **Reveal.** `revealed(roundId)` resolves once posted.
- **Money.** No `money` and no `autoplayPolicy` events: the bar shows the stake
  and the result.

Try it in the playground with `&grant=0` on its address
([testing](./testing.md#the-playground)).
