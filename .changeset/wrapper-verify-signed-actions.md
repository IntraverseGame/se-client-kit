---
"@intraverse/se-client-wrapper": patch
---

The verify page in the release artifact now authenticates a config round's
signed actions (check 10, items 1 to 4; #292): the actions' order, their chain
from the ready hash the page recomputes, each signature recovering to the
round's action key under the registry the signature check selected, and
`transcriptHash` equal to the last action's hash. It lists up to 100 actions and
authenticates up to 1000. A failure of one of these makes the round a mismatch
naming check 10.
