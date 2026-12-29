// Check 10, item 10, over a round's record (V-23): the engine's signed `closed`
// statement, which fixes the last action, the payout, and the time-limit flag
// through its evidence hash. Pure.

import { signedBy, statementSigner } from "./batched-statements.ts";
import { compare } from "./check-result.ts";
import { RECORDS } from "./messages-records.ts";
import { signerSet, type SeedFacts } from "./player-seed-facts.ts";
import { closedConfigHash } from "./record-codec.ts";
import { configCloseOf } from "./round-evidence-records.ts";
import {
  type CloseNames,
  type SignedCloseItem,
  statedFields,
} from "./signed-close-authorization.ts";
import { byBytes } from "./signed-hash.ts";

const NAMES: CloseNames = {
  last: RECORDS.closeLast,
  payout: RECORDS.closePayout,
  expired: RECORDS.closeExpired,
  states: RECORDS.closeStates,
};

/**
 * Item 10 over the round's `closed` record, whatever else the body carries;
 * none for a round without one.
 */
export const batchedCloseOf = (f: SeedFacts): SignedCloseItem | undefined => {
  const { pair, evidence } = f;
  const records = evidence.playerSeed?.records;
  if (pair === undefined || records === undefined) return undefined;
  const batched = records.form === "batched";
  const statement = records.statements.find(s => s.kind === "closed");
  const recorded =
    records.close !== undefined || (batched && statement !== undefined);
  // The engine never signs a close authorization for a batched round.
  const authorized = batched && evidence.closeAuthorization !== undefined;
  if (!recorded && !authorized) return undefined;
  const close = configCloseOf(records);
  return (ready, input) => {
    const extra = authorized
      ? [compare(RECORDS.closeAuthorization, "none", "present")]
      : [];
    if (!recorded) {
      return {
        comparisons: extra,
        complete: false,
        unchecked: [],
        refusal: undefined,
      };
    }
    const signature = signedBy(
      RECORDS.closeSignature,
      signerSet(f, pair),
      () => {
        if (statement === undefined) throw new Error("no closed statement");
        return statementSigner(pair.domain, input.round, statement);
      },
    );
    const evidenceHash = byBytes(
      RECORDS.closeEvidence,
      close && closedConfigHash(ready, close),
      statement?.evidence,
    );
    const stated = close && statedFields(close, input, NAMES);
    return {
      comparisons: [
        ...extra,
        signature,
        evidenceHash,
        ...(stated ? [stated.last, ...stated.paid, stated.expired] : []),
      ],
      complete:
        signature.matches &&
        evidenceHash.matches &&
        stated?.last.matches === true,
      unchecked: [
        RECORDS.closeResultHash,
        ...(stated?.paid.length === 0 ? [RECORDS.closeNoPayout] : []),
      ],
      refusal: undefined,
    };
  };
};
