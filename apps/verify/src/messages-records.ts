// Check 20's text for a batched record, a declared incident (V-46 to V-49), and
// check 10's for the signed `closed` statement. Staging drafts, for the human's
// review.

export const RECORDS = {
  notWritten:
    "Record not written yet: the engine has not signed this record. It has 25 hours to write it.",
  notInBatch:
    "Record signed, not in a batch yet: the engine has 25 hours to write it.",
  notOnChain:
    "Record in a batch, not on chain yet: the engine has 25 hours to write it.",
  late: "No record was written, and the 25 hours have passed.",
  nothing:
    "The engine says that nothing was recorded for this round: that it ended before a record was signed.",
  closedUnbuilt:
    "The registry holds this round as closed, and the engine did not publish what its record was made from.",
  noRegistry: "this page's configuration names no record root registry.",
  notBuilt: "this page could not rebuild the hash of a signed record.",
  isVoid: "The root of this record's batch was voided on chain.",
  leafIndex: "leaf index, as the engine gives it",
  postedLate:
    "The batch reached the chain after the 25 hours the engine has to write a record.",
  offChain:
    "The engine says that it settled this round off chain: that the stake was returned, and that it writes no later record.",
  incident: "The engine declared a delay in writing records",
  incidentKind: { chain: "blockchain", pipeline: "the engine's own systems" },
  from: "from",
  to: "to",

  incidents: "Declared delays",
  incidentsText:
    "The engine declared these delays in writing records on chain. They change no result on this page.",
  declared: "Declared:",
  ends: "Ends:",

  closeAuthorization: "close authorization beside a batched record",
  closeSignature: "closed statement signature recovers to an engine signer",
  closeEvidence: "closed statement evidence hash",
  closeLast: "closed statement last action",
  closePayout: "closed statement payout",
  closeExpired: "closed statement expired",
  closeStates: "the closed statement says",
  closeResultHash:
    "The closed statement's result hash is not checked: the verify API document does not say what it is computed from.",
  closeNoPayout:
    "The closed statement's payout is not checked: this page recomputed no payout for this round.",
} as const;
