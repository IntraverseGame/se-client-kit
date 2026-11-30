---
"@intraverse/se-client-wrapper": patch
---

The verify page in the release artifact now authenticates a config round's
signed actions (check 10, items 1 to 4; #292): the actions' order, their chain
from the ready hash the page recomputes, each signature recovering to the
round's action key under the registry the signature check selected, and
`transcriptHash` equal to the last action's hash. It lists up to 100 actions and
authenticates up to 1000. A failure of one of these makes the round a mismatch
naming check 10. The rest of check 10 (the grammar, the path, the terms, the
closing rules, and the replay's agreement) is not built, so check 10 reads "not
checked" while these match: it does not change what a round reads today, the
page does not yet say the round's key signed the actions, and the played path
is still the verify API's own replay.
