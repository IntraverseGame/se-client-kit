---
"@intraverse/se-client-shell": minor
---

The controller protocol gains the `reveal` capability (ADR-019): a game's
`hello` may declare `"reveal"` beside `"inset"`, `"turbo"`, and `"overlap"`, and
such a game may send `{ schema: "se.controller/1", type: "revealed", roundId? }`
once its reveal of a result is done. `roundId` is optional: with it, that
round's hold ends; without it, every held round's does. The bridge begins a
reveal when it sends a `reveal` game a `won`, `lost`, or `canceled` Snapshot
(once per round, never for the Snapshot that answers the `hello`). Several
rounds may be held at once (a game with `overlap`), each to its own 10 s
deadline on the session's clock (`REVEAL_HOLD_CAP_MS`, on the main entry); a
hold also ends at the bridge's close, and, for a game without `overlap`, on a
Snapshot of another round. `ControllerBridgeOptions` gains `onRevealing` and
`onRevealed`; `GameMountOptions` gains `onReveal`, told the held rounds (a list,
empty when none) before the read that carries the result. A run of autoplay
sends its next start only after the reveal of its own round ends, waiting for a
reveal that has not begun yet (at most the deadline). New type
`RevealedMessage` (also on the `./controller` entry); `GameMessage` gains it. A
game without the capability is unaffected.
