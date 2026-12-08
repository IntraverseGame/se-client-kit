// A book mode's cost and the stake a start of it must reserve (W-84): plain
// values, nothing secret.

const MAX_UINT128 = 2n ** 128n - 1n;
// A mode's cost in base bets: a whole number or a reduced fraction, bounded.
const COST = /^([1-9][0-9]{0,99})(?:\/([1-9][0-9]{0,99}))?$/u;
const DECIMAL = /^(?:0|[1-9][0-9]{0,39})$/u;

/**
 * A book mode's cost in base bets (`"2"`, `"3/2"`), by the round's verified
 * `config.packageHash` and its mode (`config.model`), or `undefined` when the
 * host does not know it: then no start is signed (W-84).
 */
export type ModeCost = (game: {
  readonly packageHash: string;
  readonly mode: string;
}) => string | undefined;

/**
 * The cost when the host gives no lookup: 1, the base mode's. The Wrapper's
 * first version plays only the game's one mode, its base mode (W-50), whose
 * cost is one base bet; a priced mode needs a lookup.
 */
// shortcut: relies on W-50's one-mode scope; a priced (Stake) mode needs the backend to publish its cost first.
export const BASE_MODE_COST: ModeCost = () => "1";

/**
 * The stake a start of `bet` base units must reserve: `bet` times `cost`,
 * exactly (W-84). `undefined` for a malformed bet or cost, a product that is
 * not a whole number of base units, or one outside `uint128`.
 */
export const expectedStake = (
  bet: string,
  cost: string,
): bigint | undefined => {
  const parts = COST.exec(cost);
  if (!DECIMAL.test(bet) || parts?.[1] === undefined) return undefined;
  const product = BigInt(bet) * BigInt(parts[1]);
  const divisor = BigInt(parts[2] ?? "1");
  if (product % divisor !== 0n) return undefined;
  const stake = product / divisor;
  return stake <= MAX_UINT128 ? stake : undefined;
};
