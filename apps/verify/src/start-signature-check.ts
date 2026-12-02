// Check 11 of a signed-start book round (specs/verify-page.md, V-24, items 1
// and 5): its signed start against the round and the configured
// `drawRegistryDomain`, and the draw's `resultHash`. The signature is
// recovered with `signing`, strictly (no high `s`, no `v` of 0 or 1, no zero
// address, W-21), and a value `signing` refuses is a mismatch naming its
// error, never an exception.

import {
  type Bytes32,
  keccak256,
  type PlayerStart,
  playerStartHash,
  recoverAddress,
  SigningError,
} from "@intraverse/se-client-signing";

import { asciiBytes32 } from "./ascii-bytes32.ts";
import { missing } from "./book-draw-check.ts";
import {
  type CheckResult,
  compare,
  notChecked,
  settled,
} from "./check-result.ts";
import type { VerifyConfig } from "./environment-config.ts";
import { bytesFromHash, hashFromBytes } from "./hex.ts";
import { MESSAGES as M } from "./messages.ts";
import type { BookEvidence, RoundEvidence } from "./round-evidence.ts";
import { roundIdBytes32 } from "./round-id.ts";
import { byBytes, DOMAIN_NAME, DOMAIN_VERSION } from "./signed-hash.ts";

const word = (n: bigint): string => n.toString(16).padStart(64, "0");

/**
 * The draw registry's `resultHash` (item 5): `keccak256(abi.encode(roundId,
 * packageHash, drawnIndex, payoutAmount, startHash))`, each a 32-byte word;
 * `payout` is a `uint128`.
 */
export const resultHashOf = (
  round: string,
  packageHash: string,
  index: bigint,
  payout: bigint,
  startHash: string,
): string =>
  hashFromBytes(
    keccak256(
      bytesFromHash(
        `${round}${packageHash.slice(2)}${word(index)}${word(payout)}${startHash.slice(2)}`,
      ) as Uint8Array,
    ),
  );

/** The start's `startHash` and the address its signature recovers to. */
const recovered = (
  config: VerifyConfig,
  start: NonNullable<RoundEvidence["signedStart"]>,
): { startHash?: Bytes32; signer?: string; refusal?: string } => {
  const draw = config.drawRegistryDomain;
  if (draw === undefined) return { refusal: M["start.noDomain"] };
  let startHash: Bytes32 | undefined;
  try {
    startHash = playerStartHash(
      { name: DOMAIN_NAME, version: DOMAIN_VERSION, ...draw },
      // The fields are the type's, as the document's text (V-24).
      start.playerStart as unknown as PlayerStart,
    );
    return {
      startHash,
      signer: recoverAddress(startHash, start.signature).toLowerCase(),
    };
  } catch (error) {
    if (!(error instanceof SigningError)) throw error;
    return {
      ...(startHash === undefined ? {} : { startHash }),
      refusal: `${M["actions.refusedNote"]} (${error.code}).`,
    };
  }
};

/**
 * Check 11 (items 1 and 5): the signed round, currency, and stake against the
 * round asked for and its `bet`; the signature against `book.actionKey`; for a
 * draw, the recomputed `resultHash` against `book.resultHash` when the body
 * carries one, the on-chain record pending. The session is never verified: a
 * book round carries no key delegation (V-18), and the page has no session.
 */
export const checkSignedStart = (
  config: VerifyConfig,
  evidence: RoundEvidence,
  book: BookEvidence,
  asked: string,
): CheckResult => {
  const start = evidence.signedStart;
  if (start === undefined) {
    // A drawn round's start is published at its close.
    return evidence.status === "won" || evidence.status === "lost"
      ? (missing(11, [compare("signedStart", "present")]) as CheckResult)
      : notChecked(11, M["start.none"]);
  }
  const ps = start.playerStart;
  const { bet, payout } = evidence;
  const { drawn } = book;
  const round = roundIdBytes32(asked);
  const { startHash, signer, refusal } = recovered(config, start);
  const result =
    startHash === undefined ||
    drawn === undefined ||
    payout === undefined ||
    payout.value >> 128n !== 0n
      ? undefined
      : resultHashOf(
          round,
          book.packageHash,
          drawn.index,
          payout.value,
          startHash,
        );
  const comparisons = [
    compare("round", round, ps.round),
    compare("currency", bet && asciiBytes32(bet.currency), ps.currency),
    compare("stake", bet?.value.toString(), ps.stake),
    {
      ...byBytes("signer", book.actionKey, signer),
      labels: {
        recomputed: "book.actionKey",
        evidence: M["actions.recovered"],
      },
    },
    ...(result === undefined || book.resultHash === undefined
      ? []
      : [compare("book.resultHash", result, book.resultHash)]),
  ];
  const details = {
    startHash,
    resultHash: result,
    clientSeed: ps.clientSeed,
    slot: ps.slot,
    slotSource: `${String(ps.slotSource)}${ps.slotSource === 2 ? ` (${M["start.fallback"]})` : ""}`,
  };
  return settled(11, comparisons, {
    note: [
      refusal,
      M["start.session"],
      drawn === undefined ? "" : M["start.onchain"],
    ]
      .filter(Boolean)
      .join(" "),
    details: [
      ...Object.entries(details).flatMap(([label, value]) =>
        value === undefined ? [] : [{ label, value }],
      ),
      // The binding was not compared: say so, never imply it matched.
      ...(drawn !== undefined &&
      (result === undefined || book.resultHash === undefined)
        ? [{ label: "book.resultHash", value: M["check.notChecked"] }]
        : []),
    ],
  });
};
