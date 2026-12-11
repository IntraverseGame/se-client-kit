---
"@intraverse/se-client-wrapper": patch
---

Show the wide Turbo switch, with its "Turbo" label, from 51rem instead of
50rem. Where the browser draws classic scroll bars (Linux and Windows), the
page keeps a gutter for the scroll bar, so at 50rem a book game's bar with the
autoplay segment and the wide switch ran past its edge. Under 51rem the switch
is the 2.75rem square, as it already was under 50rem.
