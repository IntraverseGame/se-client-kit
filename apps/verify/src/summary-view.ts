// The summary of a report (V-6, V-8, V-20): the round id, the shape, and the
// result and payout, each labelled as established or as the verify API's.

import type { Detail } from "./check-result.ts";
import { MESSAGES as M } from "./messages.ts";
import { isOneStepTwoOptions } from "./round-evidence.ts";
import { ENDED, type RoundReport } from "./round-report.ts";
import { type Parts, row } from "./view-parts.ts";

/**
 * V-20: a book round's result and payout, each labelled as the verify API's,
 * never as established.
 */
const reported = (report: RoundReport): Detail[] => {
  const { evidence } = report;
  if (!ENDED.has(evidence.status)) return [];
  const as = `(${M["round.asReported"]})`;
  return [
    {
      label: `${M["round.result"]} ${as}`,
      value: M[`result.${evidence.status as "won" | "lost" | "canceled"}`],
    },
    ...(evidence.payout === undefined
      ? []
      : [
          {
            label: `${M["round.payout"]} ${as}`,
            value: evidence.payout.formatted,
          },
        ]),
  ];
};

/**
 * V-6: the round id, the shape, the result, and the payout (a `won` or `lost`
 * payout was recomputed by check 7, OQ-B9 and #290, or by check 8 for a book
 * round, and is labelled the game's full payout, never the credit; any other
 * payout is labelled not checked); for V-20's book reason (`asReported`), the
 * result and the payout labelled as the verify API's.
 */
export const summary = (
  p: Parts,
  report: RoundReport,
  established: boolean,
  asReported = false,
): HTMLElement => {
  const { evidence } = report;
  const entries: Detail[] = [{ label: M["round.id"], value: report.roundId }];
  if (evidence.book !== undefined) {
    entries.push({
      label: M["round.shape"],
      value: `${M["round.shapeBook"]} ${evidence.book.mode}`,
    });
  } else if (isOneStepTwoOptions(evidence)) {
    entries.push({ label: M["round.shape"], value: M["round.shapeOneStep"] });
  }
  if (asReported) entries.push(...reported(report));
  if (
    established &&
    (evidence.status === "won" ||
      evidence.status === "lost" ||
      evidence.status === "canceled")
  ) {
    entries.push({
      label: M["round.result"],
      value: M[`result.${evidence.status}`],
    });
    if (evidence.status === "canceled" && evidence.closeReason !== undefined) {
      entries.push({ label: M["round.reason"], value: evidence.closeReason });
    }
    if (evidence.payout !== undefined) {
      const recomputed = evidence.status !== "canceled";
      entries.push({
        label: M["round.payoutFull"],
        value: recomputed
          ? evidence.payout.formatted
          : `${evidence.payout.formatted} (${M["check.notChecked"]})`,
      });
    }
  }
  return p.el(
    "dl",
    { class: "vp-rows vp-summary" },
    entries.map(e => row(p, e.label, e.value)),
  );
};
