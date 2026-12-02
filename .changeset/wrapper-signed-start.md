---
"@intraverse/se-client-wrapper": minor
---

The Wrapper shows the signed start of a book round (W-77, W-81, RFC-008). The
round receipt's popover gains a "Signed start" section: the client seed in full
and whether it is the player's or generated, the slot and whether it came from
the player's device or the engine's fallback (with the "not independent"
indicator under a quorum of 1), whether the engine's receipt was checked, and
the backend's refusal of the start with its code and detail as data. A round
with no signed start shows its details as before. A round that signed no start
now names why: "This round's signed start could not be checked.", "The start
did not arrive in time.", or "Could not verify the chain"; these words are
provisional until reviewed. In a book game the menu has "My seed": a field for
64 hex digits (`0x` optional, any case) with "Set seed" and "Clear seed", which
sets the player's client seed for the next book round only and reads empty once
a signed start has used it.
