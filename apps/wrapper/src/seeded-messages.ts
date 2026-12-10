// The texts of the player-seed rule set (W-83 to W-90, W-98, W-99, OQ-20: PROVISIONAL):
// the round rules, the refused and failed-round states, the refusals of a bet,
// the balance line while it is updating (W-34, W-86), the session-ended page,
// and a new launch's wait. Per language, like
// messages.ts, whose catalogue they join. Plain words: no claim about fairness
// (W-81's rule); what refused a round is shown beside them as data.

export type SeededMessageKey =
  | "rules.title"
  | "rules.start"
  | "rules.reload"
  | "rules.paying"
  | "state.roundFailed"
  | "state.roundFailedDetail"
  | "state.evidenceFailed"
  | "state.evidenceFailedDetail"
  | "state.failedBy"
  | "state.finishing"
  | "state.finishingDetail"
  | "state.kept"
  | "round.refusedLate"
  | "detail.reloadAbandons"
  | "label.balanceUpdating"
  | "error.evidenceFull"
  | "error.oldRuleRefused"
  | "error.roundFailed"
  | "error.PREVIOUS_ROUND_SETTLING"
  | "error.RECORDS_BEHIND"
  | "action.downloadEvidence"
  | "pop.seedTitle"
  | "pop.seedCommitment"
  | "pop.seedStart"
  | "pop.seedReceipt"
  | "pop.seedSecret"
  | "pop.seedRound"
  | "seed.partYours"
  | "seed.partGenerated"
  | "seed.none"
  | "seed.answered"
  | "fail.player-seed";

export const EN_SEEDED: Readonly<Record<SeededMessageKey, string>> = {
  "rules.title": "Round rules",
  "rules.start":
    "A round must start within five minutes. A start that arrives after that is refused, the round is cancelled, and your stake is returned.",
  "rules.reload":
    "Reloading this page abandons a round in play. Its key is lost, and the game ends the round by its rules.",
  "rules.paying":
    "If your last round is still being paid, a new bet is refused with a message, and nothing is reserved.",
  "state.roundFailed": "This round failed its check",
  "state.roundFailedDetail":
    "No more bets are taken on this page. You can verify the round or keep its evidence. Reload to play again.",
  "state.evidenceFailed": "Your round could not be saved",
  "state.evidenceFailedDetail":
    "This browser could not keep the record of your round, so nothing more is signed. Reload to play again.",
  "state.failedBy": "What refused it:",
  "state.finishing": "Finishing your last round",
  "state.finishingDetail":
    "Your last round is being finished before the game opens.",
  "state.kept": "Rounds kept in this browser",
  "round.refusedLate":
    "The start did not arrive in time; the round is cancelled and your stake is returned.",
  "detail.reloadAbandons": "Reloading now abandons this round.",
  "label.balanceUpdating": "Updating…",
  "error.evidenceFull":
    "This browser has no room to keep the record of another round, so no bet was placed. Relaunch the game to clear it.",
  "error.oldRuleRefused": "This game is not available right now.",
  "error.roundFailed":
    "A round on this page failed its check, so no more bets are taken. Reload to continue.",
  "error.PREVIOUS_ROUND_SETTLING":
    "Your last round is still being paid. Try again in a moment; nothing was reserved.",
  "error.RECORDS_BEHIND":
    "New rounds are paused for a moment. Try again shortly.",
  "action.downloadEvidence": "Download evidence",
  "pop.seedTitle": "Your seed",
  "pop.seedCommitment":
    "The engine's commitment is signed by it and matches your bet",
  "pop.seedStart":
    "Your seed is in the start you signed, and its hash matches your bet",
  "pop.seedReceipt": "The engine's receipt is signed and names your start",
  "pop.seedSecret": "The revealed secret matches the commitment",
  "pop.seedRound": "The round seed and its hash match after the reveal",
  "seed.partYours": "Your part",
  "seed.partGenerated": "Generated part",
  "seed.none": "none",
  "seed.answered": "The engine answered this start:",
  "fail.player-seed":
    "The engine's commitment, receipt, or revealed seed did not match.",
};
