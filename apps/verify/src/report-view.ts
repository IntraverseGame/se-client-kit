// The report states (V-6 to V-8, V-13): the page's verdict, its checks with
// the two values each compared, and what it shows but does not check. Links
// from the API are text, never followed.

import { actionsPart } from "./actions-view.ts";
import { CHECK_TITLES, type CheckResult } from "./check-result.ts";
import { delegationPart } from "./delegation-view.ts";
import type { Child } from "./dom.ts";
import type { Comparison } from "./fairness-checks.ts";
import { MESSAGES as M } from "./messages.ts";
import { notCheckedSection } from "./not-checked-view.ts";
import type { RoundReport, Verdict } from "./round-report.ts";
import { summary } from "./summary-view.ts";
import {
  iconOf,
  type Parts,
  paragraph,
  retryButton,
  row,
  rows,
  span,
  STATUS_ICON,
  STATUS_TEXT,
  type View,
} from "./view-parts.ts";

const comparison = (p: Parts, c: Comparison): HTMLElement =>
  p.el(
    "div",
    {
      class: `vp-comparison vp-comparison--${c.matches ? "matches" : "mismatch"}`,
    },
    [
      p.el("p", { class: "vp-comparison__name" }, [
        iconOf(p, c.matches ? "matches" : "mismatch"),
        " ",
        span(p, c.name),
        ": ",
        M[c.matches ? "check.matches" : "check.mismatch"],
      ]),
      p.el("dl", { class: "vp-rows" }, [
        row(
          p,
          `${c.name}, ${c.labels?.recomputed ?? M["checks.recomputed"]}`,
          c.recomputed ?? M["checks.absent"],
        ),
        row(
          p,
          `${c.name}, ${c.labels?.evidence ?? M["checks.evidence"]}`,
          c.evidence ?? M["checks.absent"],
        ),
      ]),
    ],
  );

const check = (p: Parts, result: CheckResult): HTMLElement =>
  p.el("li", { class: `vp-check vp-check--${result.status}` }, [
    p.el("h3", { class: "vp-check__title" }, [
      iconOf(p, STATUS_ICON[result.status]),
      " ",
      p.el("span", {}, [
        `${result.id}. ${result.title}: ${M[STATUS_TEXT[result.status]]}`,
      ]),
    ]),
    result.degraded === true &&
      p.el("p", { class: "vp-degraded" }, [
        iconOf(p, "unverified"),
        " ",
        M["check.degraded"],
      ]),
    result.note !== undefined && paragraph(p, [result.note]),
    ...(result.delegation === undefined
      ? []
      : delegationPart(p, result.delegation)),
    ...(result.actions === undefined
      ? []
      : actionsPart(p, result.actions, result.status === "matches")),
    ...result.comparisons.map(c => comparison(p, c)),
    rows(p, result.details ?? []),
  ]);

const checksList = (
  p: Parts,
  checks: readonly CheckResult[],
): readonly Child[] => [
  p.el("h2", { class: "vp-subheading" }, [M["checks.heading"]]),
  p.el(
    "ol",
    { class: "vp-checks" },
    checks.map(c => check(p, c)),
  ),
];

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
  const details = [
    ...(report.link === "unreadable"
      ? [paragraph(p, [M["evidence.unreadable"]])]
      : []),
    ...checksList(p, report.checks),
    ...notCheckedSection(p, report.evidence, report.checks),
  ];
  switch (verdict.kind) {
    case "matches": {
      const key = verdict.unsigned === "cancel" ? "matchesCancel" : "matches";
      return {
        heading: M[`${key}.heading`],
        icon: "matches",
        body: [
          paragraph(p, [M[`${key}.text`]]),
          ...(verdict.unrun === undefined || verdict.unrun.length === 0
            ? []
            : [
                paragraph(p, [
                  M["matchesPartial.text"],
                  " ",
                  verdict.unrun
                    .map(id => `${String(id)}. ${CHECK_TITLES[id]}`)
                    .join("; "),
                  ".",
                ]),
              ]),
          // A config round only: a book round has no signed actions (V-18).
          ...(report.evidence.book === undefined
            ? [
                paragraph(p, [
                  M[complete ? "matches.actionsComplete" : "matches.actions"],
                ]),
              ]
            : []),
          summary(p, report, true),
          ...details,
        ],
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
        body: [summary(p, report, false), ...details],
      };
    case "chain-unverified":
      return {
        heading: M["chainUnverified.heading"],
        icon: "unverified",
        alert: [
          paragraph(p, [M["chainUnverified.text"]]),
          failedNames(p, report, [6]),
        ],
        body: [
          retryButton(p, "action.checkAgain"),
          summary(p, report, false),
          ...details,
        ],
      };
    default:
      // "not-recomputable"
      switch (verdict.reason) {
        case "not-ended":
          return {
            heading: M["notEnded.heading"],
            icon: "info",
            body: [
              paragraph(p, [M["notEnded.text"]]),
              retryButton(p, "action.checkAgain"),
              summary(p, report, false),
              ...details,
            ],
          };
        case "voided":
        case "refused":
          return {
            heading: M[`${verdict.reason}.heading`],
            icon: "info",
            body: [
              paragraph(p, [M[`${verdict.reason}.text`]]),
              summary(p, report, false),
              ...details,
            ],
          };
        case "book-payout":
          // V-20: an ended book round whose payout and result were not recomputed; nothing
          // to check again, since the same evidence gives the same answer.
          return {
            heading: M["bookPayout.heading"],
            icon: "info",
            body: [
              paragraph(p, [M["bookPayout.text"]]),
              summary(p, report, false, true),
              ...details,
            ],
          };
        case "actions-not-checked":
          // V-8, V-23: no retry (the same evidence gives the same answer).
          return {
            heading: M["actionsNotChecked.heading"],
            icon: "info",
            body: [
              paragraph(p, [M["actionsNotChecked.text"]]),
              summary(p, report, false, true),
              ...details,
            ],
          };
        case "player-seed-result":
          // V-38: nothing to check again, the same evidence gives the same answer.
          return {
            heading: M["playerSeedResult.heading"],
            icon: "info",
            body: [
              paragraph(p, [M["playerSeedResult.text"]]),
              summary(p, report, false, true),
              ...details,
            ],
          };
        case "unknown-rule-set":
          return {
            heading: M["unknownRuleSet.heading"],
            icon: "info",
            body: [
              paragraph(p, [
                M["unknownRuleSet.text"],
                " ",
                report.evidence.startRule ?? "",
              ]),
              summary(p, report, false),
              ...details,
            ],
          };
        case "unknown-kernel":
          return {
            heading: M["unknownKernel.heading"],
            icon: "info",
            body: [
              paragraph(p, [
                M["unknownKernel.text"],
                " ",
                String(report.evidence.kernelVersion),
              ]),
              summary(p, report, false),
              ...details,
            ],
          };
        default:
          // "payout-not-recomputed": V-8, #290; nothing to check again.
          return {
            heading: M["payoutNotRecomputed.heading"],
            icon: "info",
            body: [
              paragraph(p, [
                M[
                  complete
                    ? "payoutNotRecomputed.textComplete"
                    : "payoutNotRecomputed.text"
                ],
              ]),
              summary(p, report, false, true),
              ...details,
            ],
          };
      }
  }
};
