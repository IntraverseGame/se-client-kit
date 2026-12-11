---
"@intraverse/se-client-wrapper": patch
---

The wallet's consent flow has its designed look (#256). The signing page has a
header naming it as a SuperEngine page, a spinner or glyph for each state,
wallet rows that mark the picked wallet, and a short fade between states. The
consent dialog is restyled with a short arrival, "Not now" now comes before
"Open the signing window", and the menu's wallet entry is restyled. Under
reduced motion only the busy spinners turn. No protocol, state, or notice
changes.
