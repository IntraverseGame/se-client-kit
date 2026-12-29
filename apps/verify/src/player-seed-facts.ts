// What a `player-seed` round's checks (V-38) share: the commitment, the
// starts, the accepted start, the pinned pair the commitment's domain selects
// (V-3, V-3b), and the opening record, read once from the body. The domain and
// the signer are the configuration's, whatever the body or the link names.

import {
  type Address,
  type Bytes32,
  type Domain,
  type Evidence,
  hashPlayerSeed,
  mixPlayerSeed,
  type PlayerSeedStart,
  type RoundCommitment,
  sameHex,
  type StartReceipt,
  type StartResult,
  typedSeedHex,
} from "@intraverse/se-client-signing";

import type { VerifyConfig } from "./environment-config.ts";
import { type OpeningRecord, readOpeningRecord } from "./opening-record.ts";
import type { PinPair } from "./pin-pairs.ts";
import type {
  SeedCommitmentEvidence,
  SeedReceiptEvidence,
  SeedStartEvidence,
  SeedStartWithReceipt,
} from "./round-evidence-seed.ts";
import type { RoundEvidence } from "./round-evidence.ts";
import { DOMAIN_NAME, DOMAIN_VERSION } from "./signed-hash.ts";

/** The pair the commitment's domain selects, and the domain it signs under. */
export type SeedPair = {
  readonly pin: PinPair;
  readonly domain: Domain;
  /** The pinned engine signer. */
  readonly signer: Address;
};

export type SeedFacts = {
  readonly evidence: RoundEvidence;
  readonly asked: string;
  readonly config: VerifyConfig;
  /** The player's own evidence from the link, when it was readable. */
  readonly linked: Evidence | undefined;
  readonly commitment: SeedCommitmentEvidence | undefined;
  readonly starts: readonly SeedStartWithReceipt[];
  /** The start the engine accepted (receipt result 1), if any. */
  readonly accepted: SeedStartWithReceipt | undefined;
  readonly pair: SeedPair | undefined;
  readonly record: OpeningRecord | undefined;
  readonly isBook: boolean;
};

const PLAYED_OUT: ReadonlySet<string> = new Set(["won", "lost"]);

/**
 * A config round its time limit ended before the first move: the body calls it
 * canceled and gives no payout, and its record is a close that pays the bet
 * back.
 */
export const isUnplayedExpiry = ({ evidence, isBook }: SeedFacts): boolean =>
  !isBook &&
  evidence.status === "canceled" &&
  evidence.closeReason === "expired" &&
  evidence.actions.length === 0;

/** The round's last record is `closed`. */
export const endsClosed = (f: SeedFacts): boolean =>
  PLAYED_OUT.has(f.evidence.status) || isUnplayedExpiry(f);

/** The round ended with no close: canceled, voided, or refused. */
export const isOff = (f: SeedFacts): boolean =>
  f.evidence.closure !== undefined ||
  (f.evidence.status === "canceled" && !isUnplayedExpiry(f));

/**
 * A config round voided or refused with no accepted start: the engine signs its
 * records only after one, so it has none.
 */
export const neverStarted = (f: SeedFacts): boolean =>
  !f.isBook && f.evidence.closure !== undefined && f.accepted === undefined;

/** Whether two hex values are the same bytes; false when either is absent. */
export const same = (a: string | undefined, b: string | undefined): boolean =>
  a !== undefined && b !== undefined && sameHex(a, b);

export const hx = (value: string): `0x${string}` => value as `0x${string}`;

/** The commitment's typed-data message, from the body's fields. */
export const commitmentMessage = (
  c: SeedCommitmentEvidence,
): RoundCommitment => ({
  round: hx(c.round),
  recordHash: hx(c.recordHash),
  secretHash: hx(c.secretHash),
  playerSeedHash: hx(c.playerSeedHash),
  actionKey: hx(c.actionKey),
  currency: hx(c.currency),
  stake: c.stake,
  gameId: c.gameId,
  gameVersion: c.gameVersion,
  termsHash: hx(c.termsHash),
  startDeadline: String(c.startDeadline),
});

export const startMessage = (s: SeedStartEvidence): PlayerSeedStart => ({
  round: hx(s.round),
  commitment: hx(s.commitment),
  fresh: hx(s.fresh),
  typed: hx(s.typed),
});

export const receiptMessage = (r: SeedReceiptEvidence): StartReceipt => ({
  round: hx(r.round),
  start: hx(r.start),
  standing: hx(r.standing),
  result: r.result as StartResult,
  receivedAt: String(r.receivedAt),
});

/**
 * The pinned pair whose registry domain (the draw registry's for a book round,
 * the config registry's otherwise) is the one the commitment names, among the
 * current pair and the earlier ones (V-3b); a commitment that names none is
 * read under the current pair. `undefined` when no pinned pair matches.
 */
const pairFor = (
  config: VerifyConfig,
  c: SeedCommitmentEvidence,
  isBook: boolean,
): SeedPair | undefined => {
  for (const pin of [config, ...config.earlierPins]) {
    const d = isBook ? pin.drawRegistryDomain : pin.registryDomain;
    if (
      d !== undefined &&
      (c.registryChainId === undefined ||
        BigInt(c.registryChainId) === d.chainId) &&
      (c.registryAddress === undefined ||
        c.registryAddress.toLowerCase() === d.verifyingContract) &&
      (c.signer === undefined || c.signer.toLowerCase() === pin.runtimeSigner)
    ) {
      return {
        pin,
        domain: {
          name: DOMAIN_NAME,
          version: DOMAIN_VERSION,
          chainId: d.chainId,
          verifyingContract: d.verifyingContract,
        },
        signer: pin.runtimeSigner,
      };
    }
  }
  return undefined;
};

/**
 * The signers a batched record may be signed by (V-47): the pinned one of every
 * pair with the round's registry domain, the current pair and the earlier
 * ones.
 */
export const signerSet = (f: SeedFacts, { domain }: SeedPair): Address[] =>
  [f.config, ...f.config.earlierPins].flatMap(pin => {
    const d = f.isBook ? pin.drawRegistryDomain : pin.registryDomain;
    return d?.chainId === domain.chainId &&
      d.verifyingContract === domain.verifyingContract
      ? [pin.runtimeSigner]
      : [];
  });

export const factsOf = (
  config: VerifyConfig,
  evidence: RoundEvidence,
  asked: string,
  linked?: Evidence,
): SeedFacts => {
  const body = evidence.playerSeed;
  const commitment = body?.commitment;
  const isBook = evidence.book !== undefined;
  const starts = body?.starts ?? [];
  return {
    evidence,
    asked,
    config,
    linked,
    commitment,
    starts,
    accepted: starts.find(s => s.receipt.result === 1),
    pair: commitment && pairFor(config, commitment, isBook),
    record:
      body?.openingRecord === undefined
        ? undefined
        : readOpeningRecord(body.openingRecord, isBook ? "draw" : "config"),
    isBook,
  };
};

/**
 * The player's seed `p` of a start's parts (`fresh` and the typed bytes), or
 * `undefined` for parts the signing package refuses.
 */
export const playerSeedOf = (
  fresh: string,
  typed: string,
): Bytes32 | undefined => {
  try {
    return mixPlayerSeed(hx(fresh), hx(typed));
  } catch {
    return undefined;
  }
};

/** `playerSeedHash` of a start's parts, or `undefined` when refused. */
export const seedHashOfParts = (
  fresh: string,
  typed: string,
): Bytes32 | undefined => {
  const p = playerSeedOf(fresh, typed);
  return p === undefined ? undefined : hashPlayerSeed(p);
};

/**
 * The player's own typed text as the hex a start carries; `undefined` if
 * refused.
 */
export const linkedTypedHex = (linked: Evidence): string | undefined => {
  try {
    return typedSeedHex(linked.typed);
  } catch {
    return undefined;
  }
};
