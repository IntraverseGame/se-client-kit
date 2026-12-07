// The page's text (V-4 to V-14). The page is in English, the Wrapper's
// fallback language, in the first release: it has no session to take a
// language from (V-14). Every string is plain text; values from the network
// are added beside it as text nodes, never interpolated into markup.

export const MESSAGES = {
  "page.title": "Verify a round",

  "starting.heading": "Starting",
  "starting.text": "Reading this page's configuration.",

  "configError.heading": "This page is not configured correctly",
  "configError.text":
    "The verify page could not read a valid configuration, so it checked nothing and sent no request.",
  "configError.retryText":
    "The verify page could not load its configuration, so it checked nothing. Check your connection, then try again.",

  "form.heading": "Verify a round",
  "form.intro":
    "Paste a round id to recompute the round in your browser from its public evidence.",
  "form.label": "Round id",
  "form.hint": "A round id looks like 01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0d.",
  "form.error": "This is not a round id.",
  "form.submit": "Verify",

  "loading.heading": "Checking this round",
  "loading.text": "Checking this round.",

  "matches.heading": "This round matches its evidence",
  "matches.text":
    "Every check that applies to this round was recomputed in your browser and matches.",
  "matches.actions":
    "The round's action key signed these actions, in order. This page checked that none follows a losing pick, a last pick, or a cash-out and that a cancel is alone, but not that the list of signed actions is complete or any other closing rule. The key is not shown to be the player's.",
  "matches.actionsComplete":
    "The round's action key signed these actions, in order, and the engine's signed close statement names the last of them, so no later action was dropped. This page checked that none follows a losing pick, a last pick, or a cash-out and that a cancel is alone, but not any other closing rule or the close statement's result hash. The key is not shown to be the player's.",

  // V-6a: a canceled book round's "matches", whose cancel no signed action
  // authenticates.
  "matchesCancel.heading":
    "This round matches its evidence, but its cancellation is not authenticated",
  "matchesCancel.text":
    "Every check that applies to this round was recomputed in your browser and matches. The round was canceled, but this page found no cancel signed by the round's key, so it does not establish that the player canceled it.",

  "mismatch.heading": "This round does not match its evidence",
  "mismatch.text":
    "At least one check failed, so no result of this round is established. The failed checks are:",

  "chainUnverified.heading":
    "This round could not be verified against the chain",
  "chainUnverified.text":
    "The entropy chain could not be read well enough to check block N, so no result of this round is established.",

  "notEnded.heading": "This round has not ended yet",
  "notEnded.text":
    "The checks below are what could be checked so far. The rest waits for the round's end.",

  "voided.heading": "This round was voided",
  "voided.text":
    "The round did not run to an end and was voided. It will not change, so there is nothing to wait for. The checks below are what could be checked.",

  "refused.heading": "This round was refused",
  "refused.text":
    "The round was refused before any money moved. It will not change, so there is nothing to wait for. The checks below are what could be checked.",

  "unknownKernel.heading": "This round cannot be recomputed",
  "unknownKernel.text":
    "This page cannot recompute rounds of this kernel version. Nothing was derived for it. Kernel version:",

  "payoutNotRecomputed.heading":
    "This round's payout and status were not recomputed",
  "payoutNotRecomputed.text":
    "The checks below are what this page recomputed. It did not recompute the payout or the won, lost, or cashed-out status (check 7 says why). The steps and options played are the round's signed path, checked by check 10, but not that the list of signed actions is complete or any other closing rule. The result and the payout below are the verify API's, so the result is not established.",
  "payoutNotRecomputed.textComplete":
    "The checks below are what this page recomputed. It did not recompute the payout or the won, lost, or cashed-out status (check 7 says why). The steps and options played are the round's signed path, checked by check 10, and the engine's signed close statement names its last action, so no later action was dropped, but any other closing rule was not checked. The result and the payout below are the verify API's, so the result is not established.",

  "actionsNotChecked.heading": "This round's signed actions were not checked",
  "actionsNotChecked.text":
    "The checks below are what this page recomputed. It could not check the round's signed actions in full (check 10 says why), so the steps and options played are not established, and neither is the result.",

  "bookPayout.heading": "This round's payout and result were not recomputed",
  "bookPayout.text":
    "This page recomputed the round secret's commitment, block N, and the seed; the check called The draw says whether it also redrew the row, the table's commitment, the payout, and the won or lost label. It could not do so for this round, so the payout and the won or lost result below are the verify API's, and this page did not check them, so the result is not established.",

  "notFound.heading": "Round not found",
  "notFound.text": "The verification service has no round with this id:",

  "apiError.heading": "The verification service could not answer",
  "apiError.text":
    "The verification service answered with an error or an answer this page cannot read. Nothing is claimed about this round.",

  "unreachable.heading": "The verification service could not be reached",
  "unreachable.text":
    "No answer came from the verification service. Nothing is claimed about this round.",
  "unreachable.offline":
    "Your browser reports that it is offline. Check your connection, then try again.",

  "action.checkAgain": "Check again",
  "action.tryAgain": "Try again",
  "action.copy": "Copy",
  "action.copied": "Copied.",

  "round.id": "Round id",
  "round.shape": "Round",
  "round.shapeOneStep": "one step, two options",
  "round.shapeBook": "a drawn round, mode",
  "round.asReported": "as the verify API reports it",
  "round.result": "Result",
  "round.reason": "Reason",
  "round.payout": "Payout",
  "round.payoutFull": "Payout (the game's full payout, not the credit)",
  "payout.isFull":
    "The payout compared is the game's full payout, never the credit (the winnings only): the verify read knows nothing of a free-bet grant.",
  "round.kernelVersion": "Kernel version",

  "result.won": "won",
  "result.lost": "lost",
  "result.canceled": "canceled",

  "checks.heading": "Checks",
  "checks.recomputed": "recomputed",
  "checks.evidence": "evidence",
  "checks.absent": "absent",
  "check.matches": "matches",
  "check.mismatch": "does not match",
  "check.unverified": "could not be verified",
  "check.notChecked": "not checked",
  "check.notApplicable": "does not apply",
  "check.degraded": "Chain check not independent (development).",
  "check.earlierSigned":
    "Signed under an earlier registry and signer, which this page's configuration lists.",
  "check.earlierChecked":
    "Checked under an earlier registry and signer, which this page's configuration lists, because the round names them.",
  "check.earlierChainId": "Earlier registry's chain id",
  "check.earlierContract": "Earlier registry's address",
  "check.earlierSigner": "Earlier signer",

  // Check 9's texts (V-22) and its V-13 rows below: staging drafts (decided by
  // the human, 2026-11-20), reviewed before production offers the delegation.
  "delegation.statement":
    "This wallet signed, for this round's key, the text below.",
  "delegation.means":
    "This means the wallet signed for the session's key. It does not show where the signature was made: any site can ask a wallet for one. The time it was accepted is the engine's statement.",
  "delegation.wallet": "Wallet",
  "delegation.noticeId": "Notice id",
  "delegation.listed": "In this page's list of notices",
  "delegation.unlisted": "not in this page's list yet",
  "delegation.expiry": "Expiry",
  "delegation.acceptedAt": "Accepted at (the engine's statement, as given)",
  "delegation.seconds": "unix seconds",
  "delegation.unlistedItem":
    "The notice is published: not checked: this notice is not in this page's list yet.",
  "delegation.waitsItem":
    "The round's key: not checked: it waits for the round's signed authorization.",
  "delegation.refused": "A value was refused",
  "delegation.refusedMany": "Values were refused",
  "delegation.hashOfNotice": "keccak256 of the notice",
  "delegation.recovered": "recovered from the signature",
  "delegation.canonical": "canonical form",
  "delegation.published": "published",
  "delegation.newRound": "the round's newRound",
  "delegation.list": "this page's list",
  "delegation.asGiven": "as given",
  "delegation.expiryAfter": "expiry after acceptedAt",

  // Check 10's texts (V-23): staging drafts, reviewed before production offers
  // the check, as check 9's are. The page says the round's key signed the
  // actions, never that the player did.
  "actions.statement":
    "The round's action key signed these actions, in this order, each over the one before.",
  "actions.key": "Action key",
  "actions.heading": "The signed actions",
  "actions.signedByKey": "signed by the round's key",
  "actions.signedByOther": "signed by",
  "actions.expected": "the round's action key",
  "actions.recovered": "recovered from the signature",
  "actions.refused": "a signature that was refused",
  "actions.unauthenticated": "not authenticated",
  "actions.omitted": "Actions not listed here:",
  "actions.waits": "The signed actions are published at the round's close.",
  "actions.none": "The round carries no signed action to check.",
  "actions.overLimit":
    "The round has more signed actions than this page checks (the limit is 1000).",
  "actions.missing": "was not available to recompute the signed actions",
  "actions.order": "order of the sequence numbers",
  "actions.chain": "previous hash",
  "actions.signature": "signature recovers to the round's key",
  "actions.transcript": "transcriptHash",
  "actions.lastHash": "the last action's struct hash",
  "actions.refusedNote": "A value was refused",
  "actions.item5": "The grammar of each action's text",
  "actions.item6": "The path each action signed",
  "actions.item7": "Each pick inside the game's terms",
  "actions.item8": "The closing rules",
  "actions.item9": "The replay agrees with the signed path",
  "actions.emptyPath": "a move needs a non-empty path",
  "actions.invalidPath":
    "a path of node ids, each a whole number from 0 to 255",
  "actions.signedPath": "the signed path",
  "actions.outsideGrammar": "not checked: a text is outside the grammar",
  "actions.needsItems": "not checked: the items before it must match.",
  "actions.noReplay": "not checked: the body carries no replay.",
  "actions.notRead": "not checked: the actions were not read.",
  "actions.oneOf": "one of",
  "actions.noNext": "none",
  "actions.noNode": "a node of the terms",
  "actions.below": "below",
  "actions.replayPath": "the verify API's replay",
  "actions.stepCount": "number of steps",
  "actions.played": "The path the signed actions played",
  "actions.nodeLabel": "node",
  "actions.tileLabel": "option",
  "actions.omittedSteps": "Steps not listed here:",
  "actions.endLost": "The last signed move lost step",
  "actions.endCashOut": "A cash-out was signed after this many steps:",
  "actions.endSurvived": "The last step was survived.",
  "actions.endCancel": "A cancel was signed.",
  "actions.endOpen":
    "The actions stop with the round open: it was closed otherwise.",
  "actions.endNote":
    "This says what the actions end with, not that the ending was legal.",
  "actions.noLosers": "not checked: check 7 derived no losers to read.",
  "actions.afterLosingPick": "no action after a losing pick",
  "actions.afterLastPick": "no action after a last pick",
  "actions.afterCashOut": "no action after a cash-out",
  "actions.cancelAlone": "a cancel is the only action",
  "actions.completeness":
    "That the list is complete is not checked: the round carries no close authorization that names its last action.",
  // Item 10 (the close authorization, V-23): staging drafts, as check 9's are.
  "actions.closeSignature":
    "close authorization signature recovers to the runtime signer",
  "actions.closeSigner": "the pinned runtime signer",
  "actions.closeLast": "close authorization lastActionHash",
  "actions.closeStates": "the close authorization states",
  "actions.closePayout": "close authorization payout",
  "actions.closePayoutRecomputed": "the payout this page recomputed (check 7)",
  "actions.closeExpired": "close authorization expired",
  "actions.closeReason": "the round's closeReason is expired",
  "actions.closeAmountSays": "the authorization's Amount says",
  "actions.closeResultHash":
    "The close authorization's result hash is not checked: the verify API document does not say what it is computed from, so this page cannot recompute it.",
  "actions.closeNoPayout":
    "The close authorization's payout is not checked: check 7 recomputed no payout for this round.",
  "actions.closeStatement":
    "The engine's signed close statement names the last of these actions, so no later action was dropped.",
  // Check 11's texts (V-24): PROVISIONAL drafts, for the human's review.
  "start.none":
    "The round carries no signed start, so this page cannot recompute its seed or redraw its row.",
  "start.session":
    "The session the start names is not verified: this page has no session of its own to compare it with.",
  "start.onchain": "The on-chain draw record is pending: it is not read yet.",
  "start.noDomain":
    "This page's configuration pins no draw registry domain, so the signature cannot be checked.",
  "start.skipped": "The signed slot was skipped: it has no block to sign.",
  "start.fallback": "the engine's fallback slot",
  "start.pinned": "this page's pinned value",

  "notChecked.heading": "Not checked by this page",
  "notChecked.text":
    "These values are shown as the verification service gave them. This page did not check them, and links from the service are shown as text, not followed.",
  "notChecked.payout": "Payout amount",
  "notChecked.payoutTermsHash": "Payout terms hash (taken as signed)",
  "notChecked.actionKey": "Action key (the round's player key)",
  "notChecked.recordTx": "On-chain record transaction",
  "notChecked.recordChain": "On-chain record chain id",
  "notChecked.recordExplorer": "On-chain record explorer",
  "notChecked.blockExplorer": "Block explorer",
  "notChecked.randomnessZk": "Randomness ZK proof",
  "notChecked.fairnessZk": "Fairness ZK proof",
  "notChecked.verifiedBy": "verified by",
  "notChecked.proofLink": "proof link",
  "notChecked.notReported": "not reported",
  "notChecked.mode": "Mode",
  "notChecked.drawnIndex": "Drawn row",
  "notChecked.drawnMultiplier": "Drawn row's multiplier",
  "notChecked.apiDrawIndex": "The verify API's redrawn row",
  "notChecked.apiDrawMultiplier": "The verify API's redrawn row's multiplier",
  "notChecked.cost": "Mode's cost, in base bets",
  "notChecked.merkleRoot": "Table's Merkle root",
  "notChecked.entryCount": "Table's entry count",
  "notChecked.totalWeight": "Table's total weight",
  "notChecked.packageHash": "Game package hash",
  // V-22's rows (staging drafts, as check 9's texts are).
  "notChecked.acceptedAt": "Wallet link accepted at (the engine's statement)",
  "notChecked.session":
    "Wallet link session (this page has no session to compare it with)",
  "notChecked.noticePublished":
    "Wallet link notice is a published notice (not in this page's list yet)",
  "notChecked.binding":
    "Commitment and block N fixed before block N existed (a book round has no signed authorization)",
  "icon.matches": "Matches",
  "icon.mismatch": "Does not match",
  "icon.unverified": "Could not be verified",
  "icon.notChecked": "Not checked",
  "icon.notApplicable": "Does not apply",
  "icon.error": "Error",
  "icon.info": "Information",
  "icon.progress": "In progress",
} as const;

export type MessageKey = keyof typeof MESSAGES;
