// The signed start's checks in the fake Play API (RFC-008, T-61;
// fake-play-start.ts): the BFF's wire form of a `rounds:submitStart` body, the
// engine's refusal code for a well-formed one in its table's order (the
// backend's published `specs/signed-actions/player-start.md`), and whether a
// start is the `player-start/v1` vector's, whose digest the receipt signs.

import {
  type Fallback,
  type PlayerStartWire,
  START_ROUND,
  VECTOR_START,
} from "./signed-start-round.ts";

const HEX32 = /^0x[0-9a-fA-F]{64}$/u;
const SIGNATURE = /^0x[0-9a-f]{130}$/u;
const STAKE = /^(?:0|[1-9][0-9]{0,38})$/u;
const SLOT = /^(?:0|[1-9][0-9]{0,19})$/u;
const HEX32_FIELDS = [
  "round",
  "session",
  "currency",
  "secretHash",
  "clientSeed",
  "cluster",
  "blockhash",
] as const;

type Json = Readonly<Record<string, unknown>>;

const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const same = (a: unknown, b: string): boolean =>
  typeof a === "string" && a.toLowerCase() === b.toLowerCase();

/**
 * Whether `body` is a start in its wire form (the BFF's check, before the
 * engine).
 */
export const isWellFormed = (body: unknown): boolean => {
  const start = isRecord(body) ? body["playerStart"] : undefined;
  if (!isRecord(body) || !isRecord(start)) return false;
  const { stake, slot, slotSource } = start;
  const signature = body["signature"];
  return (
    typeof body["roundId"] === "string" &&
    HEX32_FIELDS.every(
      key => typeof start[key] === "string" && HEX32.test(String(start[key])),
    ) &&
    typeof stake === "string" &&
    STAKE.test(stake) &&
    typeof slot === "string" &&
    SLOT.test(slot) &&
    (slotSource === 1 || slotSource === 2) &&
    typeof signature === "string" &&
    SIGNATURE.test(signature)
  );
};

/**
 * The engine's refusal code for a well-formed start, in its table's order, or
 * `undefined` for a start the round takes. The signature is not checked.
 */
export const refusalOf = (
  body: unknown,
  slots: { readonly fallback: Fallback; readonly kit?: Fallback },
): string | undefined => {
  const start = isRecord(body) ? body["playerStart"] : undefined;
  if (!isRecord(body) || !isRecord(start)) return "WRONG_ROUND";
  if (
    body["roundId"] !== START_ROUND.roundId ||
    !same(start["round"], VECTOR_START.round) ||
    !same(start["session"], VECTOR_START.session) ||
    !same(start["currency"], VECTOR_START.currency)
  ) {
    return "WRONG_ROUND";
  }
  if (!same(start["secretHash"], VECTOR_START.secretHash)) {
    return "WRONG_SECRET_HASH";
  }
  if (!same(start["cluster"], VECTOR_START.cluster)) return "WRONG_CLUSTER";
  const slot = start["slotSource"] === 2 ? slots.fallback : slots.kit;
  if (
    slot === undefined ||
    start["slot"] !== slot.slot ||
    !same(start["blockhash"], slot.blockhash)
  ) {
    return "WRONG_BLOCKHASH";
  }
  return start["stake"] === VECTOR_START.stake ? undefined : "STAKE_MISMATCH";
};

/** Whether `body` is the vector's start, field for field (its receipt's). */
export const isVectorStart = (body: unknown): boolean => {
  const start = isRecord(body) ? body["playerStart"] : undefined;
  if (!isRecord(start)) return false;
  return (Object.keys(VECTOR_START) as (keyof PlayerStartWire)[]).every(key =>
    typeof VECTOR_START[key] === "number"
      ? start[key] === VECTOR_START[key]
      : same(start[key], String(VECTOR_START[key])),
  );
};
