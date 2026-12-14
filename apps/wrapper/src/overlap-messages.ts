// The texts of overlapping book rounds (W-100, RFC-011): the notice when every
// place of the depth is taken, the note of a round the page gave up, the
// heading and note of a round that ended at its receipt with no result, the
// announcement of each released result, and the menu's list of the page's
// ended rounds. Per language, like messages.ts, whose catalogue they join.
// Plain words: a round id beside them is data, never markup.

export type OverlapMessageKey =
  | "error.roundsFull"
  | "detail.givenUp"
  | "status.endedAtReceipt"
  | "detail.endedAtReceipt"
  | "announce.roundResult"
  | "announce.round"
  | "menu.recentRounds"
  | "menu.recentNone";

export const EN_OVERLAP: Readonly<Record<OverlapMessageKey, string>> = {
  "error.roundsFull":
    "Your earlier bets are still being prepared. Bet again once one is shown.",
  "detail.givenUp":
    "This round was not prepared in time. No bet was signed for it.",
  "status.endedAtReceipt": "Round over",
  "detail.endedAtReceipt":
    "Result not shown here — open the verify link to check it.",
  "announce.roundResult": "Result of round",
  "announce.round": "Round",
  "menu.recentRounds": "Recent rounds",
  "menu.recentNone": "No ended rounds yet.",
};
