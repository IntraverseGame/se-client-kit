---
"@intraverse/se-client-wrapper": patch
---

The HUD's balance no longer reads "Updating…" while a result's balance is on its
way (W-34): it shows the latest balance read, still, and assistive technology is
told it is updating. The figure beats slowly, like a heartbeat, in colour alone,
only while a round is in play; reduced motion stops the beat. The menu's "Recent
rounds" (W-100) is an accordion, closed whenever the menu opens, with the count
in its row and a list that scrolls within a bounded height when opened. For a
game whose bets overlap, the start control reads "Play" beside a result, not
"Play again", and a press of it within 80 ms of the last bet sent is dropped.
Every button shows the pointer cursor and sinks a little while it is pressed.
