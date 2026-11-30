---
"@intraverse/se-client-wrapper": patch
---

The session-ended screen of a session that was open now says that a round still in play ends by its rules
and that its result reaches the player's balance. It names no round and shows
no id or link; the Wrapper still keeps nothing across a reload.

It does not cover a reload: a reload is a launch with no code and shows the
relaunch line without it; the later view of the earlier session's round covers
that.
