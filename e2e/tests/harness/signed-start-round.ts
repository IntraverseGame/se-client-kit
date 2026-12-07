// The signed-start book round of the e2e suite (RFC-008, W-75 to W-81, T-61,
// VT-21): the round of the vendored `player-start/v1` vectors, read at run time
// through `contracts`' test-only entry, laid over the vendored book Snapshots
// (`valid/book-lifecycle-*`, `valid/book-signed-start-awaiting`).
//
// Why that round: the suite may not import `signing` (the dependency direction
// keeps e2e on `contracts`), Node has no Keccak-256 or secp256k1 signer the
// harness could use without a new dependency, and the secret keys the vectors
// were signed with live only in `signing`'s own fixtures (AGENTS.md). So the
// harness signs nothing: the engine's `StartIssued` and `StartReceived` are the
// vendored receipt vectors' (the runtime signer, the draw registry domain, the
// round, the secret's commitment, the signed deadline, and the start's digest
// all theirs), and the start the Wrapper signs must hold the vector's ten
// `PlayerStart` fields for the receipt to be the vector's. The session is the
// vector's (`redeemAs`), the bet the vector's stake in its currency (`USD`, a
// cost of 1, so the stake is the bet), and the fallback slot the vector's slot
// and blockhash (`slotSource` 2); the client seed is the vector's, set by the
// player or scripted as the draw after the key's. What this cannot show: that
// the signature recovers to the session's key (the session's key is the round
// harness's scripted one, never the vector's signer; the vectors replay in
// `signing`, and the shell's own tests verify its signature), and a valid
// receipt for any other start (a kit-sampled slot, `slotSource` 1, gets none).
// A fake engine that signs fresh `StartIssued` and `StartReceived` statements
// and recovers the `PlayerStart` waits for a decision of the human (RFC-008,
// testing-and-ci.md): let e2e import `signing` (the `e2e/**` lint rule and
// packages.md), or add a Keccak and secp256k1 development dependency.
//
// Two values of the Snapshots are not the vector round's: the ended round's
// `randomnessProof.source` and `blockNumber` stay the book vector's (the
// vendored slot, above 2^53, has no exact JSON integer), and its draw is the
// book vector's (the reference game plays it back). Nothing here is secret: the
// action key is the round harness's, the play tokens the fake's.

import { createHash } from "node:crypto";

import { playerStartFile, validVector } from "./vectors.ts";

type Json = Record<string, unknown>;

const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const at = (record: Json, key: string, where: string): Json => {
  const value = record[key];
  if (!isRecord(value)) throw new Error(`${where}: no ${key}`);
  return value;
};

const text = (record: Json, key: string, where: string): string => {
  const value = record[key];
  if (typeof value !== "string") throw new TypeError(`${where}: no ${key}`);
  return value;
};

const VECTORS = playerStartFile("vectors") as Json;
const RECEIPTS = playerStartFile("start-receipts") as Json;
const MESSAGE = at(VECTORS, "message", "player-start/v1");
const ISSUED = at(RECEIPTS, "StartIssued", "start-receipts");
const RECEIVED = at(RECEIPTS, "StartReceived", "start-receipts");

/** The signed `PlayerStart`, its wire form as the Play API document has it. */
export type PlayerStartWire = {
  readonly round: string;
  readonly session: string;
  readonly currency: string;
  readonly stake: string;
  readonly secretHash: string;
  readonly clientSeed: string;
  readonly cluster: string;
  readonly slot: string;
  readonly blockhash: string;
  readonly slotSource: number;
};

const wireOf = (message: Json): PlayerStartWire => ({
  round: text(message, "round", "message"),
  session: text(message, "session", "message"),
  currency: text(message, "currency", "message"),
  stake: text(message, "stake", "message"),
  secretHash: text(message, "secretHash", "message"),
  clientSeed: text(message, "clientSeed", "message"),
  cluster: text(message, "cluster", "message"),
  slot: text(message, "slot", "message"),
  blockhash: text(message, "blockhash", "message"),
  slotSource: Number(message["slotSource"]),
});

/** The vector's start, field by field. */
export const VECTOR_START: PlayerStartWire = wireOf(MESSAGE);

const uuidOf = (bytes32: string): string => {
  const hex = bytes32.slice(2, 34);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

const asciiOf = (bytes32: string): string =>
  Buffer.from(bytes32.slice(2), "hex").toString("latin1").replace(/\0+$/u, "");

const sameHex = (a: string, b: string): boolean =>
  a.toLowerCase() === b.toLowerCase();

const domainOf = (file: Json, where: string) => {
  const domain = at(file, "domain", where);
  return {
    chainId: Number(domain["chainId"]),
    verifyingContract: text(domain, "verifyingContract", where),
  };
};

/** What the round is, read from the two `player-start/v1` files. */
export const START_ROUND = (() => {
  const issued = at(ISSUED, "message", "StartIssued");
  const received = at(RECEIVED, "message", "StartReceived");
  const vectorDomain = domainOf(VECTORS, "vectors");
  const receiptDomain = domainOf(RECEIPTS, "start-receipts");
  // The two files are one round under one domain: refuse them otherwise.
  if (
    !sameHex(text(issued, "round", "StartIssued"), VECTOR_START.round) ||
    !sameHex(text(received, "round", "StartReceived"), VECTOR_START.round) ||
    !sameHex(
      text(issued, "secretHash", "StartIssued"),
      VECTOR_START.secretHash,
    ) ||
    !sameHex(
      text(received, "startHash", "StartReceived"),
      text(VECTORS, "startHash", "vectors"),
    ) ||
    vectorDomain.chainId !== receiptDomain.chainId ||
    !sameHex(vectorDomain.verifyingContract, receiptDomain.verifyingContract)
  ) {
    throw new Error("player-start/v1: the receipts are not the start's round");
  }
  const expiresAt = Number(text(issued, "expiresAt", "StartIssued"));
  return {
    roundId: uuidOf(VECTOR_START.round),
    /** The session id whose `bytes32` form the start signs (W-79). */
    sessionId: `ses_${VECTOR_START.session.slice(2, 34)}`,
    currency: asciiOf(VECTOR_START.currency),
    drawRegistryDomain: vectorDomain,
    /** The runtime signer of `StartIssued` and `StartReceived`. */
    runtimeSigner: text(RECEIPTS, "signer", "start-receipts").toLowerCase(),
    /** The key the start was signed with (`book.actionKey` on the verify page). */
    actionKey: text(VECTORS, "signer", "vectors").toLowerCase(),
    signature: text(VECTORS, "signature", "vectors"),
    startHash: text(VECTORS, "startHash", "vectors"),
    issued: text(ISSUED, "signature", "StartIssued"),
    /** `expiresAt`, whole seconds, as the Snapshot writes it. */
    expiresAt: new Date(expiresAt * 1000).toISOString().replace(".000Z", "Z"),
    receipt: {
      startHash: text(received, "startHash", "StartReceived"),
      signature: text(RECEIVED, "signature", "StartReceived"),
    },
    roundSecret: text(VECTORS, "roundSecret", "vectors"),
    seed: text(VECTORS, "seed", "vectors"),
    packageHash: text(VECTORS, "packageHash", "vectors"),
    drawnIndex: Number(text(VECTORS, "drawnIndex", "vectors")),
    payoutAmount: text(VECTORS, "payoutAmount", "vectors"),
    resultHash: text(VECTORS, "resultHash", "vectors"),
  } as const;
})();

/** The vendored client seed's 32 bytes (a scripted draw, never a secret). */
export const VECTOR_SEED_BYTES: readonly number[] = [
  ...Buffer.from(VECTOR_START.clientSeed.slice(2), "hex"),
];

/**
 * The draws after the key's in a `block` start: the bet's seed, then the client
 * seed.
 */
export const BLOCK_DRAWS: {
  readonly draws: readonly (readonly number[])[];
} = {
  // The bet's seed (W-83, public, never used by a `block` round), then the client seed.
  draws: [Array.from({ length: 32 }, () => 0x77), VECTOR_SEED_BYTES],
};

const BOOK_SEED_TAG = "RFC021/seed/v1";

/**
 * The bound draw's seed, `kernel/public/v1/book-seed`'s formula:
 * `SHA-256("RFC021/seed/v1" ‖ roundId ‖ blockhash ‖ secret ‖ clientSeed)`, the
 * tag ASCII and every other input 32 bytes (the harness's own, never the
 * page's).
 */
export const bookSeed = (input: {
  readonly round: string;
  readonly blockhash: string;
  readonly secret: string;
  readonly clientSeed: string;
}): string =>
  `0x${createHash("sha256")
    .update(
      Buffer.concat([
        Buffer.from(BOOK_SEED_TAG, "ascii"),
        ...[input.round, input.blockhash, input.secret, input.clientSeed].map(
          hex => Buffer.from(hex.slice(2), "hex"),
        ),
      ]),
    )
    .digest("hex")}`;

const DECIMALS = 2;

const grouped = (digits: string): string =>
  digits.replaceAll(/\B(?=(\d{3})+(?!\d))/gu, ",");

/** An `Amount` of `value` base units of the round's currency, in cents. */
export const amountOf = (value: string): Json => {
  const units = BigInt(value);
  const whole = (units / 100n).toString();
  const cents = (units % 100n).toString().padStart(DECIMALS, "0");
  return {
    value,
    decimals: DECIMALS,
    unit: START_ROUND.currency,
    normalized: Number(value) / 100,
    formatted: `$${grouped(whole)}.${cents}`,
  };
};

const MAX_UINT128 = (2n ** 128n - 1n).toString();

/** The bet: the stake is the default, and the balance covers it (W-79). */
const BET: Json = {
  balance: amountOf(MAX_UINT128),
  minBet: amountOf("1"),
  maxBet: amountOf(MAX_UINT128),
  suggestedBets: [amountOf(VECTOR_START.stake)],
  defaultBet: amountOf(VECTOR_START.stake),
};

/**
 * A deep, mutable copy of the `valid/` Snapshot `vector`, on the round's
 * session.
 */
const onSession = (vector: string): Json => {
  const copy: unknown = JSON.parse(
    JSON.stringify(validVector(vector, "Snapshot").input),
  );
  if (!isRecord(copy)) throw new Error(`${vector}: not an object`);
  at(copy, "context", vector)["sessionId"] = START_ROUND.sessionId;
  at(copy, "config", vector)["packageHash"] = START_ROUND.packageHash;
  copy["bet"] = structuredClone(BET);
  return copy;
};

/** The session's idle Snapshot (`version` 4 unless given). */
export const idleSnapshot = (version?: number): Json => {
  const idle = onSession("book-lifecycle-idle");
  return version === undefined ? idle : { ...idle, version };
};

/** The engine's fallback slot (W-78), the vector's unless a test gives one. */
export type Fallback = { readonly slot: string; readonly blockhash: string };

export const VECTOR_FALLBACK: Fallback = {
  slot: VECTOR_START.slot,
  blockhash: VECTOR_START.blockhash,
};

/** The round's `starting` Snapshot, awaiting its signed start (W-76). */
export const awaitingSnapshot = (
  fallback: Fallback = VECTOR_FALLBACK,
): Json => {
  const awaiting = onSession("book-signed-start-awaiting");
  awaiting["roundId"] = START_ROUND.roundId;
  awaiting["start"] = {
    secretHash: VECTOR_START.secretHash,
    stake: VECTOR_START.stake,
    fallback: { ...fallback },
    expiresAt: START_ROUND.expiresAt,
    issued: START_ROUND.issued,
  };
  return awaiting;
};

/**
 * The round ended `won`, bound from the start: the secret's commitment and its
 * reveal are the vector's, `blockValue` the signed blockhash, and the payout
 * the vector's; with `receipt`, the engine's `StartReceived` of the vector's
 * start.
 */
export const wonSnapshot = (blockhash: string, receipt: boolean): Json => {
  const won = onSession("book-lifecycle-won");
  won["roundId"] = START_ROUND.roundId;
  won["payout"] = amountOf(START_ROUND.payoutAmount);
  const proofs = at(won, "proofs", "book-lifecycle-won");
  const randomness = at(proofs, "randomnessProof", "book-lifecycle-won");
  randomness["roundSecretHash"] = VECTOR_START.secretHash;
  randomness["roundSecret"] = START_ROUND.roundSecret;
  randomness["blockValue"] = blockhash;
  if (isRecord(proofs["record"]))
    proofs["record"]["roundId"] = VECTOR_START.round;
  if (receipt) won["startReceipt"] = { ...START_ROUND.receipt };
  return won;
};
