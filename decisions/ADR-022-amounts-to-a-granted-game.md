# ADR-022 — Amounts to a granted game, in part reversing W-38's "no amount"

- Status: accepted (by the human, 2026-12-17, with
  [RFC-013](../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md);
  decisions 11 and 12 the human's, decisions 3 and 4 from RFC-013's section B
  rules and decision 50, and decision 5 from decision 92, confirmed by the human
  on 2026-12-17; amended by RFC-013 decision 103, the human's: no `balance`
  reaches the game, and by decisions 104 and 119)
- Date: 2026-12-17
- Relates to:
  [W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md) (the
  Snapshot allow-list and "nothing else of the session"), whose rule it narrows
  for granted games only; [W-107](../specs/wrapper/the-game-owned-hud.md), which
  holds it; [ADR-014](./ADR-014-controller-capabilities-and-layout.md);
  [ADR-023](./ADR-023-the-hud-grant-in-the-redeem-answer.md) (the grant)

## Context

W-38 sends a game the allow-listed copy of each Snapshot and nothing else of the
session, and the copy carries no amount. A game that draws its own HUD (RFC-013)
must show the stake ladder, the armed stake, the payout, and the banked amount
of a cash-out. Studios are third parties, treated as hostile (RFC-013 decision
1), so every amount sent is data a third-party origin learns. Once games ship
code that reads these values, taking them away breaks those games.

## Decision

1. Only to a game whose grant took effect (its accepted `hello` declared
   `controls`, its `controls` answer was granted, and the Wrapper accepted its
   `controlsAck`; ADR-023), the Wrapper sends a `money` message with exactly
   four values: `stakes` (the allowed ladder, from the source W-31's stepper
   uses, **not capped by the balance**), `armed`, `payout`, and `banked` (the
   Snapshot's `bankedAmount`). **No balance** (RFC-013 decision 103): the menu
   shows the true balance, and a start above it is answered `insufficient`.
   Every other game keeps W-38's rule unchanged.
2. Each amount is `{ value, formatted }`: `value` base units as a decimal string
   (in the `unit` and `decimals` of the `controls` answer), `formatted` the
   Wrapper's own text. Never a JavaScript `number`.
3. Nothing else of the session is added but decision 5: no balance, key, token,
   signature, commitment, header, player id, grant id, free-bet detail, or
   autoplay strategy.
4. The values are sent only to D, after `controls` and the accepted
   `controlsAck`, and on each change, never twice with the same values.
5. Beside `money`, a granted game gets one more piece of session data, which is
   not an amount: `autoplayPolicy` (RFC-013 decision 92), the session policy's
   round `counts` (whole numbers, never money), or `null` when autoplay is off
   in this session (the policy off, or a free bet armed in the menu), and its
   `requireLossLimit`; for a book or a steps game alike (decision 119, with
   [ADR-027](./ADR-027-autoplay-of-config-rounds.md)); sent when the grant takes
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
- The balance too (RFC-013 decision 11 as first taken), or a ladder capped to
  it: the balance would reach a third-party origin for the whole session, and a
  capped ladder bounds it to one step anyway. Replaced by the human (decision
  103).

## Consequences / tradeoffs

- A granted studio learns the player's stakes, payout, and banked amount for the
  session, never the balance; the backend's approval of each game is what makes
  that acceptable.
- The game can show any amount it likes; the menu's true balance, the
  armed-stake chip, and the receipt are the player's checks (W-108).
- A game cannot grey out stakes above the balance; it learns of one from an
  `insufficient` reject.
- A later value needs a spec change; removing one needs `se.controller/2`.

## References

- [RFC-013](../rfcs/archived/RFC-013-game-owned-hud-and-the-game-sdk.md),
  sections A and B, decisions 103 and 119
- [W-38](../specs/wrapper/the-game-iframe-and-the-controller-boundary.md),
  [W-107](../specs/wrapper/the-game-owned-hud.md)
