// The chain's half of a batched record (V-47, items 5 and 6): the batch's root
// in the `RecordRootRegistry`, and the terms a config registry holds, each one
// call and compared with what the engine signed.

import type { ChainReadDeps } from "./chain-read.ts";
import { compare } from "./check-result.ts";
import type { Comparison } from "./fairness-checks.ts";
import type { SeedFacts } from "./player-seed-facts.ts";
import { readContract } from "./record-read.ts";
import {
  decodeGameTerms,
  decodeRootOf,
  gameTermsCalldata,
  rootOfCalldata,
  type StoredRoot,
} from "./root-codec.ts";
import type { BatchHeadEvidence } from "./round-evidence-records.ts";
import type { SeedCommitmentEvidence } from "./round-evidence-seed.ts";
import { byBytes } from "./signed-hash.ts";

/** One root as the contract holds it, beside its signed head. */
export type RootOnChain = {
  readonly stored: StoredRoot;
  readonly comparisons: readonly Comparison[];
};

/** `absent` for a root the contract does not hold; `undefined` for no answer. */
export const readRoot = async (
  deps: ChainReadDeps,
  f: SeedFacts,
  contract: string,
  registry: string,
  head: BatchHeadEvidence,
  signal?: AbortSignal,
): Promise<RootOnChain | "absent" | undefined> => {
  const stored = decodeRootOf(
    await readContract(
      deps,
      f,
      contract,
      rootOfCalldata(registry, head.root),
      signal,
    ),
  );
  if (stored === undefined) return undefined;
  if (stored.seq === 0n) return "absent";
  return {
    stored,
    comparisons: [
      compare("root on chain", "in force", stored.isVoid ? "void" : "in force"),
      compare("root on chain, seq", String(head.seq), String(stored.seq)),
      compare(
        "root on chain, records in the batch",
        String(head.leafCount),
        String(stored.leafCount),
      ),
    ],
  };
};

/** The registered terms against the commitment's; `undefined` for no answer. */
export const readTerms = async (
  deps: ChainReadDeps,
  f: SeedFacts,
  registry: string,
  c: SeedCommitmentEvidence,
  signal?: AbortSignal,
): Promise<Comparison | undefined> => {
  const terms = decodeGameTerms(
    await readContract(
      deps,
      f,
      registry,
      gameTermsCalldata(c.gameId, c.gameVersion),
      signal,
    ),
  );
  return terms === undefined
    ? undefined
    : byBytes("termsHash (registered)", c.termsHash, terms);
};
