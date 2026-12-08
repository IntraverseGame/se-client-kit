// The checks of a `player-seed` round (V-38) in the order the page shows them:
// the body's round id, a config round's checks 9 and 10, then checks 12 to 20.
// The page recomputes: no value from the engine stands as a result.

import { type ChainReadDeps, throwIfAborted } from "./chain-read.ts";
import { type CheckResult, compare, settled } from "./check-result.ts";
import { checkRecord } from "./contract-record.ts";
import { configChecks } from "./player-seed-config-checks.ts";
import type { SeedFacts } from "./player-seed-facts.ts";
import { checkResult } from "./player-seed-result.ts";
import { seedChecks } from "./player-seed-seed-checks.ts";
import { playerSeedVerdictOf } from "./player-seed-verdict.ts";
import { ENDED, type RoundReport } from "./round-report.ts";

/**
 * Runs a `player-seed` round's checks (V-38) over `f`'s evidence, with the
 * player's evidence from the link (`link`, its kind). When `signal` aborts, the
 * record read ends and the run rejects with an `AbortError`: an aborted run has
 * no report.
 */
export const verifyPlayerSeedRound = async (
  deps: ChainReadDeps,
  f: SeedFacts,
  link: "none" | "unreadable" | "evidence",
  signal?: AbortSignal,
): Promise<RoundReport> => {
  const { evidence } = f;
  const ended = ENDED.has(evidence.status);
  const seeded = await checkResult(f, ended, signal);
  const record = await checkRecord(deps, f, seeded.seedHash, signal);
  throwIfAborted(signal);
  const checks: readonly CheckResult[] = [
    settled(1, [compare("roundId", f.asked, evidence.roundId)]),
    ...(evidence.book === undefined
      ? configChecks(f, ended, seeded.result, seeded.seedHash)
      : []),
    ...seedChecks(f, ended, link, seeded.result),
    record,
  ];
  return {
    roundId: f.asked,
    evidence,
    checks,
    verdict: playerSeedVerdictOf(evidence, checks),
  };
};
