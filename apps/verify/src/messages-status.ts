// The verifier status page's text (V-42 to V-45), a catalogue of its own: the
// round page never shows it, and its plain keys keep the page in its budget.

export const STATUS = {
  title: "Verifier status",
  footer:
    "This page shows another process's report. Your browser recomputed nothing here.",
  about:
    "A separate process keeps recomputing settled rounds from their public data. This page shows its latest report.",

  readingHeading: "Reading the verifier status",
  unavailableHeading: "Status unavailable",
  unavailableText:
    "The status could not be read, so nothing is claimed about any round.",
  mismatchHeading: "Some public evidence does not recompute",
  open: "Open mismatches",
  mismatchText: "There can be more: this counts the rounds checked so far.",
  okIcon: "No open mismatch",

  age: "Last answer:",
  ago: "ago",
  noAnswer: "No answer has been read yet.",
  notShown: "It is not shown, because it may no longer hold.",

  listText:
    "For each round below: this round's public evidence does not recompute. The report does not say why. Open a round to recompute it in your browser.",
  listCut: "This list is cut. Shown, oldest first:",
  of: "of",
  check: "Check:",
  firstSeen: "First seen:",

  coverage: "What is covered",
  asOf: "Report made",
  covered: "Rounds covered",
  from: "from",
  to: "to",
  newest: "the newest round it knows",
  inScope: "Rounds in scope",
  checked: "Rounds checked",
  unchecked: "Rounds not checked",
  oldest: "Longest unexpected wait",
  sweep: "Last full check",
  sweepDuration: "Last full check took",
  lag: "Behind the newest rounds by",
  none: "none yet",
  noneWaiting: "none",

  link: "See the status of the continuous check",
  back: "Verify a round",
} as const;

/** What each state without a mismatch says: only `ok` is a clean result. */
export const STATUS_RESULT = {
  ok: [
    "No mismatch is open",
    "Open mismatches: 0. The process reports that every round it has checked recomputes. Rounds not checked yet are counted below.",
  ],
  empty: ["No round has been checked yet", "There is no result to show."],
  starting: [
    "The first full check is still running",
    "The result is not complete: the process has not finished a full check since it started.",
  ],
  stale: [
    "The result is out of date",
    "The result is not complete: the last full check is too old, or the process is behind the newest rounds.",
  ],
  degraded: [
    "Some rounds cannot be checked now",
    "The result is not complete: nothing is claimed about the rounds that cannot be checked.",
  ],
} as const;
