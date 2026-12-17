---
"@intraverse/se-client-game-sdk-ts": minor
---

The first release of the game SDK: the `se.controller/1` protocol's types
(moved from the shell's former `./controller` entry), `connect` with the
parent-origin rule, the fallback in tiers, and the HUD grant in two phases;
the commands `setStake`, `start`, `cashOut`, `pick`, `revealed`, and
`autoplay`, which reject with a typed `ControllerError` whose `docs` link is
pinned to the release's tag; `setSound`; typed events through `on`; and
`/testing`, a fake parent Wrapper for unit tests. `statuses` defaults to all
seven, `controls` brings `reveal` with it, and a frame with no valid parent
origin warns once.
