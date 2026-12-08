// Test-only: the vendored `round-commitment/v1`, `player-start/v2` (and its
// receipt) vectors and the kernel `round-seed` file, read through the
// `contracts` test-only entry. The files are data of unknown shape, so every
// field is checked before it is used. The keys are in `keys.ts`.

import {
  kernelVectors,
  playerStartVectors,
  roundCommitmentVectors,
} from "@intraverse/se-client-contracts/testing";

import type { Domain } from "../messages.ts";
import type {
  PlayerSeedStart,
  RoundCommitment,
  StartReceipt,
  StartResult,
} from "../seeded-start.ts";
import { at, hex, integer, type Json, record, text } from "./vectors.ts";

/** `value`, which a test has just shown to be there. */
export const must = <T>(value: T | undefined, what: string): T => {
  if (value === undefined) throw new Error(`${what}: missing`);
  return value;
};

export const list = (parent: Json, key: string, where: string): Json[] => {
  const value = at(parent, key, where);
  if (!Array.isArray(value)) throw new TypeError(`${where}.${key}: not a list`);
  const items: unknown[] = value;
  return items.map((item, index) => record(item, `${where}.${key}[${index}]`));
};

export const domainOf = (root: Json, where: string): Domain => {
  const domain = record(at(root, "domain", where), `${where}.domain`);
  return {
    name: text(domain, "name", `${where}.domain`),
    version: text(domain, "version", `${where}.domain`),
    chainId: BigInt(integer(domain, "chainId", `${where}.domain`)),
    verifyingContract: hex(domain, "verifyingContract", `${where}.domain`),
  };
};

export const commitmentOf = (
  message: Json,
  where: string,
): RoundCommitment => ({
  round: hex(message, "round", where),
  recordHash: hex(message, "recordHash", where),
  secretHash: hex(message, "secretHash", where),
  playerSeedHash: hex(message, "playerSeedHash", where),
  actionKey: hex(message, "actionKey", where),
  currency: hex(message, "currency", where),
  stake: text(message, "stake", where),
  gameId: integer(message, "gameId", where),
  gameVersion: integer(message, "gameVersion", where),
  termsHash: hex(message, "termsHash", where),
  startDeadline: text(message, "startDeadline", where),
});

export const seedStartOf = (message: Json, where: string): PlayerSeedStart => ({
  round: hex(message, "round", where),
  commitment: hex(message, "commitment", where),
  fresh: hex(message, "fresh", where),
  typed: hex(message, "typed", where),
});

export const receiptOf = (message: Json, where: string): StartReceipt => {
  const result = integer(message, "result", where);
  return {
    round: hex(message, "round", where),
    start: hex(message, "start", where),
    standing: hex(message, "standing", where),
    // Unchecked on purpose: the `result-0` vector must reach the hash.
    result: result as StartResult,
    receivedAt: text(message, "receivedAt", where),
  };
};

export const messageOf = (entry: Json, where: string): Json =>
  record(at(entry, "message", where), `${where}.message`);

export const commitmentFile: Json = record(
  roundCommitmentVectors.v1["vectors"],
  "round-commitment/v1 vectors",
);
export const startFile: Json = record(
  playerStartVectors.v2["vectors"],
  "player-start/v2 vectors",
);
export const receiptFile: Json = record(
  playerStartVectors.v2["start-receipts"],
  "player-start/v2 receipt vectors",
);
export const roundSeedFile: Json = record(
  kernelVectors.v1["round-seed"],
  "kernel round-seed",
);
