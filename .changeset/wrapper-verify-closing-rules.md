---
"@intraverse/se-client-wrapper": patch
---

The verify page in the release artifact now checks the closing rules that the
verify API document states, as item 8 of check 10 (#292): no signed action
follows a losing pick, a last pick, or a cash-out, and a cancel is the only
action of its round. Which pick lost is read from the losing options the page
recomputed (check 7) over the signed path, so item 8 is "not checked" when the
earlier items do not match or no losing options were derived; a violation makes
check 10, and the round, a mismatch that names the action. Item 8 replaces the
earlier line "this page does not check the closing rules yet". The page still
says that it did not check that the list of signed actions is complete, or any
other closing rule.
A round of more than one step whose check 10 matches reads "not recomputable"
for its payout and status until #290, which the steps payout entry of the same
release builds.
