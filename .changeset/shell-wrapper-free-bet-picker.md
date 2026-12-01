---
"@intraverse/se-client-shell": minor
"@intraverse/se-client-wrapper": patch
---

The shell gives `PlaySession.grants()`: the player's usable free-bet grants, the
Play API's `listGrants` (every page, see the paging entry of the same release),
validated strictly (the document's
fields exactly; a grant that is not valid refuses the whole list) and returned
as `FreeBetGrant[]` in the server's order, with the stake as strings (its
display-only `normalized` is dropped). A read that fails, an invalid answer, and
a session that ended or changed give `[]`; anything else rejects, and the
Wrapper treats a rejection as no grants.

The Wrapper offers a free bet: a "Free bet" switch in the control bar, beside
the bet, appears only while the player has a usable grant. On, the bet is fixed
to the grant's stake and the bar reads "Free bet · n left"; the start carries
the grant's id. With two or more grants the first listed is chosen and a small
select follows the switch. The grants are read when the session is wired, once
after each round ends, and after a refused free-bet start (never polled), which
shows "This free bet can no longer be used." Turning the switch on disables the
autoplay segment: autoplay stays paid from the balance. A failed read shows
nothing.
