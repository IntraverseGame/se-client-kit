// The signed-start book round the fake verify API serves (V-24, VT-21): the
// canned book round (verify-book-rounds.ts) written over the vendored
// `player-start/v1` round (signed-start-round.ts): its round id, its bet (the
// stake, in USD) and payout, its package, drawn index, and `resultHash`, its
// secret's commitment and reveal, the seed of `kernel/public/v1/book-seed`
// (the harness's own SHA-256, `bookSeed`, over the start's round, blockhash,
// and client seed and the round's secret), and its signed start, published as
// `signedStart` and as the one entry of `receivedStarts`, with `book.actionKey`
// the vector's signer. No vendored vector is a verify API body; these are the
// vectors' values, written in the document's shape, so the page's check 11
// recovers the vector's signature to its signer.
//
// The vector's slot (2^63 + 1) is above what the page reads on a chain (2^53 -
// 1, the JSON-RPC integer it can send): check 6 does not read it and is not
// verified, and checks 5 and 7 stand on the reveal. `entropy` names the
// `solana` source, cluster 101, with the signed blockhash as its value and the
// `produced-slot` read's slot as its block (the document's integer).
//
// A tampered copy changes one field: the signed `stake`, which no longer equals
// the bet and no longer recovers to the signer; or `book.actionKey`, so the
// signature recovers to another signer.

import { SOLANA_CLUSTER, SOLANA_SOURCE } from "./environment-config.ts";
import { bookSeed, START_ROUND, VECTOR_START } from "./signed-start-round.ts";
import { solanaLedger } from "./solana-ledger.ts";
import { bookRound } from "./verify-book-rounds.ts";

type Json = Record<string, unknown>;

const record = (body: Json, key: string): Json => {
  const value = body[key];
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`the canned book round has no ${key}`);
  }
  return value as Json;
};

export const SIGNED_START_ROUND_ID = START_ROUND.roundId;

/** What a tampered copy changes. */
export type SignedStartTamper = "stake" | "signer";

/** The signed-start book round as the verify API's body, matching or tampered. */
export const signedStartRound = (tamper?: SignedStartTamper): Json => {
  const body = bookRound("book-lifecycle-won");
  const row = { index: START_ROUND.drawnIndex, multiplierMilli: "0" };
  const start = {
    playerStart: {
      ...VECTOR_START,
      ...(tamper === "stake"
        ? { stake: (BigInt(VECTOR_START.stake) - 1n).toString() }
        : {}),
    },
    signature: START_ROUND.signature,
  };
  const seed = bookSeed({
    round: VECTOR_START.round,
    blockhash: VECTOR_START.blockhash,
    secret: START_ROUND.roundSecret,
    clientSeed: VECTOR_START.clientSeed,
  });
  return {
    ...body,
    roundId: START_ROUND.roundId,
    status: "won",
    game: { ...record(body, "game"), packageHash: START_ROUND.packageHash },
    bet: {
      amount: VECTOR_START.stake,
      currency: START_ROUND.currency,
      decimals: 2,
    },
    payout: {
      amount: START_ROUND.payoutAmount,
      currency: START_ROUND.currency,
      decimals: 2,
    },
    commitment: { roundSecretHash: VECTOR_START.secretHash },
    entropy: {
      source: SOLANA_SOURCE,
      chainId: SOLANA_CLUSTER,
      block: Number(solanaLedger("produced-slot").slot),
      value: VECTOR_START.blockhash,
    },
    reveal: { roundSecret: START_ROUND.roundSecret, seed },
    recomputed: { kind: "won", steps: [], draw: { ...row } },
    book: {
      ...record(body, "book"),
      drawn: { ...row },
      actionKey:
        tamper === "signer" ? `0x${"4f".repeat(20)}` : START_ROUND.actionKey,
      resultHash: START_ROUND.resultHash,
    },
    signedStart: start,
    receivedStarts: [structuredClone(start)],
  };
};

/** The matching round with no `book.resultHash`: check 11 compares no binding. */
export const unboundResultRound = (): Json => {
  const body = signedStartRound();
  const { resultHash: _absent, ...book } = record(body, "book");
  return { ...body, book };
};
