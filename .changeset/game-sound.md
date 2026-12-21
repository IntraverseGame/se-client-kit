---
"@intraverse/se-client-shell": minor
"@intraverse/se-client-wrapper": minor
---

The `sound` capability of `se.controller/1` (ADR-020): `{ type: "sound", on }`
in both directions. The shell's bridge sends a game that declared it whether it
may sound now (`soundEnabled`, `sound`), and hands the game's own button's
request to the Wrapper (`onSoundRequest`), which answers it (`answerSound`).
The Wrapper's menu gains a Sound switch right after "This session", on at every
page load and kept in memory only; the game may sound while it is on and the
page is visible, and the game frame gets `allow="autoplay"`. Games without the
capability are unchanged.

The Wrapper's uncompressed release limit rises by 1 KiB; the gzip limit is unchanged.
