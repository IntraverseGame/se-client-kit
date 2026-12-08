---
"@intraverse/se-client-wrapper": patch
---

The verify page in the release artifact has its designed look: a header and a
footer, a verdict card, a summary with a fingerprint of the round id, and the
checks as rows that open to show what was compared (a failing or unverified
check starts open, and print shows every one). What a check did not check, read, or
establish is shown even while its row is closed. It is light by default and dark on a
screen that asks for it, and always light on paper. It uses installed fonts and
text glyphs only, and keeps its policy and subresource integrity. The checks
and the verdicts are unchanged.
