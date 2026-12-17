// The stand-in session's round results (RFC-013 decision D10): a settled
// vector scripted to the outcome the playground asks for, its payout following
// the stake the player chose, and the balance it leaves. Amounts are `bigint`
// base units (W-34); `normalized` is display-only, never read, and set to 0 as
// the shell's fixtures do. No vendored file is added: each result is a
// contracts vector with fields replaced. Local only.

import type {
  RoundState,
  SeededFailure,
  ValidSnapshotV2,
} from "@intraverse/se-client-shell";

import { v2Read } from "../src/fixtures/autoplay-reads.ts";

/**
 * How a round ends: won, lost, expired (closed by the time limit, the stake
 * refunded), or failed (a check of the shell's failed, W-88).
 */
export type Outcome = "won" | "lost" | "expired" | "failed";

export const outcomeOf = (text: string | null): Outcome =>
  text === "lost" || text === "expired" || text === "failed" ? text : "won";

type Amount = ValidSnapshotV2["bet"]["balance"];

const snapshotOf = (name: string): ValidSnapshotV2 => {
  const read = v2Read(name);
  if (read.kind !== "snapshot") throw new TypeError(`${name}: no Snapshot`);
  return read.snapshot;
};

// A won round pays its stake times the book vector's payout over its bet.
const WON = snapshotOf("book-lifecycle-won");
const WIN_PAYOUT = BigInt(WON.payout?.value ?? "0");
const WIN_BET = BigInt(WON.bet.defaultBet.value);

/** The check the stand-in's failed rounds fail: the revealed `s` (W-87). */
export const FAILURE: SeededFailure = { check: "reveal", reason: "secret" };

/**
 * The shell's state of a round the stand-in holds: checked and running
 * (`ready`), over once settled, or in the failed-round state (W-88). Without it
 * the Wrapper covers an `active` round as one this page does not hold.
 */
export const roundOf = (round: {
  readonly roundId: string;
  readonly stake: bigint;
  readonly unit: string;
  readonly kind: "book" | "config";
  readonly over: boolean;
  readonly failed: boolean;
}): RoundState => ({
  roundId: round.roundId,
  bet: { value: round.stake.toString(), unit: round.unit },
  verdict: round.failed ? "failed" : "ready",
  ...(round.failed ? { seededFailure: FAILURE } : {}),
  outOfSync: false,
  cashOutOffered: false,
  over: round.over,
  seeded: {
    ruleSet: "player-seed",
    kind: round.kind,
    stage: round.failed ? "failed" : "started",
    ...(round.failed ? { failure: FAILURE } : {}),
    revealChecked: round.over && !round.failed,
  },
});

/** Base units with thousands separators (en). */
const grouped = (whole: string): string =>
  whole.replaceAll(/\B(?=(?:\d{3})+$)/gu, ",");

/** `units` base units, in `like`'s unit and decimals. */
export const amountOf = (units: bigint, like: Amount): Amount => {
  const digits = units.toString().padStart(like.decimals + 1, "0");
  const whole = grouped(digits.slice(0, digits.length - like.decimals));
  const fraction = digits.slice(digits.length - like.decimals);
  const decimal = like.decimals === 0 ? whole : `${whole}.${fraction}`;
  // The currency's symbol, as the vectors write it (`€1.00`); a unit that is
  // not an ISO currency (a test unit) is written after the amount.
  const symbol = /^[A-Z]{3}$/u.test(like.unit)
    ? new Intl.NumberFormat("en", { style: "currency", currency: like.unit })
        .formatToParts(0)
        .find(part => part.type === "currency")?.value
    : undefined;
  const formatted =
    symbol === undefined ? `${decimal} ${like.unit}` : `${symbol}${decimal}`;
  return {
    value: units.toString(),
    decimals: like.decimals,
    unit: like.unit,
    normalized: 0,
    formatted,
  };
};

/** `snapshot` showing `balance` base units. */
export const withBalance = (
  snapshot: ValidSnapshotV2,
  balance: bigint,
): ValidSnapshotV2 => ({
  ...snapshot,
  bet: { ...snapshot.bet, balance: amountOf(balance, snapshot.bet.balance) },
});

/** A settled round: its Snapshot, and what it credits the balance. */
export type Settled = {
  readonly snapshot: ValidSnapshotV2;
  readonly credit: bigint;
};

/**
 * `snapshot` (a round's latest vector) settled as `outcome` for a round that
 * staked `stake`: won pays the stake times the book vector's multiple (or
 * `cashOut`, a cash-out's own payout), lost pays 0, and expired is `canceled`
 * with `closeReason: "expired"` and no payout, its stake refunded. A failed
 * round settles as won: the failure is the shell's check, not the result.
 */
export const settle = (
  snapshot: ValidSnapshotV2,
  outcome: Outcome,
  stake: bigint,
  cashOut?: bigint,
): Settled => {
  const {
    payout: _payout,
    closeReason: _closeReason,
    cashOutValue: _cashOutValue,
    ...rest
  } = snapshot;
  const like = snapshot.bet.balance;
  // Scripted from a valid vector; the stand-in hands it over as the shell
  // would a validated one.
  if (outcome === "expired") {
    return {
      snapshot: {
        ...rest,
        status: "canceled",
        closeReason: "expired",
      } as ValidSnapshotV2,
      credit: stake,
    };
  }
  const paid =
    outcome === "lost" ? 0n : (cashOut ?? (stake * WIN_PAYOUT) / WIN_BET);
  return {
    snapshot: {
      ...rest,
      status: outcome === "lost" ? "lost" : "won",
      payout: amountOf(paid, like),
    } as ValidSnapshotV2,
    credit: paid,
  };
};
