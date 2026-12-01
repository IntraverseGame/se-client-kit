// Test-only: tampers of a recorded steps body's close statement
// (`closeAuthorization`, check 10's item 10, V-23), over `fixtures/recorded-steps.ts`.

import type { CloseAuthorizationEvidence } from "../round-evidence-start.ts";
import type { RoundEvidence } from "../round-evidence.ts";
import { formatAmount } from "../verify-amount.ts";
import { type RecordedName, runRecorded } from "./recorded-steps.ts";

/** A change of a recorded body's close statement (a tamper). */
export const withClose =
  (patch: Partial<CloseAuthorizationEvidence>) =>
  (evidence: RoundEvidence): RoundEvidence => ({
    ...evidence,
    ...(evidence.closeAuthorization === undefined
      ? {}
      : { closeAuthorization: { ...evidence.closeAuthorization, ...patch } }),
  });

/** The close statement's payout one base unit more (the bodies pay in USD). */
export const closePayoutPlusOne = (evidence: RoundEvidence): RoundEvidence => {
  const value = (evidence.closeAuthorization?.payout.value ?? 0n) + 1n;
  return withClose({
    payout: { value, unit: "USD", formatted: formatAmount(value, 2, "USD") },
  })(evidence);
};

/** The close statement's `expired` flag flipped. */
export const closeExpiredFlipped = (evidence: RoundEvidence): RoundEvidence =>
  withClose({ expired: evidence.closeAuthorization?.expired !== true })(
    evidence,
  );

/** The signature of another recorded body's close statement. */
export const closeSignatureOf = async (name: RecordedName): Promise<string> =>
  (await runRecorded(name)).evidence.closeAuthorization?.signature ?? "";

/** The names of check 10's comparisons that do not match. */
export const failedNames = async (
  name: RecordedName,
  change: (evidence: RoundEvidence) => RoundEvidence,
): Promise<string[]> =>
  (await runRecorded(name, change)).check10.comparisons
    .filter(c => !c.matches)
    .map(c => c.name);
