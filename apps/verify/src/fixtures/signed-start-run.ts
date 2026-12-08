// Test-only: a signed-start book round's checks run as the page runs them
// (`verifyRound` over the body the page reads). Check 6 takes the start's
// signed `blockhash` as the stored block value (V-24).

import type { VerifyConfig } from "../environment-config.ts";
import type { RoundReport } from "../round-report.ts";
import { verifyRound } from "../verify-round.ts";
import { BOOK_ROUND_ID, type Json } from "./book-run.ts";
import { evidenceOfBody } from "./rounds.ts";
import { startConfig } from "./signed-start-round.ts";

export const runStart = async (
  body: Json,
  config: VerifyConfig = startConfig,
): Promise<RoundReport> =>
  verifyRound(config, await evidenceOfBody(body), BOOK_ROUND_ID);
