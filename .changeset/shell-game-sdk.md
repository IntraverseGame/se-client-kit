---
"@intraverse/se-client-shell": major
---

Remove the type-only `@intraverse/se-client-shell/controller` entry: the
`se.controller/1` message types now come from the game SDK,
`@intraverse/se-client-game-sdk-ts`, and the shell's declarations carry them
inlined. Import them from the SDK instead.

The game bridge now takes a required `clock`, counts every message from the
frame against a rate bound (20 a second; 5 s of flooding closes it as not
compatible), and adds the game-owned HUD: `hud` (`HudOptions`, `HudState`, an
`ActivationPort`, with `createDomActivation` for a browser) grants a game that
asks for `controls` in two phases and checks each command it sends; `money`,
`autoplayPolicy`, `status`, and `withdrawGrant` are new bridge methods; and
`gameSdk` gates the SDK version a game names (`PROTOCOL_FLOORS`,
`GameSdkPolicy`, `onBlocked`, and the bridge state `blocked`). The `sound`
capability is new too: `audible`, `onSound`, and `bridge.sound`.
