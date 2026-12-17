# Sound

## With the grant

A granted game owns sound entirely: the Wrapper makes no sound of its own and
hides its menu's Sound switch. Offer a sound control in your HUD, and resume
your audio on the player's first press in your frame.

## Without the grant: the `sound` capability

Declare `sound` (it may sit beside `controls`; it takes effect only when the
grant is refused) and the Wrapper's menu gains a "Sound" switch for your game.
The `sound` event then says whether your game may sound now: the player's switch
is on, the page is visible, and no Wrapper cover is over your frame. Sound only
while the last one said `true`.

```ts
const audio = new AudioContext();

const sdk = await connect({
  capabilities: ["inset", "reveal", "sound", "controls"],
  presentations: ["playback"],
  statuses: ROUND_STATUSES,
  audio,
});

sdk.on("sound", on => {
  if (on) void audio.resume();
  else void audio.suspend();
});
```

Your own sound button calls `sdk.setSound(on)`; the Wrapper answers with a
`sound` event, or ignores a request it refuses. Change your button only on that
event.

## When the browser keeps your audio blocked

A press in the Wrapper does not unlock your frame's audio everywhere: in WebKit
it never does, and your game needs a press of its own. Give `connect` your
`AudioContext` as `audio`. When the Wrapper's `sound` says `on: true` and your
context is still `"suspended"` 500 ms later, the SDK tells the Wrapper that your
audio stayed blocked; once the context runs (after a tap in your frame, say), it
tells it that it plays.

While your game reports its audio blocked, the Wrapper's menu says, under its
Sound switch, "Sound is blocked in this browser. Tap the game to hear it.": a
press in your own frame unlocks your audio, so resume your context on your first
press there. A book game that is not granted takes no press in its frame, so for
it the switch is replaced by "Sound is unavailable in this browser" instead.
Either notice clears on your report that the audio plays, or when the Wrapper
sends its next `sound`.

Without `audio`, nothing is reported and the Wrapper shows no notice. Nothing of
this is sent while granted.
