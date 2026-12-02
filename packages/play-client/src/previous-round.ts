// The optional earlier round of a redeem answer (W-40a, #247): the player's
// latest round of the same game from an earlier session, which the backend
// names in the redeem answer, and only there, while it is open and for 24
// hours after it closes. The member is absent when there is nothing to show.
//
// The member is not in the vendored Play API document yet (the backend has not
// shipped it), so its type is written here, from the backend's accepted
// design, and the answer is read by name, like every other field of the redeem
// answer: nothing else of the member, and no other member, is returned. When
// the vendored document carries it, this type is replaced by the generated one.
// The redeem never fails because of this member: one that does not match is
// dropped, and the answer is returned without it.

import type { Amount, RoundId } from "@intraverse/se-client-contracts";

import { field, isRecord } from "./record.ts";

/**
 * The statuses of an earlier round the Wrapper words (the Snapshot's
 * `RoundStatus` with its meaning, `idle` never sent: a voided or rejected round
 * is not named).
 */
export type PreviousRoundStatus =
  | "starting"
  | "active"
  | "resolving"
  | "won"
  | "lost"
  | "canceled";

/**
 * The player's latest earlier round of this game, as of the launch: its status
 * is the backend's at the redeem and is not updated in the session. The
 * member's `verifyPath` is checked against `roundId` and not passed on: the
 * Wrapper builds the verify page's link from the round id (W-39, OQ-18).
 */
export type PreviousRound = {
  readonly roundId: RoundId;
  readonly status: PreviousRoundStatus;
  /** The Snapshot's close reason; only `expired` is read. */
  readonly closeReason?: "expired";
  /** On `won` and `lost` only, in the round's own unit and decimals. */
  readonly payout?: Amount;
};

const ROUND_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
const BASE_UNITS = /^(?:0|[1-9][0-9]{0,77})$/u;
const UNIT = /^[A-Z0-9]{2,10}(?:-[A-Z0-9]{2,10})?$/u;
/** 2^256 - 1, the document's upper bound of `BaseUnits`. */
const MAX_BASE_UNITS = (1n << 256n) - 1n;
const MAX_FORMATTED = 64;
const MAX_DECIMALS = 77;

const STATUSES: Readonly<Record<PreviousRoundStatus, true>> = {
  starting: true,
  active: true,
  resolving: true,
  won: true,
  lost: true,
  canceled: true,
};

/** The document's `Amount`: its bounds, field by field. */
const readAmount = (value: unknown): Amount | undefined => {
  if (!isRecord(value)) return undefined;
  const amount = field(value, "value");
  const decimals = field(value, "decimals");
  const unit = field(value, "unit");
  const normalized = field(value, "normalized");
  const formatted = field(value, "formatted");
  if (
    typeof amount !== "string" ||
    !BASE_UNITS.test(amount) ||
    BigInt(amount) > MAX_BASE_UNITS ||
    typeof decimals !== "number" ||
    !Number.isInteger(decimals) ||
    decimals < 0 ||
    decimals > MAX_DECIMALS ||
    typeof unit !== "string" ||
    !UNIT.test(unit) ||
    typeof normalized !== "number" ||
    !Number.isFinite(normalized) ||
    typeof formatted !== "string" ||
    formatted.length === 0 ||
    [...formatted].length > MAX_FORMATTED
  ) {
    return undefined;
  }
  return Object.freeze({
    value: amount,
    decimals,
    unit,
    normalized,
    formatted,
  });
};

/**
 * The redeem answer's `previousRound`, or `undefined` for a member that is
 * absent or does not meet the design: a `roundId` that is not a UUIDv7, a
 * `status` the Wrapper does not word (`idle` included, which is never sent), a
 * `payout` on a status other than `won` or `lost` or one that is not an
 * `Amount`, a `closeReason` other than `expired`, or a `verifyPath` that is not
 * `/verify/v1/rounds/` and the same `roundId` (OQ-16). Keys it does not read
 * are ignored.
 */
export const readPreviousRound = (
  value: unknown,
): PreviousRound | undefined => {
  if (!isRecord(value)) return undefined;
  const roundId = field(value, "roundId");
  const status = field(value, "status");
  const closeReason = field(value, "closeReason");
  const payout = field(value, "payout");
  const verifyPath = field(value, "verifyPath");
  if (
    typeof roundId !== "string" ||
    !ROUND_ID.test(roundId) ||
    typeof status !== "string" ||
    !Object.hasOwn(STATUSES, status) ||
    verifyPath !== `/verify/v1/rounds/${roundId}`
  ) {
    return undefined;
  }
  if (closeReason !== undefined && closeReason !== "expired") return undefined;
  const amount = payout === undefined ? undefined : readAmount(payout);
  const paid = status === "won" || status === "lost";
  if (payout !== undefined && (!paid || amount === undefined)) {
    return undefined;
  }
  return Object.freeze({
    roundId,
    status: status as PreviousRoundStatus,
    ...(closeReason === "expired" ? { closeReason } : {}),
    ...(amount === undefined ? {} : { payout: amount }),
  });
};
