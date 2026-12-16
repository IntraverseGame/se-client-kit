---
"@intraverse/se-client-wrapper": minor
---

While a game that declared the `reveal` capability plays a result's reveal, the
control bar holds that result: it reads "Revealing", shows no result, payout, or
balance, and keeps its next bet in place but busy (open for a game with
`overlap`; a run's stop still works); a run of autoplay waits. The result shows
when the game says `revealed` for its round (or with no round, for every held
round), or after that round's 10 s deadline. Rounds in flight together are held
at once, each released on its own, an overlapping round's released result
included. For such a game the bar shows no book round's result from the start's
answer: it waits for the Snapshot the game is sent. The focus the player's own
action called for moves to the result heading when the reveal ends. A blocking
state still shows at once, and no check or amount waits on the game.
