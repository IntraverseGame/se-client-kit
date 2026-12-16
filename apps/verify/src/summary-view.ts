// The summary of a report (V-6, V-8, V-20, V-29): the round id with its
// fingerprint, the shape, the result and payout, each labelled as established
// or as the verify API's, and the kernel version.

import type { Detail } from "./check-result.ts";
import { MESSAGES as M } from "./messages.ts";
import { isOneStepTwoOptions } from "./round-evidence.ts";
import { ENDED, type RoundReport } from "./round-report.ts";
import { copyable, type Parts, row } from "./view-parts.ts";

// Decorates the id alone, never a check or the verdict (V-29).
const fingerprint = (p: Parts, roundId: string): HTMLElement =>
  p.el(
    "span",
    { class: "vp-print", "aria-hidden": "true" },
    Array.from(roundId.replaceAll("-", "").slice(-16), digit =>
      p.el("i", {
        class: `vp-h${String(1 + Math.floor(Number.parseInt(digit, 16) / 4))}`,
      }),
    ),
  );

const roundIdRow = (p: Parts, roundId: string): HTMLElement =>
  p.el("div", { class: "vp-row" }, [
    p.el("dt", {}, [M["round.id"]]),
    p.el("dd", { class: "vp-id" }, [
      fingerprint(p, roundId),
      copyable(p, M["round.id"], roundId),
    ]),
  ]);

/** The summary card: the round id's row, then `entries`. */
export const summaryCard = (
  p: Parts,
  roundId: string,
  entries: readonly Detail[] = [],
): HTMLElement =>
  p.el("dl", { class: "vp-rows vp-card vp-summary" }, [
    roundIdRow(p, roundId),
    ...entries.map(e => row(p, e.label, e.value)),
  ]);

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
  const entries: Detail[] = [];
  if (evidence.book !== undefined) {
    entries.push({
      label: M["round.shape"],
      value: `${M["round.shapeBook"]} ${evidence.book.mode}`,
    });
  } else if (isOneStepTwoOptions(evidence)) {
    entries.push({ label: M["round.shape"], value: M["round.shapeOneStep"] });
  }
  if (evidence.demo === true) {
    entries.push({ label: M["round.mode"], value: M["round.demo"] });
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
  entries.push({
    label: M["round.kernelVersion"],
    value: String(evidence.kernelVersion),
  });
  return summaryCard(p, report.roundId, entries);
};
