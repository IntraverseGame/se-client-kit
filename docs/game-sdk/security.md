# Security: what we enforce, what you must do

The Wrapper treats every game as untrusted code. Every rule below holds whatever
your game sends and whatever SDK version it claims; the SDK only makes the
honest path easy. Know these rules: they decide what your HUD can and cannot do.

## What the Wrapper enforces

| Threat                                       | What the Wrapper does                                                                                                                                                                                     |
| -------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bets the player did not make (a script loop) | **One start per press.** A start needs a real press of the player in your frame, and the Wrapper uses that press up; one start in flight; a minimum gap of at least 500 ms between starts.                |
| A stake swap (show 1.00, bet 100.00)         | `start` must name the armed stake. **A stake above the last one the player bet with needs the player's confirm** in the Wrapper's own dialog. The Wrapper's chip always shows the armed stake.            |
| Learning the balance                         | **No balance is ever sent.** A start above it is refused only after it used the player's press. The Wrapper's menu shows the true balance.                                                                |
| Swallowing a cash-out                        | The Wrapper's menu has "Cash out" while a cash-out is open, even after it closed your game.                                                                                                               |
| Lying about a result                         | The receipt, its check state, and the verification link are the Wrapper's, over your frame. A result is checked before your game is told it.                                                              |
| Spoofing the Wrapper's own interface         | No message carries text from your game to the Wrapper, and no message names a URL; statuses and reasons are closed lists. The Wrapper's menu, chip, badge, covers, and dialogs sit outside your frame.    |
| Picks and cash-outs by script                | A granted game's pick and cash-out need a recent press too (read, not used up).                                                                                                                           |
| Forged or flooding messages                  | Only your frame's window, at your origin, with exact message shapes. At most 20 messages a second and 8 pending commands; after 5 s of sustained flooding the Wrapper closes your game as not compatible. |
| Forged messages to your game                 | The SDK accepts messages only from the parent window at the `parentOrigin` its URL names, and posts only there.                                                                                           |
| An SDK version with a known flaw             | The version gate blocks it ([compatibility](./compatibility.md)). It is a hygiene control, not security: a game declares its own version.                                                                 |

## What you must do

- **Start from the player's press.** Call `start`, `cashOut`, `pick`, and
  `autoplay` from your click, tap, or key handler. Never call them from a timer,
  an animation loop, or on your own initiative: they are refused, and a game
  that tries is not certified.
- **One press, one bet.** Expect one start per press. Do not arm a higher stake
  and start in the same handler to skip the confirm: the Wrapper asks the player
  anyway.
- **Never show a balance**, and never imply you know one.
- **Show only the Wrapper's amounts**, as `formatted`; compute none from
  `value`.
- **Never imitate the Wrapper's interface**: its receipt, menu, chip, badge,
  covers, or dialogs. Your art must not look like them.
- **Play without the grant** ([fallback](./fallback.md)), and hide your HUD on
  `grantWithdrawn`.
- **Keep your page clean.** Serve it from your own origin with a Content
  Security Policy, load no third-party script at run time, and keep the SDK up
  to date.
