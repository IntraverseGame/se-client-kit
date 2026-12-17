# ADR-022 — Amounts to a granted game, in part reversing W-38's "no amount"

- Status: proposed (decisions 11 and 12 of
  [RFC-013](../rfcs/active/RFC-013-game-owned-hud-and-the-game-sdk.md), taken by
  the human on 2026-12-17; its decisions 3 and 4 from RFC-013's section B rules
  and decision 50, and its decision 5 from decision 92, chosen under the human's
  delegation on 2026-12-17, to be confirmed in review; not yet accepted)
- Date: 2026-12-17
- Relates to:
  [W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md) (the
  Snapshot allow-list and "nothing else of the session"), whose rule it narrows
  for granted games only;
  [ADR-014](./ADR-014-controller-capabilities-and-layout.md);
  [ADR-023](./ADR-023-the-hud-grant-in-the-redeem-answer.md) (proposed, the
  grant)

## Context

W-38 sends a game the allow-listed copy of each Snapshot and nothing else of the
session, and the copy carries no amount. A game that draws its own HUD (RFC-013)
must show the balance, the stake ladder, the armed stake, the payout, and the
banked amount of a cash-out. Studios are third parties, treated as hostile
(RFC-013 decision 1), so every amount sent is data a third-party origin learns.
Once games ship code that reads these values, taking them away breaks those
games.

## Decision

1. Only to a game whose accepted `hello` declared `controls` and whose
   `controls` answer was granted (ADR-023), the Wrapper sends a `money` message
   with exactly five values: `balance`, `stakes` (the allowed ladder, from the
   source W-31's stepper uses), `armed`, `payout`, and `banked` (the Snapshot's
   `bankedAmount`). Every other game keeps W-38's rule unchanged.
2. Each amount is `{ value, formatted }`: `value` base units as a decimal string
   (in the `unit` and `decimals` of the `controls` answer), `formatted` the
   Wrapper's own text. Never a JavaScript `number`.
3. Nothing else of the session is added but decision 5: no key, token,
   signature, commitment, header, player id, grant id, or free-bet detail.
4. The values are sent only to D after an accepted `hello`, after `controls`,
   and on each change, never twice with the same values.
5. Beside `money`, a granted game gets one more piece of session data, which is
   not an amount: `autoplayPolicy` (RFC-013 decision 92), the session policy's
   round `counts` (whole numbers, never money), or `null` when autoplay is off
   in this session, and its `requireLossLimit`; sent when the grant takes
   effect, right after `money`, from the latest validated Snapshot (or after the
   first validated one when there is none yet), and again only on a change, with
   exactly the values the shell enforces (W-61). It carries no amount and no
   `minIntervalMs`.

## Alternatives considered

- Only `formatted` text: the game could not compare or order stakes without
  parsing text in every locale.
- Only base units: every studio would format money its own way, and disagree
  with the Wrapper's menu and receipt.
- Numbers: lose precision and invite arithmetic on money.
- No amounts, the HUD showing only the Wrapper's text through a slot: the
  Wrapper cannot paint into a cross-origin frame.

## Consequences / tradeoffs

- A granted studio learns the player's balance and stakes for the session; the
  backend's approval of each game is what makes that acceptable. Sending no
  `balance` is proposed under RFC-013's "Challenged in review (2026-12-17)";
  this decision stands until the human confirms.
- The game can show any amount it likes; the menu's true balance and the receipt
  are the player's checks.
- A later value needs a spec change; removing one needs `se.controller/2`.

## References

- [RFC-013](../rfcs/active/RFC-013-game-owned-hud-and-the-game-sdk.md), sections
  A and B
- [W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md)
