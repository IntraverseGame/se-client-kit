---
"@intraverse/se-client-wrapper": patch
---

Fix places where the bar overflowed, and polish a few of its controls:

- The round line (an earlier round, or a round on a cover) no longer scrolls
  inside the bar. Where the bar is narrow, its copy and download controls show
  their icon alone, the verify link reads "Verify", and the return to player
  "RTP"; what assistive technology reads is unchanged.
- After a session ends, the rounds kept in this browser are listed on the
  session-ended card, not in the bar, so neither the bar nor the page scrolls.
- From 50rem to 62rem the row of controls fits beside a 15 px scroll bar: next
  to the Turbo switch the autoplay segment narrows to the 2.75rem target.
- The autoplay popover has a heading, the two limits side by side with the
  currency inside the field and "No limit" as the placeholder, every count in
  one row under "Rounds", and the stop conditions last.
- The autoplay segment wears the start control's fill and a loop icon.
- Under reduced motion the busy spinners keep turning, so a wait no longer
  looks frozen; other motion stays off.
- At 320 px wide, the page no longer scrolls sideways where the scroll bar
  takes space (Windows, Linux).
