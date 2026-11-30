// The canned rounds of check 10's browser rows (V-23) that change what the
// matching round's signed actions or replay say (`verify-rounds.ts`).

import { matchingRound } from "./verify-rounds.ts";

type Json = Record<string, unknown>;

/**
 * The matching round without its signed cancel: nothing signed to check, so
 * check 10 is "not checked" and the round is V-8's `actions-not-checked` (V-23:
 * a `canceled` round with no action, OQ-SA8).
 */
export const noActionRound = (): Json => {
  const { transcriptHash: _head, ...round } = matchingRound();
  return { ...round, actions: [] };
};

/**
 * The matching round whose replay played a step the signed path did not (the
 * signed list is only a cancel): item 9 of check 10 fails, naming both values,
 * and the other checks still match.
 */
export const replayDisagreesRound = (): Json => {
  const round = matchingRound();
  return {
    ...round,
    recomputed: {
      kind: "none",
      steps: [{ node: 0, option: 1, losers: [0], survived: false }],
    },
  };
};
