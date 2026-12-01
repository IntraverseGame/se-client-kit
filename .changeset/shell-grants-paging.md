---
"@intraverse/se-client-shell": patch
"@intraverse/se-client-wrapper": patch
---

`PlaySession.grants()` reads every page of the player's usable free-bet grants,
not the first only: it asks for 100 grants a page and follows `nextPageToken`,
up to 10 pages (1000 grants, the soonest to expire first), so a player with more
than a page of grants is offered all of them in the Wrapper's picker. A grant id
seen on two pages is kept once. A first page that fails (no response, a Play API
problem, a body that is not a valid grant list) still gives `[]`; a later page
that fails the same way ends the read and keeps the pages already read. A
session that ends or changes during the read gives `[]` from
`PlaySession.grants()` and sends no further page (`createSnapshotReader` takes
an optional `stop` predicate for it). The
page token is opaque, passed on as the server gave it, and never logged.
