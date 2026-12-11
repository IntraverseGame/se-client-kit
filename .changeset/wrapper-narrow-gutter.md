---
"@intraverse/se-client-wrapper": patch
---

Stop the Wrapper's page from scrolling sideways in a 320-pixel box where the
browser draws classic scroll bars (Linux and Windows). The page keeps a gutter
for the scroll bar, so its content is narrower than the box; the page's
20rem minimum width now applies only to a viewport narrower than 20rem.
