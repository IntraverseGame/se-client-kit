// An earlier page's round at `idle` (W-40a, #247; OQ-12 to OQ-18): what the
// redeem answer named of the player's latest round of the game, a note in the
// bar's status area at `idle` until a round of this page shows. Its words are
// the backend's status as of the launch, led by "As of launch", and never a
// verdict the Wrapper cannot check: the earlier round's stake is unknown, so a
// result is worded as W-31 words a round the shell does not hold, and a payout
// above 0 reads "Round over" on `won` and `lost` alike (OQ-13). The payout is its
// own `formatted`, in that round's own currency, never compared or converted.
// The round id, its copy control, and the verify page's link (W-39, OQ-18) are
// in the round line, built from the round id as for the Wrapper's own rounds.

import { unitsOf } from "./bet-options.ts";
import type { Builder, Child } from "./dom.ts";
import type { EarlierRound } from "./earlier-round-input.ts";
import type { Messages } from "./messages.ts";
import { resultWords, shownPayout } from "./round-amounts.ts";
import { roundIdAndVerify } from "./round-id-view.ts";
import type { ViewOptions } from "./view-options.ts";

/**
 * The heading of a `won` or `lost` earlier round's result (OQ-13): W-31's
 * unknown-stake rule row by row, except that a payout above 0 on a `lost` round
 * reads "Round over" too, never "You lost" beside money paid.
 */
const resultHeading = (round: EarlierRound): keyof Messages | undefined => {
  const paid = round.payout === undefined ? undefined : unitsOf(round.payout);
  if (paid !== undefined && paid > 0n) return "status.settled";
  return resultWords(round)?.heading;
};

/** `closeReason: "expired"` adds the time limit's line (W-33, W-40a). */
const withTimeLimit = (
  m: Messages,
  round: EarlierRound,
  words: string,
): string =>
  round.closeReason === "expired" ? `${words} ${m["detail.expired"]}` : words;

/** The note's words for the earlier round's status (W-40a, OQ-13). */
export const earlierRoundDetail = (
  m: Messages,
  round: EarlierRound,
): string => {
  switch (round.status) {
    case "starting":
    case "active":
    case "resolving": {
      return m[`earlier.${round.status}` as const];
    }
    case "canceled": {
      return withTimeLimit(m, round, m["earlier.canceled"]);
    }
    default: {
      const heading = resultHeading(round);
      const payout = shownPayout(round);
      const result = heading === undefined ? "" : ` ${m[heading]}.`;
      const amount =
        payout === undefined
          ? ""
          : ` ${m["label.payout"]}: ${payout.formatted}`;
      return withTimeLimit(m, round, `${m["earlier.ended"]}${result}${amount}`);
    }
  }
};

/** The earlier round's id with its copy control and the verify link (W-39). */
export const earlierRoundLine = (
  el: Builder,
  m: Messages,
  round: EarlierRound,
  options: ViewOptions,
  announce: (text: string) => void,
): Child[] => roundIdAndVerify(el, m, round.roundId, options, announce);
