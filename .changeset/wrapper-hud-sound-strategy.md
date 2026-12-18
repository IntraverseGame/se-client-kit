---
"@intraverse/se-client-wrapper": minor
---

A game the redeem answer grants the HUD (`controls`) draws its own controls:
the bar's controls give way to a thin band of the Wrapper's along the stage's
bottom (its height sent in `layout`) holding the menu, the armed-stake and
balance chips, the demo badge, and the receipt; every cover stays the
Wrapper's, with the confirm of a raised stake, "Keep playing at …?", and the
autoplay dialog a game's request opens. The environment configuration's
optional `gameSdk` sets the game SDK version gate; a blocked game is covered
with "This game needs an update.". A game that declares `sound` gets a Sound
switch in the menu, or a notice where its audio cannot play. Autoplay is
offered for steps games too, with the player's strategy (the option at each
step and when to cash out), and every run may "Stop on any win". The game
frame is allowed `autoplay`, and the operator's frame should allow `autoplay`,
`payment`, and `web-share`, each naming the Wrapper's origin.
