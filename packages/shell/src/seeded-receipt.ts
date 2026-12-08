// The receipt and reveal checks of the player-seed rule set (W-86, W-87), pure:
// a start's receipt is the pinned engine key's, for this round and this start;
// the revealed `s` and the config round's seed hash are the ones committed to.

import {
  type Address,
  type Bytes32,
  type Domain,
  hashRoundSeed,
  hashRoundSecret,
  type Hex,
  roundSeed,
  sameHex,
  START_RESULTS,
  type StartReceipt,
  type StartResult,
  verifyStartReceipt,
} from "@intraverse/se-client-signing";

import type { GameKind } from "./seeded-checks.ts";

/** A receipt that passed (W-86): the engine's, for this round and this start. */
export type CheckedReceipt = {
  readonly message: StartReceipt;
  readonly signature: Hex;
};

const isStartResult = (value: unknown): value is StartResult =>
  (START_RESULTS as readonly unknown[]).includes(value);

const isWord = (value: unknown): value is Bytes32 =>
  typeof value === "string" && /^0x[0-9a-fA-F]{64}$/u.test(value);

/**
 * W-86's receipt check on a value of unknown shape (a start's answer, or a
 * Snapshot's receipt): the engine's signature under the same domain, for this
 * round, naming the start the shell signed (`startHash`). `undefined` for
 * anything else: a malformed value, another start, a signature that is not the
 * engine's. An answer with no signed receipt is no receipt.
 */
export const checkReceipt = (
  receipt: unknown,
  expected: {
    readonly domain: Domain;
    readonly signer: Address;
    readonly round: Bytes32;
    readonly startHash: Bytes32;
  },
): CheckedReceipt | undefined => {
  if (typeof receipt !== "object" || receipt === null) return undefined;
  const { start, standing, result, receivedAt, signature } =
    receipt as Readonly<Record<string, unknown>>;
  if (
    !isWord(start) ||
    !isWord(standing) ||
    !isStartResult(result) ||
    typeof receivedAt !== "number" ||
    !Number.isSafeInteger(receivedAt) ||
    receivedAt < 0 ||
    typeof signature !== "string" ||
    !sameHex(start, expected.startHash)
  ) {
    return undefined;
  }
  const message: StartReceipt = {
    round: expected.round,
    start,
    standing,
    result,
    receivedAt: String(receivedAt),
  };
  try {
    return verifyStartReceipt(
      expected.domain,
      message,
      signature,
      expected.signer,
    )
      ? Object.freeze({ message, signature: signature as Hex })
      : undefined;
  } catch {
    return undefined;
  }
};

/** What W-86 does with a verified receipt's `result`. */
export type ReceiptOutcome =
  | "accepted"
  /** Late, or not open after the deadline: the refused state. */
  | "refused"
  /** The engine's own signed answer contradicts the start the shell sent. */
  | "failed";

export const receiptOutcome = (
  receipt: StartReceipt,
  deadline: number,
): ReceiptOutcome => {
  if (receipt.result === 1) return "accepted";
  if (receipt.result === 2) return "refused";
  // Seed mismatch (3), second start (4): the engine contradicts the start. Not
  // open (5) is only a refusal when it came after the deadline.
  if (receipt.result === 5 && BigInt(receipt.receivedAt) > BigInt(deadline)) {
    return "refused";
  }
  return "failed";
};

/** Why the reveal check failed (W-87). */
export type RevealFailure =
  /** `H(s)` is not the commitment's. */
  | "secret"
  /** A config round's seed hash is not the hash of the recomputed round seed. */
  | "seed-hash";

/**
 * W-87's check at the round's end: `H(s)` against the commitment's, and the
 * round seed recomputed from the round id, `s`, and `p`, for every game. A
 * config game's seed hash is compared with the Snapshot's `seedHash`, and an
 * ended round without one fails. A book game has no published seed to compare
 * with: its outcome and payout are recomputed from the round seed and the
 * package on the verify page (V-19), as the shell holds no package table.
 * `undefined` when it holds.
 */
export const checkReveal = (input: {
  readonly kind: GameKind;
  readonly round: Bytes32;
  readonly secret: Bytes32;
  readonly secretHash: Bytes32;
  readonly playerSeed: Bytes32;
  readonly seedHash: Bytes32 | undefined;
}): RevealFailure | undefined => {
  try {
    if (!sameHex(hashRoundSecret(input.secret), input.secretHash)) {
      return "secret";
    }
    const seed = roundSeed(input.round, input.secret, input.playerSeed);
    if (input.kind === "config") {
      if (input.seedHash === undefined) return "seed-hash";
      if (!sameHex(hashRoundSeed(seed), input.seedHash)) return "seed-hash";
    }
    return undefined;
  } catch {
    return "secret";
  }
};
