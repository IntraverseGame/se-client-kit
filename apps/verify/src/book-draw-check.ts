// Check 8 of a book round, the draw (specs/verify-page.md, V-19): the table's
// commitment, the drawn row, and what that row settles (the won or lost label
// and the payout) recomputed from `book.table`, `reveal.seed`, `bet` and
// `book.cost` (`book-fairness.ts`), or not checked, with its reason. The API's own two rows
// (`book.drawn` and `recomputed.draw`) are compared with each other only,
// never trusted and never the page's result.

import { checkBookDraw } from "./book-fairness.ts";
import {
  type CheckResult,
  compare,
  notApplicable,
  notChecked,
  settled,
} from "./check-result.ts";
import type { Comparison } from "./fairness-checks.ts";
import type { Hash32 } from "./hex.ts";
import type {
  BetEvidence,
  BookEvidence,
  DrawnRowEvidence,
  PayoutEvidence,
  RoundEvidence,
} from "./round-evidence.ts";
import { ENDED, fromKernel, isKnownKernel } from "./round-report.ts";

/** Why check 8 is not checked without a table (V-19). */
export const DRAW_NOT_CHECKED =
  "The body carries no table of the mode's rows (a table of more than 250,000 rows comes with its commitments only), so this page did not redraw the row or recompute the table's commitment.";

export const CANNOT_RECOMPUTE = "It cannot be recomputed for this round.";

const DRAW_DIFFERS = "The verify API's recorded row and its own redraw differ.";

/** The payout is the game's full payout, so it can exceed the Snapshot's credit. */
const PAYOUT_IS_FULL =
  "The payout compared is the game's full payout, never the credit (the winnings only): the verify read knows nothing of a free-bet grant.";

const DRAW_AGREES =
  "The verify API's recorded and redrawn rows agree (not recomputed by this page).";

/** A value a check needs, compared as present or absent. */
export const presence = (name: string, value: string | undefined): Comparison =>
  compare(name, "present", value === undefined ? undefined : "present");

export const missing = (
  id: 5 | 7 | 8,
  comparisons: readonly Comparison[],
): CheckResult | undefined =>
  comparisons.every(c => c.matches)
    ? undefined
    : settled(id, comparisons, { note: "A value it needs is missing." });

const API_LABELS = {
  recomputed: "recomputed.draw (the verify API's redraw)",
  evidence: "book.drawn (the verify API's record)",
} as const;

const rowComparison = (
  name: string,
  redrawn: bigint,
  recorded: bigint,
): Comparison => ({
  name,
  recomputed: redrawn.toString(),
  evidence: recorded.toString(),
  matches: redrawn === recorded,
  labels: API_LABELS,
});

/**
 * `book.drawn` against `recomputed.draw`: two values of the API, none the
 * page's.
 */
const apiComparisons = (
  drawn: DrawnRowEvidence | undefined,
  redrawn: DrawnRowEvidence | undefined,
): Comparison[] =>
  drawn === undefined || redrawn === undefined
    ? []
    : [
        rowComparison("recomputed.draw row index", redrawn.index, drawn.index),
        rowComparison(
          "recomputed.draw row multiplierMilli",
          BigInt(redrawn.multiplierMilli),
          BigInt(drawn.multiplierMilli),
        ),
      ];

/**
 * Check 8, the draw (V-19). A `canceled` round drew no row, so it does not
 * apply. For an ended round of a known kernel version whose body carries
 * `book.table`, the table's commitment and the drawn row are recomputed; a
 * value it needs and the body lacks is a mismatch that says so. Otherwise the
 * check is not checked, with its reason. When the body carries both
 * `book.drawn` and `recomputed.draw`, the two are the API's own values: their
 * disagreement fails the check, naming both rows, and their agreement is noted
 * and adds nothing.
 */
export const checkDraw = async (
  evidence: RoundEvidence,
  book: BookEvidence,
  signal?: AbortSignal,
): Promise<CheckResult> => {
  if (evidence.status === "canceled") {
    return notApplicable(8, "No row was drawn: the round was canceled.");
  }
  const api = apiComparisons(book.drawn, book.apiDraw);
  const apiDiffers = api.some(c => !c.matches);
  const { table, drawn } = book;
  const runnable =
    table !== undefined &&
    isKnownKernel(evidence.kernelVersion) &&
    ENDED.has(evidence.status);
  if (!runnable) {
    if (apiDiffers) return settled(8, api, { note: DRAW_DIFFERS });
    const why = table === undefined ? DRAW_NOT_CHECKED : CANNOT_RECOMPUTE;
    return notChecked(8, api.length > 0 ? `${why} ${DRAW_AGREES}` : why);
  }
  const seed = book.seed as Hash32 | undefined;
  const absent = missing(8, [
    presence("reveal.seed", seed),
    presence("book.drawn", drawn?.index.toString()),
    presence("book.merkleRoot", book.merkleRoot),
    presence("book.entryCount", book.entryCount?.toString()),
    presence("book.totalWeight", book.totalWeight?.toString()),
    presence("book.cost", book.cost),
    presence("bet", evidence.bet?.value.toString()),
    presence("payout", evidence.payout?.formatted),
  ]);
  if (absent !== undefined) return absent;
  const kernelResult = fromKernel(
    8,
    await checkBookDraw(
      evidence.kernelVersion,
      {
        seed: seed as Hash32,
        table,
        drawn: drawn as DrawnRowEvidence,
        merkleRoot: book.merkleRoot as string,
        entryCount: book.entryCount as bigint,
        totalWeight: book.totalWeight as bigint,
        settlement: {
          bet: evidence.bet as BetEvidence,
          cost: book.cost as string,
          payout: (evidence.payout as PayoutEvidence).formatted,
          status: evidence.status,
        },
      },
      signal,
    ),
  );
  const result = {
    ...kernelResult,
    note: [kernelResult.note, PAYOUT_IS_FULL].filter(Boolean).join(" "),
  };
  if (apiDiffers) {
    return {
      ...result,
      status: "mismatch",
      comparisons: [...result.comparisons, ...api],
      note: DRAW_DIFFERS,
    };
  }
  return api.length > 0
    ? { ...result, note: [result.note, DRAW_AGREES].filter(Boolean).join(" ") }
    : result;
};
