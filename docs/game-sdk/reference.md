# API reference

Every export of `@intraverse/se-client-game-sdk-ts` and of its `/testing` entry,
for the SDK's `0.x` releases. CI checks this page against the package's built
declarations: an export or a member missing here, or listed here and gone from
the package, fails the build. The declarations' TSDoc says the same in your
editor.

Amounts are strings of base units, never a JavaScript `number`
([money](./money.md)). Every command returns a promise that rejects with a
[`ControllerError`](#controllererror) ([errors](./errors.md)).

## The client

### `connect`

`connect(options: ConnectOptions): Promise<GameSdk>`

Says `hello` to the Wrapper and resolves with the client once the Wrapper's
first answer comes, or once the last fallback tier's wait ends. It never
rejects. Call it once per page. When the frame's URL has no valid
`parentOrigin`, it prints one console warning per page (debug or not), starting
`[se-client-game-sdk] talking to nobody`. See
[the HUD lifecycle](./hud-lifecycle.md) and [fallback](./fallback.md).

### `ConnectOptions`

- `capabilities`: the [`GameCapability`](#gamecapability) values your game
  honours, in any order; `controls` asks for the HUD grant and brings `reveal`
  with it (the SDK adds it).
- `presentations`: the [`Presentation`](#presentation) values your game plays.
- `statuses`: optional, the round statuses your game handles; all seven
  ([`ROUND_STATUSES`](#round_statuses)) by default. With fewer, no Wrapper plays
  your game.
- `toasts`: with `controls`, `"game"` (your game shows the [`Status`](#status)
  codes) or `"wrapper"` (default).
- `timeoutMs`: each fallback tier's wait for the Wrapper's first message, in ms;
  2000 by default.
- `debug`: logs every message both ways and explains each refusal in the
  console; off by default.
- `audio`: with `sound`, your game's audio output, an
  [`AudioOutput`](#audiooutput) (a Web Audio `AudioContext` fits as it is). When
  the Wrapper's `sound` says `on: true` and the context is still suspended 500
  ms later, the SDK tells the Wrapper your audio stayed blocked, and tells it
  again once the context runs. Never while granted; without it, nothing is
  reported ([sound](./sound.md)).

### `AudioOutput`

As much of an `AudioContext` as the SDK reads:

- `state`: `"suspended"` while the browser blocks it, `"running"` once it plays.
- `addEventListener("statechange", listener)` and
  `removeEventListener("statechange", listener)`.

### `GameSdk`

The connected client.

- `grant`: the [`Grant`](#grant) as it stands now; `granted` turns false if the
  grant is withdrawn.
- `setStake(amount)`: granted only; arms one of the ladder's stakes (an
  [`Amount`](#amount)'s `value`). Needs no press.
- `start(amount)`: granted only; starts a round at the armed stake. Call it from
  the player's own press in your frame: one press, one start.
- `cashOut()`: granted only; cashes out the open round of a `steps` game, from
  the player's press.
- `pick(step, option)`: picks `option` of `step` in a `steps` round. Granted, it
  settles on the Wrapper's answer and needs the player's press; not granted, it
  settles on the Snapshots that follow ([fallback](./fallback.md)).
- `revealed(roundId?)`: your reveal of that round (or of every held result) is
  done. Granted, it settles on `ok`; not granted, once posted.
- `autoplay(request)`: granted only; opens the Wrapper's autoplay dialog with an
  [`AutoplayRequest`](#autoplayrequest) as suggestions, from the player's press.
  Resolves when the player starts the run, rejects `cancelled` when they close
  the dialog ([autoplay](./autoplay.md)).
- `setSound(on)`: with the `sound` capability and not granted, the player
  pressed your own sound button; change it only on the `sound` event.
- `on(event, listener)`: subscribes to an event of [`Events`](#events); the
  latest value, if any, is given at once. Returns the unsubscribe function.
- `close()`: stops listening; pending commands reject `closed`.

### `Grant`

- `granted`: draw your HUD only while true.
- `mode`: `"real"` or `"demo"` while granted, else `null`; a demo session plays
  no real money.
- `unit`: the session's currency unit while granted, else `null`.
- `decimals`: the unit's decimals while granted, else `null`.
- `sdk`: the version gate's answer, an [`SdkGate`](#sdkgate), or `null` when no
  `controls` answer came.

### `SdkGate`

- `status`: `"ok"`, `"deprecated"`, or `"blocked"`
  ([compatibility](./compatibility.md)).
- `requiredFrom`: with `"deprecated"`, the UTC date (`YYYY-MM-DD`) the version
  is blocked from; else `null`.
- `advisory`: a GitHub security advisory id or a path of these docs, never free
  text; or `null`.

### `Events`

What `on` gives, by event name:

- `snapshot`: the round, a [`GameSnapshot`](#gamesnapshot) or a
  [`GamePlaybackSnapshot`](#gameplaybacksnapshot).
- `money`: granted only, the [`Money`](#money).
- `status`: granted with `toasts: "game"`, a [`Status`](#status) to show.
- `layout`: the height in CSS pixels of the band the Wrapper covers at the
  bottom of your frame: with `inset`, its bar's; while granted (with or without
  `inset`), its own band holding the chip, menu, and receipt, more than 0.
- `settings`: with `turbo`, the player's turbo switch; never while granted.
- `sound`: with `sound`, whether your game may make sound now; never while
  granted.
- `rounds`: with `overlap`, the most book rounds in flight.
- `autoplayPolicy`: granted only, the [`AutoplayPolicy`](#autoplaypolicy).

There is no event for a withdrawn grant: the Wrapper reloads your frame, and the
new page's `connect` resolves not granted.

### `AutoplayRequest`

- `rounds`: one of the `autoplayPolicy` event's `counts`.
- `lossLimit`: optional, a loss limit in base units (a decimal string),
  suggested to the player; when the session requires a loss limit, the dialog
  ignores it and the player types one.
- `winLimit`: optional, a win limit in base units, suggested to the player.
- `stopOnWin`: optional, a boolean.

### `ControllerError`

The error every refused command rejects with, a subclass of `Error`.

- `reason`: a [`ControllerErrorReason`](#controllererrorreason).
- `docs`: the link to that reason in [errors](./errors.md), as published with
  the SDK version you run (its release tag, for example
  `@intraverse/se-client-game-sdk-ts@0.1.0`), so it matches your version.
- `message`: the reason and what it means.

### `ControllerErrorReason`

A [`RejectReason`](#rejectreason) from the Wrapper, or one of the SDK's own,
never sent by the Wrapper: `timeout`, `closed`, and `superseded`. Each has an
anchor in [errors](./errors.md).

## Money

### `Amount`

- `value`: base units, a decimal string (`0`, or up to 30 digits with no leading
  zero), in the grant's `unit` and `decimals`. Compare with `BigInt(value)`.
- `formatted`: the Wrapper's own text for it, 1 to 64 characters. Show this.

### `Money`

- `stakes`: the ladder, a non-empty array of [`Amount`](#amount)s, ascending.
- `armed`: the armed stake, or `null`.
- `payout`: the round's payout once known, or `null`.
- `banked`: the open round's banked amount, or `null`.

### `AutoplayPolicy`

- `counts`: the round counts an autoplay request may name, ascending, or `null`
  when autoplay is off in this session.
- `requireLossLimit`: whether a run needs a loss limit; `false` with `null`.

## The round

### `GameSnapshot`

The game's copy of a `steps` round. Members: `version` (orders the copies),
`presentation` (`"steps"`), `status` (a [`RoundStatus`](#roundstatus)),
`closeReason` (`"expired"` when the time limit ended the round), `roundId`,
`step` (the current step's index), `currentMultiplier` (a display multiplier,
never money), `context` (`language`, `device`, `theme.appearance`), and `config`
(`kind: "steps"` and `steps`, each a [`GameStep`](#gamestep)).

### `GameStep`

- `index`: the step's index, the `step` of a pick.
- `optionCount`: how many options it offers.
- `multiplier`: its display multiplier, never money.
- `selectedIndex`: the option picked, once picked.
- `losingIndex`: the losing option, once revealed.

### `GamePlaybackSnapshot`

The game's copy of a book round (`playback`). Members: `version`, `presentation`
(`"playback"`), `status`, `closeReason`, `roundId`, `context`, and `config`
(`kind: "book"`, `model`, the mode the round plays, and `draw`, a
[`GameBookDraw`](#gamebookdraw), on `won` and `lost` only).

### `GameBookDraw`

- `index`: the drawn row of your math package.
- `payoutMultiplier`: its display multiplier, never money.
- `events`: the row's events, each a [`GameBookEvent`](#gamebookevent), in
  order.

### `GameBookEvent`

- `index`: its place in the row.
- `type`: your math package's event type, 1 to 64 characters.
- `data`: optional, [`GameEventData`](#gameeventdata).

### `GameEventData`

A JSON object whose shape is your math package's; the kit reads none of it.

### `GameJsonValue`

A JSON value inside [`GameEventData`](#gameeventdata).

## Vocabulary

### `CONTROLLER_SCHEMA`

`"se.controller/1"`, the protocol's name and version, in every message.

### `ControllerSchema`

The type of [`CONTROLLER_SCHEMA`](#controller_schema).

### `GameCapability`

`inset`, `turbo`, `overlap`, `reveal`, `sound`, and `controls`. See
[concepts](./concepts.md#capabilities).

### `Presentation`

`steps` (the player plays step by step) or `playback` (a book round your game
plays back).

### `RoundStatus`

`idle`, `starting`, `active`, `resolving`, `won`, `lost`, and `canceled`.

### `ROUND_STATUSES`

Every [`RoundStatus`](#roundstatus), in that order.

### `RejectReason`

The Wrapper's reasons: `not_legal`, `not_active`, `busy`, `invalid`, `stale`,
`no_activation`, `too_soon`, `not_on_ladder`, `insufficient`, `not_granted`,
`not_now`, `cancelled`, and `failed` ([errors](./errors.md)).

### `REJECT_REASONS`

Every [`RejectReason`](#rejectreason), in that order.

### `Status`

`none`, `preparing`, `settling`, `autoplay`, and `confirming` (the Wrapper's
stake confirm or its "Keep playing" check is open): the non-blocking statuses a
granted game with `toasts: "game"` shows.

### `STATUS_CODES`

Every [`Status`](#status) of the first release.

### `Toasts`

`"game"` or `"wrapper"`.

### `PlaySettings`

- `turbo`: the player's turbo switch.

## Messages from the game

The SDK sends these; you need them only to log or test. Every message carries
`schema` ([`CONTROLLER_SCHEMA`](#controller_schema)) and `type`.

### `GameMessage`

Any message a game sends: the types below, [`SoundMessage`](#soundmessage), and
[`SoundBlockedMessage`](#soundblockedmessage).

### `HelloMessage`

`type: "hello"`, with `presentations`, `statuses`, `capabilities`, and, with
`controls`, `controls`, a [`ControlsRequest`](#controlsrequest).

### `ControlsRequest`

- `toasts`: a [`Toasts`](#toasts).
- `sdk`: the [`SdkIdentity`](#sdkidentity) the SDK fills in.

### `SdkIdentity`

- `name`: the SDK's package name.
- `version`: its version.

### `ControlsAckMessage`

`type: "controlsAck"`: the SDK's acknowledgement of a granted answer.

### `StakeMessage`

`type: "stake"`, with `id` and `amount`.

### `StartMessage`

`type: "start"`, with `id` and `amount`.

### `CashoutMessage`

`type: "cashout"`, with `id`.

### `ActionMessage`

`type: "action"`, with `id`, `verb` (`"pick"`), and `args`, a [`Pick`](#pick).

### `Pick`

- `step`: the step's index.
- `option`: the option's index.

### `RevealedMessage`

`type: "revealed"`, with an optional `roundId` and, from a granted game, an
`id`.

### `AutoplayMessage`

`type: "autoplay"`, with `id`, `rounds`, and the optional `lossLimit`,
`winLimit`, and `stopOnWin`.

## Messages from the Wrapper

### `WrapperMessage`

Any message the Wrapper sends: the types below.

### `ControlsMessage`

`type: "controls"`, the answer to the `hello`: `granted`, and when granted
`toasts`, `mode`, `unit`, and `decimals`; always `sdk`, an
[`SdkAnswer`](#sdkanswer).

### `SdkAnswer`

- `status`: `"ok"`, `"deprecated"`, or `"blocked"`.
- `requiredFrom`: with `"deprecated"`, the UTC date it is blocked from.
- `advisory`: optional, an advisory id or a docs path.

### `MoneyMessage`

`type: "money"`, with the members of [`Money`](#money).

### `AutoplayPolicyMessage`

`type: "autoplayPolicy"`, with the members of
[`AutoplayPolicy`](#autoplaypolicy).

### `StatusMessage`

`type: "status"`, with `status`, a [`Status`](#status).

### `OkMessage`

`type: "ok"`, with the accepted command's `id`.

### `RejectMessage`

`type: "reject"`, with the refused command's `id` and `reason`, a
[`RejectReason`](#rejectreason).

### `SnapshotMessage`

`type: "snapshot"`, with `snapshot`.

### `LayoutMessage`

`type: "layout"`, with `insetBottom`.

### `SettingsMessage`

`type: "settings"`, with `turbo`.

### `SoundMessage`

`type: "sound"`, with `on`: from the Wrapper, whether your game may sound; from
your game, the player's press on its sound button.

### `SoundBlockedMessage`

`type: "sound"`, with `blocked`: from your game, with `sound` and no grant,
`true` when its audio stayed blocked after the Wrapper's `sound` said
`on: true`, `false` once it plays again. Never answered. The SDK sends it for
the `audio` that `connect` takes.

### `RoundsMessage`

`type: "rounds"`, with `depth`.

## `@intraverse/se-client-game-sdk-ts/testing`

A fake parent Wrapper for your unit tests ([testing](./testing.md)). Never
import it from production code.

### `createFakeWrapper`

`createFakeWrapper(options?: FakeWrapperOptions): FakeWrapper`

### `FakeWrapperOptions`

- `answer`: `"grant"` (default), `"refuse"`, or `"silent"` (a Wrapper older than
  the HUD: the SDK falls back once you advance the clock).
- `toasts`: the toasts mode it grants.
- `mode`: `"real"` or `"demo"` (default `"demo"`).
- `unit`: default `"EUR"`.
- `decimals`: default 2.
- `sdk`: the version gate's answer, an [`SdkAnswer`](#sdkanswer); default
  `{ status: "ok" }`.
- `origin`: the fake Wrapper's origin, given to your game as `parentOrigin`.

### `FakeWrapper`

- `connect(options)`: your game's `connect`, in a frame of this fake Wrapper.
- `received`: every message your game sent, in order.
- `last(type)`: the last message of `type` your game sent.
- `send(message)`: sends any Wrapper message; `schema` is added.
- `snapshot(snapshot)`, `money(money)`, `autoplayPolicy(policy)`,
  `status(status)`: send that message.
- `ok(id)`: accepts the command with `id`.
- `reject(id, reason)`: refuses it.
- `advance(ms)`: moves the manual clock on, running the SDK's timers that fall
  due.
- `console`: the SDK's console lines, `warn`, `error`, and `debug`.
