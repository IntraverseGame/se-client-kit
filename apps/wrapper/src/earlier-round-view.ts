// An earlier page's round at `idle` (W-40a, #247; OQ-12 to OQ-18): what the
// redeem answer named of the player's latest round of the game, a note in the
// bar's status area at `idle` until a round of this page shows. Its words are
// the backend's status as of the launch, led by "As of launch". An ended
// round shows its own formatted payout if available, without a verdict:
// the earlier stake is unknown and amounts are never compared or converted.
// The round id, its copy control, and the verify page's link (W-39, OQ-18) are
// in the round line, built from the round id as for the Wrapper's own rounds.

import type { Builder, Child } from "./dom.ts";
import type { EarlierRound } from "./earlier-round-input.ts";
import type { Messages } from "./messages.ts";
import { amountText, shownPayout } from "./round-amounts.ts";
import { roundIdAndVerify } from "./round-id-view.ts";
import type { ViewOptions } from "./view-options.ts";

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
      const payout = shownPayout(round);
      const amount =
        payout === undefined
          ? ""
          : ` ${m["label.payout"]}: ${amountText(payout)}`;
      return withTimeLimit(m, round, `${m["earlier.ended"]}${amount}`);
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
