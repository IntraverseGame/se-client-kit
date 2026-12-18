---
"@intraverse/se-client-shell": minor
---

Remove the type-only `@intraverse/se-client-shell/controller` entry: the
`se.controller/1` message types now come from the game SDK,
`@intraverse/se-client-game-sdk-ts`, and the shell's declarations carry them
inlined. Import them from the SDK instead.

The game bridge now takes a required `clock`, counts every message from the
frame of a granted game against a rate bound (20 a second; 5 s of flooding closes it as not
compatible), and adds the game-owned HUD: `hud` (`HudOptions`, `HudState`, an
`ActivationPort`, with `createDomActivation` for a browser) grants a game that
asks for `controls` in two phases and checks each command it sends; `money`,
`autoplayPolicy`, `status`, and `withdrawGrant` are new bridge methods; and
`gameSdk` gates the SDK version a game names (`PROTOCOL_FLOORS`,
`GameSdkPolicy`, `onBlocked`, and the bridge state `blocked`): a game below
the compiled floor plays ungranted under the bar, and only a block by the
policy covers it. A granted game gets one start in flight, a "Keep playing"
check (`HudOptions.keepPlaying`) after `KEEP_PLAYING_STARTS` starts since the
player's last press in the Wrapper, the raise confirm before the balance
check, and `cancelled` with no dialog for `CANCEL_HOLD_MS` after a Cancel;
each of its picks consumes the player's press. A withdrawal closes the
bridge and calls `onGrant("withdrawn", toasts, why)` (`WithdrawalReason`) so
the Wrapper reloads the frame ungranted; `onRefused` reports each refusal's
reason. `createDomActivation` grants only where the permissions policy allows
a consumer, waits for a tap's `click` (`TOUCH_CLICK_WAIT_MS`), and counts the
Wrapper's presses (`ActivationPort.presses`). The `sound` capability is new
too: `audible`, `onSound`, and `bridge.sound`. Autoplay runs config (`steps`)
rounds with the player's strategy only where the session's new
`stepsAutoplay` option is on (`autoplayPolicyOf(snapshot, stepsAutoplay)`); it
is off by default, as before.
