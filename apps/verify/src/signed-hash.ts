// Check 10 (V-23), items 1 to 3: what the page recomputes of one signed action,
// with `signing`: its struct hash as its kind's type, and the address its
// signature recovers to under the registry domain (strict `recoverAddress`: no
// normalization of a high `s` or a `v` of 0 or 1, no zero address). A value
// `signing` refuses is a refusal naming the field, never an exception. Pure.

import {
  type Bytes32,
  hashPlayerAction,
  hashPlayerCancel,
  hashPlayerCashOut,
  recoverAddress,
  SigningError,
  sameHex,
  typedDataDigest,
} from "@intraverse/se-client-signing";

import type { Comparison } from "./fairness-checks.ts";
import type { SignedActionEvidence } from "./round-evidence.ts";

const UINT32_MAX = 0xffff_ffff;
export const DOMAIN_NAME = "SuperEngine";
export const DOMAIN_VERSION = "1";

const HASH_OF = {
  action: hashPlayerAction,
  cash_out: hashPlayerCashOut,
  cancel: hashPlayerCancel,
} as const;

/** What the page recomputed of one action. */
export type Recomputed = {
  readonly structHash: string | undefined;
  readonly recovered: string | undefined;
  /** The refused field, when `signing` refused a value. */
  readonly refusal: string | undefined;
};

export const recompute = (
  a: SignedActionEvidence,
  round: Bytes32,
  separator: Bytes32,
): Recomputed => {
  if (a.sequence > UINT32_MAX) {
    return { structHash: undefined, recovered: undefined, refusal: "sequence" };
  }
  // A lone surrogate: `signing` refuses a text that is not well formed.
  if (/\p{Surrogate}/u.test(a.action)) {
    return { structHash: undefined, recovered: undefined, refusal: "action" };
  }
  let structHash: Bytes32;
  try {
    structHash = HASH_OF[a.kind]({
      action: a.action,
      path: a.path,
      sequence: a.sequence,
      round,
      previous: a.previous as Bytes32,
    });
  } catch {
    return { structHash: undefined, recovered: undefined, refusal: "message" };
  }
  try {
    // Refuses a signature that is not canonical and the zero address.
    const recovered = recoverAddress(
      typedDataDigest(separator, structHash),
      a.signature,
    );
    return {
      structHash,
      recovered: recovered.toLowerCase(),
      refusal: undefined,
    };
  } catch (error) {
    const code = error instanceof SigningError ? error.code : "invalid";
    return {
      structHash,
      recovered: undefined,
      refusal: `signature, ${code}`,
    };
  }
};

export const byBytes = (
  name: string,
  recomputed: string | undefined,
  evidence: string | undefined,
): Comparison => ({
  name,
  recomputed,
  evidence,
  matches: recomputed !== undefined && sameHex(recomputed, evidence),
});
