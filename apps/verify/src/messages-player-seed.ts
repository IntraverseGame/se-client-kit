// The page's text of a qualified "matches" (V-6a) and of a `player-seed`
// round (V-37, V-38), beside `messages.ts`.

export const PLAYER_SEED_MESSAGES = {
  // V-6a: a canceled book round's "matches", whose cancel no signed action
  // authenticates.
  "matchesCancel.heading":
    "This round matches its evidence, but its cancellation is not authenticated",
  "matchesCancel.text":
    "Every check that applies to this round was recomputed in your browser and matches. The round was canceled, but this page found no cancel signed by the round's key, so it does not establish that the player canceled it.",

  // V-38: a `player-seed` round's "matches", qualified by the checks that
  // could not be run from the player's side, and its other not-recomputable
  // states (V-37). Staging drafts, for the human's review.
  "matchesPartial.heading":
    "This round matches its evidence, but not every check ran:",
  "matchesPartial.text": "Not run:",
  "playerSeedResult.heading": "This round's result was not recomputed",
  "playerSeedResult.text":
    "The checks below are what this page recomputed. The commitment, the secret, or the result (checks 12, 16, and 17) could not be run for this round, and each says why, so no result of this round is established.",
  "unknownRuleSet.heading": "This round cannot be recomputed",
  "unknownRuleSet.text":
    "This page does not implement the rule set this round started under. Nothing was recomputed for it. Rule set:",
  "evidence.unreadable":
    "The evidence in the link could not be read, so this page ignored it and checked the round on the engine's data alone.",
} as const;
