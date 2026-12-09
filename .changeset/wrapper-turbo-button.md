---
"@intraverse/se-client-wrapper": minor
---

The control bar offers a Turbo toggle button (`aria-pressed`) to a game that
declared the `turbo` capability (RFC-010), and sends each change to the game as
`settings`. It is a bolt in the bar's neutral colours, deep green with a filled
bolt when pressed, with the word "Turbo" (and "on" while pressed) from 66rem.
The setting is kept in memory only, starts off on every page, is
hidden once the game is found incompatible, and never changes a round, a check,
or autoplay's interval.
