---
"@intraverse/se-client-wrapper": patch
---

Give the control bar more room and clearer controls. The bet stepper is taller,
so its "Bet" label, amount, and rail no longer touch its edges, and Min and Max
are real buttons of the same height with the control colours and a hover state.
The Turbo control is now a switch (`role="switch"`, `aria-checked`) that uses the
free-bet switch's track: on, the thumb moves along a filled track; off, the
track is ringed so it stays visible. The word "on" is gone. The fairness chip's
label is centred, with even padding.

The start control and the receipt's "Verify this round" are paper-white with
dark text, and mint now means only a checked proof or a win: the switches, the
bet rail, and the focus ring no longer use it. Labels are in sentence case
without letter-spacing, and text uses two weights only, so the bar looks the
same on macOS and Windows. A win's amount is the bar's one large figure.

The menu is a list of sections divided by lines, its links and wallet entry
borderless rows. A book round's return to player stays in the bar, as small
secondary text under the status row, at idle and after a result; only a book game with a
return to player has that row, so other games keep the slimmer bar.
The round receipt shows its checks with a tick or a ring, the seed parts as
labelled values, and its actions with glyphs: "Verify this round" first, then
Copy round ID, which says "Round ID copied" or "Round ID not copied" after a
click and announces it. The receipt is never cut off: it takes the room above
its button, and its actions stay in view while its checks scroll. An alert now
sits above the bar as a compact box, its words in one column and its controls
beside them, instead of scrolling inside the status slot; the bar keeps its
height. A low balance reads "Balance too low" and offers the deposit.

The bar keeps one composition in every state: while a round is in play the bet
stepper stays in place, locked on the round's stake, and Place bet stays,
disabled and busy, so nothing moves or leaves a hole. The status line is the
heading with the multiplier or payout beside it, one row on narrow screens, and
at idle it no longer says "Place your bet" beside Place bet. No text in the bar
is cut short: what the status says more of ("Your bet was returned.", a time
limit, a wait, a slow answer) shows in full on a note line above the bar, and
the lines that only repeated the bar are gone. "Resolving" now reads "Settling
the result", and screen readers read the "Make your pick" prompt. The round
receipt has a slot of its own, so it never moves with the text. The bar is one
line from 992 pixels wide, so a 1024-pixel frame gets it too; Min and Max show
where that line has room. The coloured line along the bar's top edge and the
alert's thick left stripe are gone. A session that ended shows its message and
the way back to the lobby on one card, and the bar keeps only the menu. In
Windows' high-contrast mode the switches now show whether they are on.

The verify page in the release artifact leads with its verdict: a larger mark
and an outlined card, and a round where an applicable check did not run says so
in its headline, with a warning mark instead of the tick. Checks that do not
apply to a round say so, each check opens with one plain sentence before its
fields, and an openable row has a clear chevron. Each comparison's badge sits
at the end of its row, Copy says "Copied" or "Not copied" after a click, and the
header's "open source" links to the kit's public repository in a new tab,
without a referrer.

The Wrapper, the verify page, and the signing page share one set of design
tokens (a type, space, and radius scale and one palette), so their controls,
badges, and cards have the same measures.
