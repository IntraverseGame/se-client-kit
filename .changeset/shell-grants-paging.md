---
"@intraverse/se-client-shell": patch
"@intraverse/se-client-wrapper": patch
---

`PlaySession.grants()` reads every page of the player's usable free-bet grants,
not the first only: it asks for 100 grants a page and follows `nextPageToken`,
up to 10 pages (1000 grants, the soonest to expire first), so a player with more
than a page of grants is offered all of them in the Wrapper's picker. A grant id
seen on two pages is kept once. A failed first page still gives `[]`; a failed
later page ends the read and keeps the pages already read. The page token is
opaque, passed on as the server gave it, and never logged.
