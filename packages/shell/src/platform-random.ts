// The platform's random source for the player-seed rule set's `fresh` (W-83):
// `crypto.getRandomValues`, typed here because the kit compiles without the DOM
// library. Tests inject their own through the session's `seedRandom`.

import type { RandomSource } from "@intraverse/se-client-signing";

type GlobalWithCrypto = {
  readonly crypto: {
    readonly getRandomValues: (array: Uint8Array) => Uint8Array;
  };
};

export const platformRandom: RandomSource = length =>
  (globalThis as unknown as GlobalWithCrypto).crypto.getRandomValues(
    new Uint8Array(length),
  );
