// Check 10, item 10 (V-23): the engine's signed close statement
// (`closeAuthorization`, the document's `CloseRoundAuth`), which fixes the last
// action of the list. It is signed under the registry domain check 3 selected
// and by the pinned runtime signer, the key `createRoundAuth` is signed by
// (`commitment.adminSigner`); the page recomputes its digest with `signing`
// (`hashCloseRoundAuth`, the fields in the signing spec's order, `roundId` the
// signed `newRound`'s). Compared: the signature with the pinned signer,
// `lastActionHash` with the last signed action's struct hash the page
// recomputed (32 zero bytes with no action), `payout` (in base units, in the
// bet's decimals and currency) with the payout check 7 recomputed, and
// `expired` with the body's `closeReason`. `resultHash` is signed but the
// document does not say what it is computed from, so it is shown as not
// checked; `expiry` is signed and compared with nothing (the page has no
// clock, and the document states no rule). Completeness is established when the
// signature and `lastActionHash` match. Pure: no clock, no fetch.

import {
  type Bytes32,
  hashCloseRoundAuth,
  recoverAddress,
  SigningError,
  typedDataDigest,
} from "@intraverse/se-client-signing";

import { compare, type Comparison } from "./fairness-checks.ts";
import { MESSAGES as M } from "./messages.ts";
import type { ConfigCloseEvidence } from "./round-evidence-records.ts";
import type { CloseAuthorizationEvidence } from "./round-evidence-start.ts";
import type { BetEvidence } from "./round-evidence.ts";
import { byBytes } from "./signed-hash.ts";
import { formatAmount } from "./verify-amount.ts";

/** `lastActionHash` of a round that ended with no action. */
export const ZERO_HASH = `0x${"00".repeat(32)}`;

/** What the item recomputes from, all of it the page's own. */
export type CloseInputs = {
  /** `newRound.roundId`. */
  readonly round: Bytes32;
  /** The domain separator of the registry pair check 3 selected. */
  readonly separator: Bytes32;
  /** The pinned runtime signer, lowercase. */
  readonly signer: string;
  /** The last signed action's recomputed struct hash; `ZERO_HASH` with none. */
  readonly lastHash: string | undefined;
  /** The body's `closeReason` is `expired`. */
  readonly expired: boolean;
  /** The body's `bet`, whose decimals and currency the payout is written in. */
  readonly bet: BetEvidence | undefined;
  /** The payout check 7 recomputed, as the page writes it; none if it did not. */
  readonly payout: string | undefined;
};

export type CloseItem = {
  readonly comparisons: readonly Comparison[];
  /** The signature and `lastActionHash` match: no later action was dropped. */
  readonly complete: boolean;
  /** The fields the page did not check, each with why. */
  readonly unchecked: readonly string[];
  /** The field `signing` refused, when it did. */
  readonly refusal: string | undefined;
};

/** Item 10 of a round whose close is a signed statement, over its `T_0`. */
export type SignedCloseItem = (ready: string, input: CloseInputs) => CloseItem;

const recovered = (
  auth: CloseAuthorizationEvidence,
  input: CloseInputs,
): { readonly address?: string; readonly refusal?: string } => {
  let digest: Bytes32;
  try {
    digest = typedDataDigest(
      input.separator,
      hashCloseRoundAuth({
        roundId: input.round,
        payoutAmount: auth.payout.value,
        expired: auth.expired,
        resultHash: auth.resultHash as Bytes32,
        lastActionHash: auth.lastActionHash as Bytes32,
        expiry: BigInt(auth.expiry),
      }),
    );
  } catch {
    return { refusal: "message" };
  }
  try {
    // Refuses a signature that is not canonical and the zero address.
    return { address: recoverAddress(digest, auth.signature).toLowerCase() };
  } catch (error) {
    const code = error instanceof SigningError ? error.code : "invalid";
    return { refusal: `signature, ${code}` };
  }
};

/** The payout as signed: base units, read in the bet's decimals and currency. */
const signedPayout = (auth: ConfigCloseEvidence, bet: BetEvidence): string => {
  const read = formatAmount(auth.payout.value, bet.decimals, bet.currency);
  // The Amount's own decimals and currency are not signed: say when they differ.
  return read === auth.payout.formatted
    ? read
    : `${read} (${M["actions.closeAmountSays"]} ${auth.payout.formatted})`;
};

/** What each line of a signed close is called. */
export type CloseNames = {
  readonly last: string;
  readonly payout: string;
  readonly expired: string;
  readonly states: string;
};

/** The signed values the page recomputed otherwise, whatever carries them. */
export const statedFields = (
  auth: ConfigCloseEvidence,
  input: CloseInputs,
  names: CloseNames,
): {
  readonly last: Comparison;
  /** None when check 7 recomputed no payout. */
  readonly paid: readonly Comparison[];
  readonly expired: Comparison;
} => {
  const last: Comparison = {
    ...byBytes(names.last, input.lastHash, auth.lastActionHash),
    labels: {
      recomputed: M["actions.lastHash"],
      evidence: names.states,
    },
  };
  const expired: Comparison = {
    ...compare(names.expired, String(input.expired), String(auth.expired)),
    labels: {
      recomputed: M["actions.closeReason"],
      evidence: names.states,
    },
  };
  const { bet, payout } = input;
  const paid: readonly Comparison[] =
    payout === undefined || bet === undefined
      ? []
      : [
          {
            ...compare(names.payout, payout, signedPayout(auth, bet)),
            labels: {
              recomputed: M["actions.closePayoutRecomputed"],
              evidence: names.states,
            },
          },
        ];
  return { last, paid, expired };
};

export const closeItem = (
  auth: CloseAuthorizationEvidence,
  input: CloseInputs,
): CloseItem => {
  const { address, refusal } = recovered(auth, input);
  const signature: Comparison = {
    ...byBytes(M["actions.closeSignature"], input.signer, address),
    labels: {
      recomputed: M["actions.closeSigner"],
      evidence: M["actions.recovered"],
    },
  };
  const { last, paid, expired } = statedFields(auth, input, {
    last: M["actions.closeLast"],
    payout: M["actions.closePayout"],
    expired: M["actions.closeExpired"],
    states: M["actions.closeStates"],
  });
  return {
    comparisons: [signature, last, ...paid, expired],
    complete: signature.matches && last.matches,
    unchecked: [
      M["actions.closeResultHash"],
      ...(paid.length === 0 ? [M["actions.closeNoPayout"]] : []),
    ],
    refusal,
  };
};

/** Both signed closes of a round as one item: each must hold. */
export const joinedClose = (
  closes: readonly (CloseItem | undefined)[],
): CloseItem | undefined => {
  const items = closes.filter(c => c !== undefined);
  return items.length === 0
    ? undefined
    : {
        comparisons: items.flatMap(c => c.comparisons),
        complete: items.every(c => c.complete),
        unchecked: items.flatMap(c => c.unchecked),
        refusal: items.find(c => c.refusal !== undefined)?.refusal,
      };
};

/**
 * The items the page did not check, as listed under the check (V-13); the
 * list's completeness is one unless the close authorization names its last
 * action, and the close authorization's own unchecked fields follow.
 */
export const uncheckedItems = (
  reasons: readonly (string | undefined)[],
  close?: CloseItem,
): string[] => [
  ...[
    M["actions.item5"],
    M["actions.item6"],
    M["actions.item7"],
    M["actions.item8"],
    M["actions.item9"],
  ].flatMap((item, i) => {
    const reason = reasons[i];
    return reason === undefined ? [] : [`${item}: ${reason}`];
  }),
  ...(close?.complete === true ? [] : [M["actions.completeness"]]),
  ...(close?.unchecked ?? []),
];

export const refusedClose = (close: CloseItem | undefined): string[] =>
  close?.refusal === undefined
    ? []
    : [
        `${M["actions.refusedNote"]} (the close authorization, ${close.refusal})`,
      ];

/** Every item the signed actions give is unread: no list, or one too long. */
export const UNREAD = uncheckedItems(
  Array.from({ length: 5 }, () => M["actions.notRead"]),
);
