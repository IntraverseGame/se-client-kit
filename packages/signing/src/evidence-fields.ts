// The field readers of the evidence fragment (V-36): each takes a value of
// unknown shape and gives it back typed, or `undefined`; none throws. An
// object must hold exactly its listed fields.

import type { Hex } from "./hex.ts";
import type {
  PlayerSeedStart,
  RoundCommitment,
  StartReceipt,
  StartResult,
} from "./seeded-start.ts";

/** A message and the signature over it. */
export type Signed<Message> = {
  readonly message: Message;
  readonly signature: Hex;
};

export type Obj = Readonly<Record<string, unknown>>;

export const BYTES32: RegExp = /^0x[0-9a-f]{64}$/iu;
const ADDRESS = /^0x[0-9a-f]{40}$/iu;
const SIGNATURE = /^0x[0-9a-f]{130}$/iu;
const DECIMAL = /^(?:0|[1-9][0-9]*)$/u;
export const ROUND_ID: RegExp = /^[A-Za-z0-9_-]{1,64}$/u;

export const object = (
  value: unknown,
  required: readonly string[],
  optional: readonly string[] = [],
): Obj | undefined => {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }
  const keys = Object.keys(value);
  const known = new Set([...required, ...optional]);
  if (keys.some(key => !known.has(key))) return undefined;
  const o: Obj = Object.fromEntries(Object.entries(value));
  return required.every(key => Object.hasOwn(o, key)) ? o : undefined;
};

export const hex = (value: unknown, pattern: RegExp): Hex | undefined =>
  typeof value === "string" && pattern.test(value)
    ? `0x${value.slice(2)}`
    : undefined;

const uint = (value: unknown, bits: bigint): string | undefined =>
  typeof value === "string" && DECIMAL.test(value) && BigInt(value) < 1n << bits
    ? value
    : undefined;

const uint32 = (value: unknown): number | undefined =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 0 &&
  value < 2 ** 32
    ? value
    : undefined;

const typedHex = (value: unknown): Hex | undefined =>
  typeof value === "string" && /^0x(?:[0-9a-f]{2}){0,64}$/iu.test(value)
    ? `0x${value.slice(2)}`
    : undefined;

export const signed = <Message>(
  value: unknown,
  read: (message: unknown) => Message | undefined,
): Signed<Message> | undefined => {
  const o = object(value, ["message", "signature"]);
  const message = o && read(o["message"]);
  const signature = o && hex(o["signature"], SIGNATURE);
  return message && signature ? { message, signature } : undefined;
};

export const readCommitment = (value: unknown): RoundCommitment | undefined => {
  const o = object(value, [
    "round",
    "recordHash",
    "secretHash",
    "playerSeedHash",
    "actionKey",
    "currency",
    "stake",
    "gameId",
    "gameVersion",
    "termsHash",
    "startDeadline",
  ]);
  if (!o) return undefined;
  const round = hex(o["round"], BYTES32);
  const recordHash = hex(o["recordHash"], BYTES32);
  const secretHash = hex(o["secretHash"], BYTES32);
  const playerSeedHash = hex(o["playerSeedHash"], BYTES32);
  const actionKey = hex(o["actionKey"], ADDRESS);
  const currency = hex(o["currency"], BYTES32);
  const stake = uint(o["stake"], 128n);
  const gameId = uint32(o["gameId"]);
  const gameVersion = uint32(o["gameVersion"]);
  const termsHash = hex(o["termsHash"], BYTES32);
  const startDeadline = uint(o["startDeadline"], 64n);
  return round &&
    recordHash &&
    secretHash &&
    playerSeedHash &&
    actionKey &&
    currency &&
    stake !== undefined &&
    gameId !== undefined &&
    gameVersion !== undefined &&
    termsHash &&
    startDeadline !== undefined
    ? {
        round,
        recordHash,
        secretHash,
        playerSeedHash,
        actionKey,
        currency,
        stake,
        gameId,
        gameVersion,
        termsHash,
        startDeadline,
      }
    : undefined;
};

export const readStart = (value: unknown): PlayerSeedStart | undefined => {
  const o = object(value, ["round", "commitment", "fresh", "typed"]);
  if (!o) return undefined;
  const round = hex(o["round"], BYTES32);
  const commitment = hex(o["commitment"], BYTES32);
  const fresh = hex(o["fresh"], BYTES32);
  const typed = typedHex(o["typed"]);
  return round && commitment && fresh && typed
    ? { round, commitment, fresh, typed }
    : undefined;
};

const isResult = (value: unknown): value is StartResult =>
  value === 1 || value === 2 || value === 3 || value === 4 || value === 5;

export const readReceipt = (value: unknown): StartReceipt | undefined => {
  const o = object(value, [
    "round",
    "start",
    "standing",
    "result",
    "receivedAt",
  ]);
  if (!o) return undefined;
  const round = hex(o["round"], BYTES32);
  const start = hex(o["start"], BYTES32);
  const standing = hex(o["standing"], BYTES32);
  const result = o["result"];
  const receivedAt = uint(o["receivedAt"], 64n);
  return round &&
    start &&
    standing &&
    isResult(result) &&
    receivedAt !== undefined
    ? { round, start, standing, result, receivedAt }
    : undefined;
};
