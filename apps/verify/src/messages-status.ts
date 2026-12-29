// The verifier status page's text (V-42 to V-45), a catalogue of its own: the
// round page never shows it, and its plain keys keep the page in its budget.

export const STATUS = {
  title: "Verifier status",
  footer:
    "This page shows SuperEngine's own report. Your browser recomputed nothing here.",
  about:
    "SuperEngine runs a process that keeps recomputing settled rounds from their public data. This page shows that process's latest report: it is SuperEngine's own statement, and your browser checked none of it. To check a round without trusting SuperEngine, open the round's page.",

  readingHeading: "Reading the verifier status",
  unavailableHeading: "Status unavailable",
  unavailableText:
    "The status could not be read, so nothing is claimed about any round.",
  mismatchHeading: "Some public evidence does not recompute",
  open: "Open mismatches",
  mismatchText: "There can be more: this counts the rounds checked so far.",

  age: "Last answer:",
  ago: "ago",
  noAnswer: "No answer has been read yet.",
  notShown: "It is not shown, because it may no longer hold.",

  listText:
    "For each round below: this round's public evidence does not recompute. The report does not say why. Open a round to recompute it in your browser. The round's page runs its own checks, so it can come to another result: the process may check something that page does not, or this report may be out of date. A check's name here is the process's own.",
  listCut: "This list is cut. Shown:",
  of: "of",
  check: "Check:",
  firstSeen: "First seen:",

  coverage: "What is covered",
  asOf: "Report made",
  covered: "Rounds covered",
  from: "from",
  to: "to",
  newest: "the newest round it knows",
  scope: "In the process's own words:",
  inScope: "Rounds in scope",
  checked: "Rounds checked",
  unchecked: "Rounds not checked",
  uncounted: "Rounds in neither count",
  oldest: "Longest wait for a check, expected waits aside",
  sweep: "Last full check",
  sweepDuration: "Last full check took",
  tail: "Newest rounds last checked",
  lag: "Behind the newest rounds by",
  none: "none yet",
  noneWaiting: "none",

  link: "See the status of the continuous check",
  back: "Verify a round",
} as const;

/** What each state without a mismatch says: only `ok` shows the zero. */
export const STATUS_RESULT = {
  ok: [
    "The verifier reports no open mismatch",
    "Open mismatches: 0. This is the process's own count: the report does not say how a mismatch is closed. The rounds it has checked and not checked are counted below.",
  ],
  empty: ["No round has been checked yet", "There is no result to show."],
  starting: [
    "The first full check is still running",
    "The result is not complete: the process has not finished a full check since it started.",
  ],
  stale: [
    "The result is out of date",
    "The result is not complete: this report is old by your clock, there is no recent full check, or the process is behind the newest rounds.",
  ],
  degraded: [
    "Some rounds cannot be checked now",
    "The result is not complete: nothing is claimed about the rounds that cannot be checked.",
  ],
} as const;
