// What the page concludes about a round (V-6 to V-8), and the parts a config
// round's checks (`verify-round.ts`) and a book round's (`book-checks.ts`)
// share: a kernel check as a check result, the ended statuses, the wait of a
// round that has not ended (A-2), and the verdict of failed checks.

import type { ChainReadFailure } from "./chain-read.ts";
import {
  type CheckId,
  type CheckResult,
  notChecked,
  settled,
} from "./check-result.ts";
import type { KernelCheck } from "./fairness-checks.ts";
import { kernelFor } from "./kernels.ts";
import type { RoundEvidence } from "./round-evidence.ts";

/** What the page concludes from its own checks. */
export type Verdict =
  /**
   * Every applicable check passed (V-6). `unsigned: "cancel"` qualifies it
   * (V-6a): a canceled book round's cancel is not authenticated by a signed
   * action (a book round has none, V-18), so the result does not show the
   * player canceled it. A config round has no qualification: it reaches V-6
   * only with check 10 matching, which authenticates its path, picks, or
   * cancel.
   */
  | {
      readonly kind: "matches";
      readonly unsigned?: "cancel" | undefined;
      /**
       * A `player-seed` round (V-38): the checks that were not run, which
       * qualify the match, by their number (14 and 19 without the player's
       * evidence, 20 without a record read).
       */
      readonly unrun?: readonly CheckId[] | undefined;
    }
  /** At least one check failed; the page names each (V-7). */
  | { readonly kind: "mismatch"; readonly failed: readonly CheckId[] }
  /** Only check 6 failed: the chain could not be read well enough (V-7). */
  | { readonly kind: "chain-unverified" }
  /** The round cannot be recomputed (V-8). */
  | {
      readonly kind: "not-recomputable";
      readonly reason:
        | "not-ended"
        | "unknown-kernel"
        /**
         * An ended config round whose check 10, the signed actions, is not
         * "matches": nothing signed fixes the played path (V-8, V-23).
         */
        | "actions-not-checked"
        /**
         * An ended config round whose payout and status check 7 did not
         * recompute: an end the vendored steps payout vectors and the verify
         * API document do not cover, or no signed path to settle over (V-8,
         * #290).
         */
        | "payout-not-recomputed"
        | "voided"
        | "refused"
        /**
         * A `player-seed` round whose secret, accepted start, or commitment the
         * data lacks: the result was not recomputed (V-38).
         */
        | "player-seed-result"
        /** A `startRule` this page does not implement (V-37). */
        | "unknown-rule-set"
        /**
         * An ended book round: its payout and won or lost label were not
         * recomputed (V-20).
         */
        | "book-payout";
    };

export type RoundReport = {
  readonly roundId: string;
  readonly evidence: RoundEvidence;
  readonly checks: readonly CheckResult[];
  readonly verdict: Verdict;
  /** What the link's fragment held (V-36); `unreadable` is said on the page. */
  readonly link?: "none" | "unreadable" | "evidence" | undefined;
};

/** Whether the page implements kernel version `version` (V-12a). */
export const isKnownKernel = (version: number): boolean =>
  kernelFor(version) !== undefined;

/** The statuses of a round that has ended. */
export const ENDED: ReadonlySet<string> = new Set(["won", "lost", "canceled"]);

/** A kernel check (checks 5 and 7) as the result the page shows. */
export const fromKernel = (id: CheckId, check: KernelCheck): CheckResult => {
  if (check.kind === "not-recomputable") {
    return notChecked(
      id,
      `Kernel version ${check.kernelVersion} is not implemented.`,
    );
  }
  if (check.kind === "refused") {
    return settled(
      id,
      [
        {
          name: check.name,
          recomputed: undefined,
          evidence: undefined,
          matches: false,
        },
      ],
      {
        note: `A value was refused (${check.error}).`,
      },
    );
  }
  return settled(id, check.comparisons, {
    ...(check.note === undefined ? {} : { note: check.note }),
    ...(check.losers === undefined ? {} : { losers: check.losers }),
    details: Object.entries(check.values).map(([label, value]) => ({
      label,
      value,
    })),
  });
};

/**
 * For a round that has not ended (V-8), a check that failed only because the
 * evidence does not carry a value yet (e.g. `readyHash` before the round is
 * ready) waits for the round's end: it is not checked, not a mismatch. A check
 * whose evidence is present and differs stays a mismatch.
 */
const WAITS = "It waits for the round's end.";
// A-2 (specs/verify-page.md, decided 2026-10-20): only these chain-read
// failures can mean block N does not exist yet; any other still surfaces.
const CHAIN_FAILURES_THAT_WAIT: ReadonlySet<ChainReadFailure> = new Set([
  "too-few",
  "no-block",
]);
// ASSUMPTION A-2 (specs/verify-page.md): a round that has not ended waits for
// evidence it does not carry yet, rather than failing on it.
export const waitsForEnd = (check: CheckResult): CheckResult => {
  if (
    check.status === "mismatch" &&
    check.comparisons.every(c => c.matches || c.evidence === undefined)
  ) {
    return notChecked(check.id, WAITS);
  }
  // Block N may not exist yet while the round runs: such a chain read waits too.
  if (
    check.status === "unverified" &&
    check.chainFailure !== undefined &&
    CHAIN_FAILURES_THAT_WAIT.has(check.chainFailure)
  ) {
    return {
      ...notChecked(check.id, `${check.note ?? ""} ${WAITS}`.trim()),
      details: check.details,
    };
  }
  return check;
};

/**
 * The verdict of failed checks, before any other (V-7): every failed check,
 * with check 6 when it could not be verified too; check 6 alone is V-7's chain
 * wording. `undefined` when no check failed.
 */
export const failureVerdict = (
  checks: readonly CheckResult[],
): Verdict | undefined => {
  const failed = checks.filter(c => c.status === "mismatch").map(c => c.id);
  const unverified = checks
    .filter(c => c.status === "unverified")
    .map(c => c.id);
  if (failed.length > 0) {
    return {
      kind: "mismatch",
      failed: [...failed, ...unverified].toSorted((a, b) => a - b),
    };
  }
  return unverified.length > 0 ? { kind: "chain-unverified" } : undefined;
};
