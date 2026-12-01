---
"@intraverse/se-client-wrapper": patch
---

The verify page in the release artifact now reads the signed actions of a config
round for the path they play (check 10, items 5 to 7 and 9; #292), as well as
authenticating them. Each action's text must be the canonical `pick row <r> tile
<o>`, `cash out`, or `cancel` for its kind and path (a text outside that
grammar leaves the check "not checked", never a mismatch); the path is the node
ids survived and then the node picked; each pick is a node of the game's terms
reachable from the one before, with a tile below its options; and the verify
API's replay must play the same steps. Check 7 now derives the losing options
over the signed path when these match, and a Coin Flip's pick is the signed
move's tile, not the replay's.

A round now reads "matches" only when check 10 matches too, and says that the
round's key signed the actions (never that the player did) and that the
list's completeness and the closing rules were not checked (the closing rules
wait for the backend's published text). An ended round whose signed actions
were not checked in full (no signed action, a text outside the grammar, no
replay in the answer, more than 1000 actions) is no longer shown as matching: it
reads "not recomputable", with its own reason, before the payout reason. A
round of another shape whose check 10 matches reads "not recomputable" for its
payout and status until #290 (the steps payout entry of the same release builds
it), and now says its played path is the round's signed path.
The actions are listed with the path they play (up to 100 rows each).
