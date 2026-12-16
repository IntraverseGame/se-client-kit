// Test-only. PAGE-WRITTEN FIXTURES (glue only) for a `player-seed` round
// (V-38): no vendored vector is a verify API body for that rule set, so the body
// is built here from the vendored `player-start/v2` vectors (the commitment, the
// start by the action key, and the receipts by the runtime key, all under the
// vendored registry domains) and the page's own kernel (the round seed, the
// drawn row, and the payout it settles with, each pinned by its own vendored
// vectors). The opening record is rebuilt from the vector's `record` and must
// hash to the commitment's `recordHash`.

import { hashRoundSeed, roundSeed } from "@intraverse/se-client-signing";

import { baseBetOf } from "../book-fairness.ts";
import { bytesFromHash, hashFromBytes } from "../hex.ts";
import { kernelFor } from "../kernels.ts";
import type { RoundEvidence } from "../round-evidence.ts";
import { resultHashOf } from "../start-signature-check.ts";
import { tableCommitment } from "../table-commitment.ts";
import { parseEvidence } from "../verify-body.ts";
import { BOOK_TABLE } from "./book-body.ts";
import { HASH, hexOf, SEED_ROUND_ID, seedCase } from "./player-seed-case.ts";

type Json = Record<string, unknown>;

/**
 * A won book round under the `player-seed` rule set as the verify API's body:
 * the vendored commitment, start, and receipt, the page-computed round seed,
 * row, and payout, and a table whose commitments the page computes. `mutate`
 * edits the body before it is read.
 */
export const seededBookBody = async (
  mutate?: (body: Json) => void,
  signing?: Parameters<typeof seedCase>[1],
): Promise<Json> => {
  const c = seedCase("book", signing);
  const kernel = kernelFor(1);
  if (kernel === undefined) throw new TypeError("no kernel 1");
  const p = hexOf(c.start, "fresh");
  const seed = roundSeed(
    hexOf(c.commitment, "round") as `0x${string}`,
    c.secret as `0x${string}`,
    p as `0x${string}`,
  );
  const rows = BOOK_TABLE.table.map(r => ({
    id: BigInt(r.id),
    weight: BigInt(r.weight),
    multiplierMilli: BigInt(r.multiplierMilli),
  }));
  const commitment = await tableCommitment(
    rows.map(({ id, weight, multiplierMilli }) => ({
      id,
      weight,
      payoutMultiplier: multiplierMilli / 10n,
    })),
  );
  const drawn = kernel.bookDraw(bytesFromHash(seed) as Uint8Array, rows);
  const bet = 25_000_000n;
  const payout = kernel.bookPayout(baseBetOf(bet, "1"), drawn.multiplierMilli);
  const row = {
    index: Number(drawn.index),
    multiplierMilli: drawn.multiplierMilli.toString(),
  };
  const status = drawn.multiplierMilli > 0n ? "won" : "lost";
  const body: Json = {
    roundId: SEED_ROUND_ID,
    status,
    closed: true,
    kernel: {
      name: "the SuperEngine fairness kernel",
      version: 1,
      vectorSets: [],
    },
    game: {
      gameCode: "book-game",
      gameId: 7,
      gameVersion: 2,
      packageHash: hexOf(c.commitment, "termsHash"),
    },
    shape: [],
    bet: { amount: bet.toString(), currency: "USD", decimals: 6 },
    payout: { amount: payout.toString(), currency: "USD", decimals: 6 },
    reveal: { roundSecret: c.secret, seed },
    actions: [],
    recomputed: { kind: status, steps: [], draw: { ...row } },
    book: {
      mode: "base",
      drawn: { ...row },
      cost: BOOK_TABLE.cost,
      merkleRoot: hashFromBytes(commitment.merkleRoot),
      entryCount: Number(commitment.entryCount),
      totalWeight: commitment.totalWeight.toString(),
      table: BOOK_TABLE.table,
      actionKey: hexOf(c.commitment, "actionKey").toLowerCase(),
      resultHash: resultHashOf(
        hexOf(c.commitment, "round"),
        hexOf(c.commitment, "termsHash"),
        drawn.index,
        payout,
        hexOf(c.start, "digest"),
      ),
    },
    checks: [],
    startRule: "player-seed",
    playerSeed: {
      commitment: c.commitment,
      openingRecord: c.record,
      starts: [{ start: c.start, receipt: c.receipt }],
    },
  };
  mutate?.(body);
  return body;
};

/**
 * A lost one-step, two-option config round under the `player-seed` rule set:
 * the vendored `typed-0-bytes` commitment (config registry), start, and
 * receipt, the page-computed round seed and losing option, and no signed
 * actions (check 10 is not run on it). `mutate` edits the body before it is
 * read.
 */
export const seededConfigBody = (mutate?: (body: Json) => void): Json => {
  const c = seedCase("config");
  const kernel = kernelFor(1);
  if (kernel === undefined) throw new TypeError("no kernel 1");
  const seed = roundSeed(
    hexOf(c.commitment, "round") as `0x${string}`,
    c.secret as `0x${string}`,
    hexOf(c.start, "fresh") as `0x${string}`,
  );
  const [loser] = kernel.stepsDerive(bytesFromHash(seed) as Uint8Array, [
    { n: 2, k: 1 },
  ])[0]?.losers ?? [0];
  const body: Json = {
    roundId: SEED_ROUND_ID,
    status: "lost",
    closed: true,
    kernel: {
      name: "the SuperEngine fairness kernel",
      version: 1,
      vectorSets: [],
    },
    game: {
      gameCode: "coin-flip",
      gameId: 7,
      gameVersion: 2,
      packageHash: HASH("aa"),
      terms: {
        nodes: [{ options: 2, losers: 1, next: [] }],
        houseEdgeWad: "20000000000000000",
        maxMultiplierMilli: 1_000_000,
      },
    },
    shape: [],
    bet: { amount: "25000000", currency: "USD", decimals: 6 },
    payout: { amount: "0", currency: "USD", decimals: 6 },
    seedHash: hashRoundSeed(seed),
    reveal: { roundSecret: c.secret, seed },
    actions: [],
    recomputed: {
      kind: "lost",
      steps: [{ node: 0, option: loser, losers: [loser], survived: false }],
    },
    checks: [],
    startRule: "player-seed",
    playerSeed: {
      commitment: c.commitment,
      openingRecord: c.record,
      starts: [{ start: c.start, receipt: c.receipt }],
    },
  };
  mutate?.(body);
  return body;
};

export const seededConfigEvidence = (
  mutate?: (body: Json) => void,
): RoundEvidence => {
  const evidence = parseEvidence(seededConfigBody(mutate));
  if (evidence === undefined) throw new TypeError("the body does not validate");
  return evidence;
};

/** The same round, read as the page reads a body. */
export const seededBookEvidence = async (
  mutate?: (body: Json) => void,
): Promise<RoundEvidence> => {
  const evidence = parseEvidence(await seededBookBody(mutate));
  if (evidence === undefined) throw new TypeError("the body does not validate");
  return evidence;
};
