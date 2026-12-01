// Test-only: the reference reveals of the fairness kernel's public vectors
// (the block value, secret, seed, and seed hash of `kernel/public/v1/seed`
// `reference`, that secret's commitment from `kernel/public/v1/round-secret-hash`,
// and Coin Flip's (2, 1) losing index at step 0 from the n = 2, k = 1 chain of
// `kernel/public/v1/derive`), as the checks of V-12 take them.

import type { Hash32 } from "../hex.ts";
import {
  expectedSteps,
  field,
  type KernelVector,
  vectorsOf,
} from "./kernel-vectors.ts";

export const vector = (set: string, id: string): KernelVector => {
  const found = vectorsOf(set).find(v => v.id === `kernel/public/v1/${id}`);
  if (found === undefined) throw new TypeError(`no vector ${id}`);
  return found;
};

export const hash = (hex: string): Hash32 => `0x${hex}`;

export const reference = vector("seed", "seed/reference");
export const BLOCK_VALUE = hash(
  field(reference.input, "blockValue", reference.id),
);
export const ROUND_SECRET = hash(
  field(reference.input, "secret", reference.id),
);
export const SEED = hash(field(reference.expected, "seed", reference.id));
export const SEED_HASH = hash(
  field(reference.expected, "seedHash", reference.id),
);

const commitment = vector("round-secret-hash", "round-secret-hash/reference");
if (
  field(commitment.input, "secret", commitment.id) !==
  field(reference.input, "secret", reference.id)
)
  throw new TypeError("the commitment vector names another secret");
export const ROUND_SECRET_HASH = hash(
  field(commitment.expected, "roundSecretHash", commitment.id),
);

const chain = vector("derive", "derive/deepest-chain-25");
if (field(chain.input, "seed", chain.id) !== SEED.slice(2))
  throw new TypeError("the derive chain is under another seed");

/** Coin Flip's losing index for the reference seed: step 0 of the n = 2 chain. */
export const LOSING = expectedSteps(chain)[0]?.losers[0] ?? -1;
