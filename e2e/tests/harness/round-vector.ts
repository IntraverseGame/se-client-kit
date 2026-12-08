// The vendored Coin Flip round the fake Play API's own tests read (what they
// read of it: its id, action key, `N`, and what the verify page's configuration
// pins), and the public test key its `CreateRoundAuth` was issued for, read at
// run time from the signed-action vector and never written down. The round
// tests' scripted key draw is that key (round-play.ts).

import type { RoundPins } from "./environment-config.ts";
import type { BodyCheck } from "./fake-play-wire.ts";
import {
  signedActionTestKey,
  typedDataBase64,
  validVector,
} from "./vectors.ts";

/** The vendored round, `active` with `T_0` settled. */
export const ROUND_VECTOR = "coinflip-active-ready-hash";
/** The signed-action vector whose test key the round was issued for. */
export const KEY_VECTOR = "coinflip-cancel";

const isRecord = (value: unknown): value is Readonly<Record<string, unknown>> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const at = (
  record: Readonly<Record<string, unknown>>,
  key: string,
): Readonly<Record<string, unknown>> => {
  const value = record[key];
  if (!isRecord(value)) throw new Error(`${ROUND_VECTOR}: no ${key}`);
  return value;
};

const text = (
  record: Readonly<Record<string, unknown>>,
  key: string,
): string => {
  const value = record[key];
  if (typeof value !== "string")
    throw new TypeError(`${ROUND_VECTOR}: no ${key}`);
  return value;
};

const number = (
  record: Readonly<Record<string, unknown>>,
  key: string,
): number => {
  const value = record[key];
  if (typeof value !== "number")
    throw new TypeError(`${ROUND_VECTOR}: no ${key}`);
  return value;
};

const roundInput = validVector(ROUND_VECTOR, "Snapshot").input;
const proofs = at(roundInput, "proofs");
const auth = at(proofs, "createRoundAuth");
const domain = at(auth, "domain");
const randomness = at(proofs, "randomnessProof");

/** What the round tests read of the vendored round. */
export const ROUND = {
  roundId: text(roundInput, "roundId"),
  /** The action key the round was issued for, lowercase. */
  actionKey: text(at(auth, "newRound"), "actionKey").toLowerCase(),
  blockNumber: BigInt(number(randomness, "blockNumber")),
} as const;

/** The entropy the vendored round was bound to, as old rounds still carry it. */
export const ROUND_ENTROPY = {
  source: text(randomness, "source"),
  chainId: number(auth, "entropyChainId"),
} as const;

/** What the round configuration pins: the round's signer and domain. */
export const ROUND_PINS: RoundPins = {
  signer: text(auth, "signer"),
  domain: {
    chainId: number(domain, "chainId"),
    verifyingContract: text(domain, "verifyingContract"),
  },
};

/** The test key's bytes, for the Wrapper's key draw only. Never written down. */
export const keyDrawBytes = (): readonly number[] => {
  const key = signedActionTestKey(KEY_VECTOR);
  if (key.address.toLowerCase() !== ROUND.actionKey) {
    throw new Error(
      `${KEY_VECTOR}'s test key is not the action key ${ROUND_VECTOR} was issued for`,
    );
  }
  return [...Buffer.from(key.privateKey.replace(/^0x/u, ""), "hex")];
};

const bodyOf = (body: unknown): Readonly<Record<string, unknown>> =>
  isRecord(body) ? body : {};

const SIGNATURE = /^0x[0-9a-f]{130}$/iu;

export const isSignature = (value: string): boolean => SIGNATURE.test(value);

/** A signed action of the round `roundId` with the base64 `typedData`. */
export const actionCheck =
  (
    what: string,
    roundId: string,
    typedData: string,
    signature: (value: string) => boolean,
  ): BodyCheck =>
  body => {
    const fields = bodyOf(body);
    if (fields["roundId"] !== roundId) return `${what}: another round`;
    if (fields["typedData"] !== typedData) {
      return `${what}: typedData is not the expected one`;
    }
    const value = fields["signature"];
    if (typeof value !== "string" || !signature(value)) {
      return `${what}: the signature is not the one expected`;
    }
    return typeof fields["idempotencyKey"] === "string"
      ? undefined
      : `${what}: no idempotencyKey`;
  };

/**
 * The first move, tails: `typed-data/coinflip-pick`'s bytes (sequence 1,
 * `previous` T_0), with a 65-byte signature. The shell's own tests prove the
 * signature (no vector holds this one).
 */
export const pickCheck: BodyCheck = actionCheck(
  "the move",
  ROUND.roundId,
  typedDataBase64("coinflip-pick"),
  isSignature,
);
