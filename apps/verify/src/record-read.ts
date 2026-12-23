// What both forms of check 20 share: one `eth_call` through the configured
// endpoint (V-40), and the 25 hours the engine has to write a record (V-39).

import { call, type ChainReadDeps } from "./chain-read.ts";
import {
  type CheckId,
  type CheckResult,
  compare,
  notChecked,
  settled,
} from "./check-result.ts";
import { RECORDS } from "./messages-records.ts";
import type { SeedFacts } from "./player-seed-facts.ts";
import type { SeedCommitmentEvidence } from "./round-evidence-seed.ts";

/** The hours the engine's record signatures live: a record may be this late. */
export const RECORD_WINDOW_HOURS = 25;

export const notRun = (why: string): CheckResult =>
  notChecked(20, `Record not checked: ${why}`);

/** A served commitment always has its record: a round without one fails. */
export const noOpeningRecord = (id: CheckId): CheckResult =>
  settled(id, [compare("newRound (the opening record)", "present")], {
    note: "The opening record was not served or is not well formed.",
  });

/** The contract's answer as the endpoint gave it; `undefined` for none. */
export const readContract = async (
  deps: ChainReadDeps,
  f: SeedFacts,
  to: string,
  data: string,
  signal?: AbortSignal,
): Promise<unknown> => {
  const endpoint = f.config.recordEndpoint;
  if (endpoint === undefined) return undefined;
  return await call(
    deps,
    endpoint.url,
    "eth_call",
    [{ to, data }, "latest"],
    signal,
  );
};

/** Unix seconds: the receipt of the start, else the start deadline. */
export const openedAt = (f: SeedFacts, c: SeedCommitmentEvidence): number =>
  f.accepted?.receipt.receivedAt ?? c.startDeadline;

/** Unix seconds: when the engine's time to write a record due from `since` ends. */
export const windowEnd = (since: number): number =>
  since + RECORD_WINDOW_HOURS * 3600;

/** A missing record: `pending` inside the 25 hours from `since`, then a failure. */
export const overdueAfter = (
  deps: ChainReadDeps,
  since: number,
  pending: string,
): CheckResult =>
  (deps.now ?? Date.now)() / 1000 < windowEnd(since)
    ? notChecked(20, pending)
    : settled(20, [compare("record", "written", "no record was written")], {
        note: RECORDS.late,
      });
