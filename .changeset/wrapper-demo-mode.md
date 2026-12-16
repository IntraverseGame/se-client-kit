---
"@intraverse/se-client-wrapper": minor
---

A demo session (a Snapshot whose `context.mode` is `"demo"`) shows a "Demo ·
play money" badge in the control bar's balance slot, in every state, as text.
`INSUFFICIENT_FUNDS` reads "Lower your bet." there, and no deposit control is
offered in a demo session; the lobby is unchanged. The Wrapper reads the new
optional `demoSigner` of the environment configuration for the signer and the
demo domain of a demo round, set by the shell.
