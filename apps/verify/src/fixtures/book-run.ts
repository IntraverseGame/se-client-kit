// Test-only: a book round's checks run end to end as the page runs them
// (`verifyRound` over the body the page's verify API module reads). The body
// carries the book vector's block value, which check 6 takes as stored.

import type { CheckId, CheckResult } from "../check-result.ts";
import type { RoundReport } from "../round-report.ts";
import { verifyRound } from "../verify-round.ts";
import { type BookEnding, bookBody } from "./book-body.ts";
import { configFor, evidenceOfBody, signatureVector } from "./rounds.ts";

export type Json = Record<string, unknown>;

export const config = configFor(
  signatureVector("create-round-auth-accept").pinned,
);
export const BOOK_ROUND_ID = "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3c";
export const OTHER_HASH = `0x${"cd".repeat(32)}`;

export const run = async (
  body: unknown,
  runConfig = config,
): Promise<RoundReport> =>
  verifyRound(runConfig, await evidenceOfBody(body), BOOK_ROUND_ID);

export const checkOf = (report: RoundReport, id: CheckId): CheckResult => {
  const found = report.checks.find(c => c.id === id);
  if (found === undefined) throw new TypeError(`no check ${String(id)}`);
  return found;
};

export const statuses = (report: RoundReport): string[] =>
  report.checks.map(c => `${String(c.id)} ${c.status}`);

/** The won book body with `change` applied to a deep copy. */
export const changed = async (
  change: (body: Json) => void,
  ending: BookEnding = "book-lifecycle-won",
): Promise<Json> => {
  const body = await bookBody(ending);
  change(body);
  return body;
};
