---
"@intraverse/se-client-wrapper": minor
---

The Wrapper closes the session when the player leaves (W-103, #392). The lobby
control sends the close first and navigates by its own anchor when the close
answers or after 500 ms, whatever the answer is; a `pagehide` sends it too.
Every close is a `keepalive` fetch. A page restored from the back/forward cache
after a close shows the session-ended state and calls nothing. One close per
session. No error is shown for it, and a failed close is not retried when the
page is left. The size budget of the release output was raised by the human on
2026-12-16 from 316416 to 318464 bytes, and of the page gzip from 98304 to 99328 bytes, for
the session close (#392).
