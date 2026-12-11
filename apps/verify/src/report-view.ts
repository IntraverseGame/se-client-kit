// The report states (V-6 to V-8, V-13): the page's verdict, its checks with
// the two values each compared, and what it shows but does not check. Links
// from the API are text, never followed.

import { CHECK_TITLES } from "./check-result.ts";
import { checksList } from "./check-view.ts";
import type { Child } from "./dom.ts";
import { MESSAGES as M } from "./messages.ts";
import { notCheckedSection } from "./not-checked-view.ts";
import type { RoundReport, Verdict } from "./round-report.ts";
import { summary } from "./summary-view.ts";
import { type Parts, paragraph, retryButton, type View } from "./view-parts.ts";

const failedNames = (
  p: Parts,
  report: RoundReport,
  failed: readonly number[],
): HTMLElement =>
  p.el(
    "ul",
    { class: "vp-failed" },
    report.checks
      .filter(c => failed.includes(c.id))
      .map(c => p.el("li", {}, [`${c.id}. ${c.title}`])),
  );

export const reportView = (p: Parts, report: RoundReport): View => {
  const verdict: Verdict = report.verdict;
  // V-6, V-8: the close authorization names the signed list's last action.
  const complete =
    report.checks.find(c => c.id === 10)?.actions?.complete === true;
  const receipt = (
    established: boolean,
    asReported = false,
  ): readonly Child[] => [
    summary(p, report, established, asReported),
    ...(report.link === "unreadable"
      ? [paragraph(p, [M["evidence.unreadable"]])]
      : []),
    ...checksList(p, report.checks),
    ...notCheckedSection(p, report.evidence, report.checks),
  ];
  switch (verdict.kind) {
    case "matches": {
      const key = verdict.unsigned === "cancel" ? "matchesCancel" : "matches";
      const unrun = (verdict.unrun ?? []).map(
        id => `${CHECK_TITLES[id]} (check ${String(id)})`,
      );
      // V-6a, V-38: a qualified match says so in its heading and its mark.
      const partial = key === "matches" && unrun.length > 0;
      return {
        heading: partial
          ? `${M["matchesPartial.heading"]} ${unrun.join(", ")}`
          : M[`${key}.heading`],
        icon: key === "matches" && unrun.length === 0 ? "matches" : "qualified",
        lead: [
          ...(partial ? [] : [paragraph(p, [M[`${key}.text`]])]),
          ...(!partial && unrun.length > 0
            ? [paragraph(p, [M["matchesPartial.text"], " ", unrun.join(", ")])]
            : []),
          // A config round only: a book round has no signed actions (V-18).
          ...(report.evidence.book === undefined
            ? [
                paragraph(p, [
                  M[complete ? "matches.actionsComplete" : "matches.actions"],
                ]),
              ]
            : []),
        ],
        body: receipt(true),
      };
    }
    case "mismatch":
      return {
        heading: M["mismatch.heading"],
        icon: "mismatch",
        alert: [
          paragraph(p, [M["mismatch.text"]]),
          failedNames(p, report, verdict.failed),
        ],
        body: receipt(false),
      };
    default:
      // "not-recomputable"
      switch (verdict.reason) {
        case "not-ended":
          return {
            heading: M["notEnded.heading"],
            icon: "info",
            lead: [
              paragraph(p, [M["notEnded.text"]]),
              retryButton(p, "action.checkAgain"),
            ],
            body: receipt(false),
          };
        case "voided":
        case "refused":
          return {
            heading: M[`${verdict.reason}.heading`],
            icon: "info",
            lead: [paragraph(p, [M[`${verdict.reason}.text`]])],
            body: receipt(false),
          };
        case "book-payout":
          // V-20: an ended book round whose payout and result were not recomputed; nothing
          // to check again, since the same evidence gives the same answer.
          return {
            heading: M["bookPayout.heading"],
            icon: "info",
            lead: [paragraph(p, [M["bookPayout.text"]])],
            body: receipt(false, true),
          };
        case "actions-not-checked":
          // V-8, V-23: no retry (the same evidence gives the same answer).
          return {
            heading: M["actionsNotChecked.heading"],
            icon: "info",
            lead: [paragraph(p, [M["actionsNotChecked.text"]])],
            body: receipt(false, true),
          };
        case "player-seed-result":
          // V-38: nothing to check again, the same evidence gives the same answer.
          return {
            heading: M["playerSeedResult.heading"],
            icon: "info",
            lead: [paragraph(p, [M["playerSeedResult.text"]])],
            body: receipt(false, true),
          };
        case "unknown-rule-set":
          return {
            heading: M["unknownRuleSet.heading"],
            icon: "info",
            lead: [
              paragraph(p, [
                M["unknownRuleSet.text"],
                " ",
                report.evidence.startRule ?? "",
              ]),
            ],
            body: receipt(false),
          };
        case "unknown-kernel":
          return {
            heading: M["unknownKernel.heading"],
            icon: "info",
            lead: [
              paragraph(p, [
                M["unknownKernel.text"],
                " ",
                String(report.evidence.kernelVersion),
              ]),
            ],
            body: receipt(false),
          };
        default:
          // "payout-not-recomputed": V-8, #290; nothing to check again.
          return {
            heading: M["payoutNotRecomputed.heading"],
            icon: "info",
            lead: [
              paragraph(p, [
                M[
                  complete
                    ? "payoutNotRecomputed.textComplete"
                    : "payoutNotRecomputed.text"
                ],
              ]),
            ],
            body: receipt(false, true),
          };
      }
  }
};
