// What refused a player-seed round, as data (W-81's rule, W-88): the check and
// its reason or the receipt's result, never a claim about fairness.

import type { SeededFailure } from "./round-input.ts";

export const failureData = (failure: SeededFailure): string => {
  switch (failure.check) {
    case "commitment":
    case "reveal":
    case "agreement": {
      return `${failure.check}: ${failure.reason}`;
    }
    case "receipt": {
      return `receipt: ${String(failure.result)}`;
    }
    default: {
      return failure.check;
    }
  }
};
