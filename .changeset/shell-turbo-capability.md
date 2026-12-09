---
"@intraverse/se-client-shell": minor
---

The controller protocol gains the `turbo` capability (RFC-010, ADR-017): a
game's `hello` may declare `capabilities` from the closed list `"inset"` and
`"turbo"`, and the bridge then sends a game that declared `turbo` the player's
turbo setting, `{ schema: "se.controller/1", type: "settings", turbo }` (a
boolean), right after the `hello` (after the `snapshot` and the `layout` due
then) and again only on a change. New types `PlaySettings` and
`SettingsMessage` (also on the `./controller` entry); `WrapperMessage` gains the
`settings` message. The main entry gains the runtime value
`DEFAULT_PLAY_SETTINGS`, the frozen settings before the player changes any
(`{ turbo: false }`; not on the `./controller` entry), which the bridge sends
when `playSettings` is not given. `ControllerBridgeOptions` gains `playSettings`,
`ControllerBridge` gains `settings(playSettings)`, and an accepted `mountGame`
returns `settings`. A game without the capability is unaffected.
