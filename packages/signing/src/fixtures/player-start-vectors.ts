// Test-only: the vendored `player-start/v1 vectors` and
// `player-start/v1 receipt vectors`, read through the `contracts` test-only
// entry and narrowed to what the tests use. The files are data of unknown
// shape, so every field is checked before it is used. They hold only the
// signers' addresses; the keys are in `keys.ts`.

import { playerStartVectors } from "@intraverse/se-client-contracts/testing";

import type { Address, Bytes32, Hex } from "../hex.ts";
import type { Domain } from "../messages.ts";
import type {
  PlayerStart,
  StartIssued,
  StartReceived,
} from "../signed-start.ts";
import { at, hex, integer, type Json, record, text } from "./vectors.ts";

const domainOf = (root: Json, where: string): Domain => {
  const domain = record(at(root, "domain", where), `${where}.domain`);
  return {
    name: text(domain, "name", `${where}.domain`),
    version: text(domain, "version", `${where}.domain`),
    chainId: BigInt(integer(domain, "chainId", `${where}.domain`)),
    verifyingContract: hex(domain, "verifyingContract", `${where}.domain`),
  };
};

const slotSourceOf = (message: Json, where: string): 1 | 2 => {
  const value = integer(message, "slotSource", where);
  if (value !== 1 && value !== 2) {
    throw new TypeError(`${where}.slotSource: not 1 or 2`);
  }
  return value;
};

export type PlayerStartVector = {
  readonly domain: Domain;
  readonly message: PlayerStart;
  readonly signature: Hex;
  readonly signer: Address;
  readonly encodeType: string;
  readonly typeHash: Bytes32;
  readonly domainSeparator: Bytes32;
  readonly structHash: Bytes32;
  readonly startHash: Bytes32;
};

const readStart = (file: unknown): PlayerStartVector => {
  const where = "player-start/v1 vectors";
  const root = record(file, where);
  const message = record(at(root, "message", where), `${where}.message`);
  const field = (key: string): Hex => hex(message, key, `${where}.message`);
  return {
    domain: domainOf(root, where),
    message: {
      round: field("round"),
      session: field("session"),
      currency: field("currency"),
      stake: text(message, "stake", `${where}.message`),
      secretHash: field("secretHash"),
      clientSeed: field("clientSeed"),
      cluster: field("cluster"),
      slot: text(message, "slot", `${where}.message`),
      blockhash: field("blockhash"),
      slotSource: slotSourceOf(message, `${where}.message`),
    },
    signature: hex(root, "signature", where),
    signer: hex(root, "signer", where),
    encodeType: text(root, "encodeType", where),
    typeHash: hex(root, "typeHash", where),
    domainSeparator: hex(root, "domainSeparator", where),
    structHash: hex(root, "structHash", where),
    startHash: hex(root, "startHash", where),
  };
};

type Receipt<Message> = {
  readonly message: Message;
  readonly digest: Bytes32;
  readonly signature: Hex;
};

export type ReceiptVectors = {
  readonly domain: Domain;
  readonly signer: Address;
  readonly issued: Receipt<StartIssued>;
  readonly received: Receipt<StartReceived>;
};

const receipt = <Message>(
  root: Json,
  key: string,
  read: (message: Json, where: string) => Message,
): Receipt<Message> => {
  const where = `player-start/v1 receipt vectors.${key}`;
  const value = record(at(root, key, where), where);
  return {
    message: read(
      record(at(value, "message", where), `${where}.message`),
      `${where}.message`,
    ),
    digest: hex(value, "digest", where),
    signature: hex(value, "signature", where),
  };
};

const readReceipts = (file: unknown): ReceiptVectors => {
  const where = "player-start/v1 receipt vectors";
  const root = record(file, where);
  return {
    domain: domainOf(root, where),
    signer: hex(root, "signer", where),
    issued: receipt(root, "StartIssued", (message, place) => ({
      round: hex(message, "round", place),
      secretHash: hex(message, "secretHash", place),
      expiresAt: text(message, "expiresAt", place),
    })),
    received: receipt(root, "StartReceived", (message, place) => ({
      round: hex(message, "round", place),
      startHash: hex(message, "startHash", place),
    })),
  };
};

/** The vendored `player-start/v1 vectors`, checked. */
export const startVector: PlayerStartVector = readStart(
  playerStartVectors.v1["vectors"],
);

/** The vendored `player-start/v1 receipt vectors`, checked. */
export const receiptVectors: ReceiptVectors = readReceipts(
  playerStartVectors.v1["start-receipts"],
);

/** `value` with its last bit flipped. */
export const flipped = (value: Bytes32): Bytes32 =>
  `0x${value.slice(2, -1)}${(Number.parseInt(value.slice(-1), 16) ^ 1).toString(16)}`;

/** The start vector's message with `fields` replaced, unchecked. */
export const start = (fields: Readonly<Record<string, unknown>>): PlayerStart =>
  ({ ...startVector.message, ...fields }) as PlayerStart;

/** The vectors' domain with one member changed, by that member. */
export const OTHER_DOMAINS: readonly (readonly [string, Domain])[] = [
  ["chain id", { ...startVector.domain, chainId: 1n }],
  [
    "verifying contract",
    {
      ...startVector.domain,
      verifyingContract: "0x2222222222222222222222222222222222222222",
    },
  ],
  ["name", { ...startVector.domain, name: "SuperEngine KeyDelegation" }],
  ["version", { ...startVector.domain, version: "2" }],
];
