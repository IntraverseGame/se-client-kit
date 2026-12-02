// A book round's signed start (`submitStart`, RFC-008, W-80), apart from the
// other operations.

import {
  type AuthorizedCallOptions,
  type PlayResult,
  snapshotCall,
} from "./operations.ts";
import type { SubmitStartRequest } from "./play-api.ts";
import type { Transport } from "./transport.ts";

/**
 * Passes a book round's signed start (`submitStart`, W-80), repeated as
 * `continueRound` is (retry class `idempotent`): the document answers the
 * identical signed data resent with the round as it stands, so a repeat, the
 * same bytes, can never be a second start. The body is sent as the caller built
 * it, never read, checked, or normalized. A different start for the round is
 * `SECOND_START` (422), which leaves the round unchanged, and a refused first
 * start is `SIGNED_START_FAILED` (422); both are `retryable: false`, so neither
 * is repeated. A `503` may answer a start that was taken when only its receipt
 * could not be signed: the identical body sent again reads the round as it
 * stands. Answers the round's Snapshot as `unknown`; the `startReceipt` an
 * acknowledged start carries (on the Snapshot or on the problem) is never read
 * here.
 */
export const submitStart = (
  transport: Transport,
  body: SubmitStartRequest,
  options: AuthorizedCallOptions,
): Promise<PlayResult<unknown>> =>
  snapshotCall(transport, "submitStart", options, "idempotent", body);
