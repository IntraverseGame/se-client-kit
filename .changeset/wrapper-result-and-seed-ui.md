---
"@intraverse/se-client-wrapper": patch
---

Show a finished round's result as its served payout alone, coloured by outcome:
"+" and green for a win, yellow for part of the bet returned, red at zero, and
neutral when the bet or the payout is not known, with no visible win/loss words
(the outcome keeps its icon and accessible text; reduced motion disables the
result animation). The reference game shows its multiplier, not a money amount.
Make book RTP quieter, keep the round ID inside the receipt and its accessible
name rather than on the button, and group the seed editor's actions with
readable guidance and errors in the menu.
