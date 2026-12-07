// Check 17 of a `player-seed` config round (V-38, V-12a): the board over the
// round seed: the played rows compared with the replay, the rows after them
// shown, and the status and the payout.

import type { Bytes32 } from "@intraverse/se-client-signing";

import { asciiBytes32 } from "./ascii-bytes32.ts";
import type { CheckResult } from "./check-result.ts";
import { outcomeInputsOf } from "./fairness-run.ts";
import { bytesFromHash, type Hash32 } from "./hex.ts";
import { boardDetails } from "./player-seed-board.ts";
import type { SeedFacts } from "./player-seed-facts.ts";
import { fromKernel } from "./round-report.ts";
import { checkOutcomeOfSeed } from "./seed-outcome-check.ts";

/** The currency word as text: ASCII, left-aligned, zero-padded. */
export const currencyText = (word: string): string | undefined => {
  const bytes = bytesFromHash(word);
  if (bytes === undefined) return undefined;
  const end = bytes.indexOf(0);
  const text = new TextDecoder().decode(bytes.slice(0, end < 0 ? 32 : end));
  return asciiBytes32(text)?.toLowerCase() === word.toLowerCase()
    ? text
    : undefined;
};

/** The result, or why the played path was not derived. */
export const configResult = async (
  f: SeedFacts,
  currency: string,
  stake: string,
  seed: Bytes32,
): Promise<CheckResult | string> => {
  const { evidence } = f;
  const authorized = currencyText(currency);
  const inputs = outcomeInputsOf(
    evidence,
    authorized === undefined
      ? undefined
      : { value: BigInt(stake), currency: authorized },
  );
  if (inputs === undefined) {
    return "The played path is too long for this page to derive.";
  }
  const kernelResult = fromKernel(
    17,
    await checkOutcomeOfSeed(evidence.kernelVersion, seed as Hash32, {
      ...inputs,
      ...(evidence.reveal?.seed === undefined
        ? {}
        : { seed: evidence.reveal.seed as Hash32 }),
    }),
  );
  const board = boardDetails(f, seed, inputs.steps.length);
  return {
    ...kernelResult,
    details: [...(kernelResult.details ?? []), ...board],
  };
};
