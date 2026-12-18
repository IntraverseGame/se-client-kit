// What a granted game is sent of the session (W-107, ADR-022): `money` (the
// ladder, the armed stake, the payout, and the banked amount; never a balance,
// never a JavaScript `number`), the session's `autoplayPolicy`, and `status`.
// Each is checked against its closed shape before it is sent, so a value the
// Wrapper gets wrong is never sent, and each is sent only on a change.

import {
  type Amount,
  type AutoplayPolicyMessage,
  CONTROLLER_SCHEMA,
  type GameAutoplayPolicy,
  type Money,
  type MoneyMessage,
  type Status,
  type StatusMessage,
} from "./controller-protocol.ts";
import type { Every } from "./controller-vocabulary.ts";
import { freeze } from "./freeze.ts";
import { AMOUNT_VALUE } from "./game-message-hud.ts";

/** The first release's status codes (W-107): no other is ever sent. */
const STATUS_CODE_LIST = [
  "none",
  "preparing",
  "settling",
  "autoplay",
  "confirming",
] as const satisfies readonly Status[];

const STATUS_CODES: ReadonlySet<string> = new Set<
  Every<Status, typeof STATUS_CODE_LIST>
>(STATUS_CODE_LIST);

const amountOf = (value: Amount | null): Amount | null | undefined => {
  if (value === null) return null;
  const { formatted } = value;
  if (
    typeof value.value !== "string" ||
    !AMOUNT_VALUE.test(value.value) ||
    typeof formatted !== "string" ||
    formatted.length === 0 ||
    formatted.length > 64
  ) {
    return undefined;
  }
  return freeze({ value: value.value, formatted });
};

/**
 * The `money` message for these values, or `undefined` when one breaks W-107:
 * each amount `{ value, formatted }`, `stakes` non-empty and strictly
 * ascending.
 */
export const moneyMessageOf = (money: Money): MoneyMessage | undefined => {
  const stakes: Amount[] = [];
  for (const stake of money.stakes) {
    const amount = amountOf(stake);
    if (!amount) return undefined;
    const last = stakes.at(-1);
    if (last !== undefined && BigInt(last.value) >= BigInt(amount.value)) {
      return undefined;
    }
    stakes.push(amount);
  }
  const armed = amountOf(money.armed);
  const payout = amountOf(money.payout);
  const banked = amountOf(money.banked);
  if (
    stakes.length === 0 ||
    armed === undefined ||
    payout === undefined ||
    banked === undefined
  ) {
    return undefined;
  }
  return freeze({
    schema: CONTROLLER_SCHEMA,
    type: "money",
    stakes: freeze(stakes),
    armed,
    payout,
    banked,
  });
};

/**
 * The `autoplayPolicy` message, or `undefined` when it breaks W-107: `counts`
 * whole numbers from 1, strictly ascending, or `null` with `requireLossLimit`
 * `false`.
 */
export const policyMessageOf = (
  policy: GameAutoplayPolicy,
): AutoplayPolicyMessage | undefined => {
  const { counts, requireLossLimit } = policy;
  // Off (`null`) with no loss limit asked, or strictly ascending safe counts.
  const valid =
    counts === null
      ? requireLossLimit === false
      : counts.length > 0 &&
        counts.every(
          (count, index) =>
            Number.isSafeInteger(count) &&
            count >= 1 &&
            (index === 0 || count > (counts[index - 1] ?? 0)),
        );
  if (typeof requireLossLimit !== "boolean" || !valid) return undefined;
  return freeze({
    schema: CONTROLLER_SCHEMA,
    type: "autoplayPolicy",
    counts: counts === null ? null : freeze([...counts]),
    requireLossLimit,
  });
};

/** The `status` message, or `undefined` for a code outside the list. */
export const statusMessageOf = (status: Status): StatusMessage | undefined =>
  STATUS_CODES.has(status)
    ? freeze({ schema: CONTROLLER_SCHEMA, type: "status", status })
    : undefined;

/** Two messages with the same values (each a closed, ordered shape). */
export const sameMessage = (a: unknown, b: unknown): boolean =>
  JSON.stringify(a) === JSON.stringify(b);
