// Check 17 of a drawn `player-seed` round (V-38, V-19): the drawn row and its
// payout from the round seed, and the result hash the accepted start gives.

import type { Bytes32 } from "@intraverse/se-client-signing";

import { checkDraw } from "./book-draw-check.ts";
import { adding, type CheckResult } from "./check-result.ts";
import type { SeedFacts } from "./player-seed-facts.ts";
import type { RoundEvidence } from "./round-evidence.ts";
import { byBytes } from "./signed-hash.ts";
import { resultHashOf } from "./start-signature-check.ts";

/** The same result, as check 17. */
const asCheck = (r: CheckResult): CheckResult => ({ ...r, id: 17 });

export const drawResult = async (
  f: SeedFacts,
  evidence: RoundEvidence,
  book: NonNullable<RoundEvidence["book"]>,
  round: string,
  seed: Bytes32,
  signal?: AbortSignal,
): Promise<CheckResult> => {
  const drawn = asCheck(await checkDraw(evidence, { ...book, seed }, signal));
  const accepted = f.accepted;
  return drawn.status === "not-applicable"
    ? drawn
    : accepted === undefined ||
        book.resultHash === undefined ||
        book.drawn === undefined ||
        evidence.payout === undefined ||
        evidence.payout.value >> 128n !== 0n
      ? drawn
      : adding(drawn, [
          byBytes(
            "book.resultHash",
            resultHashOf(
              round,
              book.packageHash,
              book.drawn.index,
              evidence.payout.value,
              accepted.start.digest,
            ),
            book.resultHash,
          ),
        ]);
};
