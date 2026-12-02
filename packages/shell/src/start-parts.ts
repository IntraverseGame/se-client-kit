// The session's parts of every signed start (W-77 to W-79), made once at open
// and kept in memory only: the clock, the kit's slot read over the `solana`
// source's endpoints, the client seed store, and the mode's cost lookup.

import type { RandomSource } from "@intraverse/se-client-signing";

import {
  BASE_MODE_COST,
  createSeedStore,
  type ModeCost,
  type SeedStore,
} from "./start-inputs.ts";
import {
  createSlotSampler,
  type SlotSampler,
  type SlotSamplerOptions,
} from "./start-slot.ts";

/** The session's parts of every signed start (book-start.ts). */
export type SignedStartParts = {
  /** The session's id from the redeem. */
  readonly sessionId: string;
  readonly clock: { readonly now: () => number };
  /** The kit's slot read, or `undefined` with no `solana` source. */
  readonly slots: SlotSampler | undefined;
  readonly seeds: SeedStore;
  readonly modeCost: ModeCost;
};

/** What the session opens its signed-start parts with (play-session.ts). */
export type SignedStartInputs = SlotSamplerOptions & {
  readonly clock: SignedStartParts["clock"];
  /** The client seed's random source; `crypto.getRandomValues` by default. */
  readonly seedRandom?: RandomSource;
  /** The mode's cost lookup; the base mode's cost, 1, by default (W-50). */
  readonly modeCost?: ModeCost;
};

/** The session's signed-start parts, made once at open (memory only). */
export const createSignedStartParts = (
  inputs: SignedStartInputs,
  sessionId: string,
): SignedStartParts =>
  Object.freeze({
    sessionId,
    clock: inputs.clock,
    slots: createSlotSampler(inputs),
    seeds: createSeedStore(inputs.seedRandom),
    modeCost: inputs.modeCost ?? BASE_MODE_COST,
  });
