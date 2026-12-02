// Test-only: a signed-start book round's checks run as the page runs them
// (`verifyRound` over the body the page reads), against the Solana fake, which
// agrees on `VALUE_A` at slot N by default (V-24).

import { expect } from "vitest";

import type { VerifyConfig } from "../environment-config.ts";
import type { RoundReport } from "../round-report.ts";
import { verifyRound } from "../verify-round.ts";
import { BOOK_ROUND_ID, type Json } from "./book-run.ts";
import { evidenceOfBody } from "./rounds.ts";
import { startConfig } from "./signed-start-round.ts";
import { both } from "./solana-round.ts";
import { agreeing, solanaFake, type SolanaScript } from "./solana-rpc.ts";

export const runStart = async (
  body: Json,
  endpoints: Record<string, SolanaScript> = both(agreeing()),
  config: VerifyConfig = startConfig,
): Promise<RoundReport> => {
  const f = solanaFake(endpoints);
  const report = await verifyRound(
    f.deps,
    config,
    await evidenceOfBody(body),
    BOOK_ROUND_ID,
  );
  expect(f.unexpected).toEqual([]);
  return report;
};
