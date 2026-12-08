// Checks 12 to 19 of a `player-seed` round (V-38), in the order the page shows
// them; check 17's result is run first, the others are pure over the facts.

import type { CheckResult } from "./check-result.ts";
import { checkCommitment, checkStart } from "./player-seed-checks.ts";
import { checkEvidence } from "./player-seed-evidence-check.ts";
import type { SeedFacts } from "./player-seed-facts.ts";
import {
  checkReceipt,
  checkSecret,
  checkSeedParts,
} from "./player-seed-receipt-checks.ts";
import { checkRefused } from "./player-seed-refused.ts";

export const seedChecks = (
  f: SeedFacts,
  ended: boolean,
  link: "none" | "unreadable" | "evidence",
  result: CheckResult,
): readonly CheckResult[] => [
  checkCommitment(f),
  checkStart(f),
  checkSeedParts(f),
  checkReceipt(f),
  checkSecret(f, ended),
  result,
  checkRefused(f),
  checkEvidence(f, link),
];
