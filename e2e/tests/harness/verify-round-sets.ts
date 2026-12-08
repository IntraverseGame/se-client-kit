// The rounds the verify page's harness (verify-page.ts) can be configured
// for, and the pins of the configuration each needs:
// - `canned`: the vendored round (verify-rounds.ts);
// - `recorded`: the backend's recorded rounds (recorded-rounds.ts);
// - `book`: the canned book rounds (verify-book-rounds.ts, #156), the vendored
//   round's pins.

import type { RoundPins } from "./environment-config.ts";
import { recordedPins } from "./recorded-rounds.ts";
import { ROUND_PINS } from "./round-vector.ts";

export type VerifyRounds = "canned" | "recorded" | "book";

/** The pins of the page's configuration for `rounds`. */
export const pinsFor = (rounds: VerifyRounds): RoundPins =>
  rounds === "recorded" ? recordedPins() : ROUND_PINS;
