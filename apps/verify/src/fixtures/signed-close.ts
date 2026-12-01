// Test-only: rounds whose list of signed actions is closed by the engine's
// signed close statement (`closeAuthorization`, check 10's item 10, V-23): the
// six `closeRound` rounds of the vendored `signing.json`, and ephemeral rounds
// whose close statement an ephemeral `createSigner` key signs (OQ-SA15: no key
// is written into a file, and the vendored test key is never read).

import { signingVectors } from "@intraverse/se-client-contracts/testing";
import {
  type Bytes32,
  createSigner,
  domainSeparator,
  hashCloseRoundAuth,
  typedDataDigest,
} from "@intraverse/se-client-signing";

import type { CloseAuthorizationEvidence } from "../round-evidence-start.ts";
import type { RoundEvidence } from "../round-evidence.ts";
import { ZERO_HASH } from "../signed-close-authorization.ts";
import { formatAmount } from "../verify-amount.ts";
import {
  ephemeralRound,
  type SignedRound,
  VECTOR_PINS,
  vectorRounds,
} from "./signed-actions.ts";

/** What a close statement signs: the fields of `CloseRoundAuth` but the round. */
type Signed = {
  readonly payout: bigint;
  readonly expired: boolean;
  readonly resultHash: string;
  readonly lastActionHash: string;
  readonly expiry: number;
};

/** The payout check 7 would write for `closedRound`'s signed payout (4364). */
export const CLOSED_PAYOUT = "43.64 USDT";

/**
 * An ephemeral round of `count` moves closed by an ephemeral runtime key (the
 * pinned signer of the returned round), its close statement signed over the
 * list's last struct hash (`ZERO_HASH` with none). `signed` replaces what it
 * signs (a valid signature over other values); `after` replaces a field once it
 * is signed (the signature no longer fits).
 */
export const closedRound = (
  count: number,
  signed: Partial<Signed> = {},
  after: Partial<CloseAuthorizationEvidence> = {},
): SignedRound => {
  const base = ephemeralRound(count);
  const key = createSigner();
  const values: Signed = {
    payout: 4364n,
    expired: false,
    resultHash: `0x${"11".repeat(32)}`,
    lastActionHash: base.structHashes.at(-1) ?? ZERO_HASH,
    expiry: 1_800_007_200,
    ...signed,
  };
  const separator = domainSeparator({
    name: "SuperEngine",
    version: "1",
    chainId: VECTOR_PINS.registryDomain.chainId,
    verifyingContract: VECTOR_PINS.registryDomain.verifyingContract,
  });
  const roundId = base.evidence.createRoundAuth?.newRound.roundId as Bytes32;
  const signature = key.sign(
    typedDataDigest(
      separator,
      hashCloseRoundAuth({
        roundId,
        payoutAmount: values.payout,
        expired: values.expired,
        resultHash: values.resultHash as Bytes32,
        lastActionHash: values.lastActionHash as Bytes32,
        expiry: BigInt(values.expiry),
      }),
    ),
  );
  const runtimeSigner = key.address.toLowerCase() as `0x${string}`;
  key.destroy();
  return {
    ...base,
    pins: { ...VECTOR_PINS, runtimeSigner },
    evidence: {
      ...base.evidence,
      bet: { value: 2000n, decimals: 2, currency: "USDT" },
      closeAuthorization: {
        payout: {
          formatted: formatAmount(values.payout, 2, "USDT"),
          value: values.payout,
          unit: "USDT",
        },
        expired: values.expired,
        resultHash: values.resultHash,
        lastActionHash: values.lastActionHash,
        expiry: values.expiry,
        signature,
        ...after,
      },
    },
  };
};

/** A round's close statement; it throws when the round has none. */
export const closeAuthorizationOf = (
  round: SignedRound,
): CloseAuthorizationEvidence => {
  const auth = round.evidence.closeAuthorization;
  if (auth === undefined) throw new TypeError("no closeAuthorization");
  return auth;
};

/** `evidence` with its close statement replaced by `auth`. */
export const withCloseAuthorization = (
  evidence: RoundEvidence,
  auth: CloseAuthorizationEvidence,
): RoundEvidence => ({ ...evidence, closeAuthorization: auth });

type VectorClose = {
  readonly result?: {
    readonly payoutAmount: string;
    readonly expired: boolean;
    readonly resultHash: string;
  } | null;
  readonly lastActionHash: string;
  readonly closeRoundAuth?: {
    readonly expiry: string;
    readonly signature: string;
    readonly signer: string;
  } | null;
};

/**
 * The `closeRound` rounds of `signing.json` (`vectorRounds` without the worked
 * round, in the file's order), with the vector's signed close statement as
 * `closeAuthorization` and its signer as the pinned one.
 */
export const vectorCloses = (): readonly SignedRound[] => {
  const { closes } = signingVectors as unknown as {
    readonly closes: readonly VectorClose[];
  };
  return vectorRounds()
    .slice(1)
    .flatMap((round, i) => {
      const close = closes[i];
      const result = close?.result;
      const auth = close?.closeRoundAuth;
      if (close === undefined || !result || !auth) return [];
      return [
        {
          ...round,
          pins: {
            ...VECTOR_PINS,
            runtimeSigner: auth.signer.toLowerCase() as `0x${string}`,
          },
          evidence: {
            ...round.evidence,
            ...(result.expired ? { closeReason: "expired" as const } : {}),
            closeAuthorization: {
              payout: {
                formatted: formatAmount(BigInt(result.payoutAmount), 6, "USDT"),
                value: BigInt(result.payoutAmount),
                unit: "USDT",
              },
              expired: result.expired,
              resultHash: result.resultHash,
              lastActionHash: close.lastActionHash,
              expiry: Number(auth.expiry),
              signature: auth.signature,
            },
          },
        },
      ];
    });
};
