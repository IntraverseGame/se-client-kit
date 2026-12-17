// What a game granted the HUD learns of the session (W-107, ADR-022): amounts,
// never a JavaScript `number`, and no balance; and the session's autoplay
// counts.

/**
 * An amount, exactly these two fields. `value` is base units as a decimal
 * string (`^(0|[1-9][0-9]{0,29})$`) in the `unit` and `decimals` of the
 * `controls` answer; `formatted` is the Wrapper's own text for it, 1 to 64
 * characters. Show `formatted`; compare and order with `BigInt(value)`; never
 * compute an amount to show from `value`.
 */
export type Amount = {
  readonly value: string;
  readonly formatted: string;
};

/**
 * The money a granted game is sent: the stake ladder, the armed stake, the open
 * round's payout, and the banked amount of a cash-out. No balance: a start
 * above it is refused `insufficient`, and the Wrapper's menu shows it.
 */
export type Money = {
  /** The stakes the game may arm, ascending, never capped by the balance. */
  readonly stakes: readonly Amount[];
  /** The armed stake: the session's default until the game arms one. */
  readonly armed: Amount | null;
  /** The round's payout, once the Snapshot carries one. */
  readonly payout: Amount | null;
  /** The banked amount of the open round. */
  readonly banked: Amount | null;
};

/**
 * The session's autoplay policy as a granted game hears it: the round counts an
 * `autoplay` request may name (whole numbers, ascending, never money), or
 * `null` when autoplay is off in this session (the policy off, or a free bet
 * armed in the Wrapper's menu); and whether a run needs a loss limit (`false`
 * with `null`).
 */
export type AutoplayPolicy = {
  readonly counts: readonly number[] | null;
  readonly requireLossLimit: boolean;
};
