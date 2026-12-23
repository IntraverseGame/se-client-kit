// Checks 17 and 18 of a `player-seed` round (V-38): the round seed recomputed
// from the round id, `s`, and the player's seed, and the result from it, and,
// for a refused or cancelled book round, what the round would have paid.
//
// Check 17 is the kernel's derivation over the round seed: the whole board for
// a config game (the played rows compared with the replay, the rows after them
// shown, V-12a), the drawn row and its payout for a book game (V-19). No block
// is read: the seed is the player's own and the engine's secret (RFC-009).

import {
  type Bytes32,
  hashRoundSeed,
  roundSeed,
} from "@intraverse/se-client-signing";

import {
  adding,
  type CheckResult,
  compare,
  notChecked,
  settled,
} from "./check-result.ts";
import type { Comparison } from "./fairness-checks.ts";
import { configResult } from "./player-seed-config-result.ts";
import { drawResult } from "./player-seed-draw.ts";
import { hx, playerSeedOf, type SeedFacts } from "./player-seed-facts.ts";
import { isKnownKernel } from "./round-report.ts";
import { byBytes } from "./signed-hash.ts";

const none = (note: string): SeedResult => ({ result: notChecked(17, note) });

/** What check 17 leaves for the checks that follow it. */
export type SeedResult = {
  readonly result: CheckResult;
  /** The round seed, when it was derived. */
  readonly seed?: Bytes32;
  /** Its hash, or the hash the engine served when no seed was derived. */
  readonly seedHash?: string | undefined;
};

/**
 * Check 17. `ended` is the round's status having ended; a round that has not
 * waits for its secret, and a round with no accepted start has no player seed
 * to derive from.
 */
const derive = async (
  f: SeedFacts,
  ended: boolean,
  signal?: AbortSignal,
): Promise<SeedResult> => {
  const c = f.commitment;
  if (c === undefined || f.pair === undefined) {
    return none("It needs the commitment and its domain (check 12).");
  }
  if (!isKnownKernel(f.evidence.kernelVersion)) {
    return none("It cannot be recomputed for this round.");
  }
  const s = f.evidence.reveal?.roundSecret;
  if (!ended) return none("It waits for the round's end.");
  if (s === undefined)
    return none("The engine published no secret for this round.");
  const start = f.accepted?.start;
  if (start === undefined) {
    return none(
      "The engine accepted no start, so no player seed fixes the round seed.",
    );
  }
  const p = playerSeedOf(start.fresh, start.typed);
  if (p === undefined) {
    return {
      result: settled(17, [compare("player seed", "well formed")], {
        note: "The accepted start's seed parts were refused.",
      }),
    };
  }
  const seed = roundSeed(hx(c.round), hx(s), p);
  const { evidence } = f;
  const extras: Comparison[] = [
    ...(evidence.reveal?.seed === undefined
      ? []
      : [byBytes("seed (reveal.seed)", seed, evidence.reveal.seed)]),
    ...(evidence.fairnessProof?.seedHash === undefined
      ? []
      : [
          byBytes(
            "seedHash",
            hashRoundSeed(seed),
            evidence.fairnessProof.seedHash,
          ),
        ]),
    ...(evidence.playerSeed?.openedSeedHash === undefined
      ? []
      : [
          byBytes(
            "markReadyAuth.seedHash",
            hashRoundSeed(seed),
            evidence.playerSeed.openedSeedHash,
          ),
        ]),
    ...(evidence.playerSeed?.records?.seedHash === undefined
      ? []
      : [
          byBytes(
            "records.seedHash",
            hashRoundSeed(seed),
            evidence.playerSeed.records.seedHash,
          ),
        ]),
  ];
  const withSeed = (r: CheckResult): SeedResult => ({
    result: adding(r, extras),
    seed,
  });

  if (evidence.book !== undefined) {
    return withSeed(
      await drawResult(f, evidence, evidence.book, c.round, seed, signal),
    );
  }
  const made = await configResult(f, c.currency, c.stake, seed);
  return typeof made === "string" ? none(made) : withSeed(made);
};

export const checkResult = async (
  f: SeedFacts,
  ended: boolean,
  signal?: AbortSignal,
): Promise<SeedResult> => {
  const r = await derive(f, ended, signal);
  return {
    ...r,
    seedHash:
      r.seed === undefined
        ? (f.evidence.playerSeed?.openedSeedHash ??
          f.evidence.playerSeed?.records?.seedHash)
        : hashRoundSeed(r.seed),
  };
};
