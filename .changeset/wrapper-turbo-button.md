---
"@intraverse/se-client-wrapper": minor
---

The control bar offers a Turbo toggle button (`aria-pressed`) to a game that
declared the `turbo` capability (RFC-010), and sends each change to the game as
`settings`. The setting is kept in memory only, starts off on every page, is
hidden once the game is found incompatible, and never changes a round, a check,
or autoplay's interval.
