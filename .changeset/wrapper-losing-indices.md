---
"@intraverse/se-client-wrapper": patch
---

The Wrapper accepts a Snapshot whose played steps carry `losingIndices`, every
loser of the step. A Wrapper without this release refuses such a Snapshot, so
it must reach an environment before the backend serves the member. The game's
copy of the Snapshot does not carry the member yet.
