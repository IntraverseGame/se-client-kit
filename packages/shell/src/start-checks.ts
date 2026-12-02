// The signed start's checks on the Snapshot (W-75, W-76, W-79), in W-79's
// order, after W-53 and W-52's Snapshot checks: the pinned draw registry
// domain and Solana cluster, then the engine's `StartIssued` against the
// pinned runtime signer, then the round, the session, the currency, and the
// stake. The first that fails is the answer, and nothing is signed. The
// configuration is the only trust anchor: nothing here is taken from the
// Snapshot in its place. Nothing in it is secret.

import {
  type Bytes32,
  type Domain,
  sessionIdBytes32,
  verifyStartIssued,
} from "@intraverse/se-client-signing";

import { base58Bytes32 } from "./base58.ts";
import { asciiBytes32, roundIdBytes32 } from "./bytes32-text.ts";
import type { ChainConfig } from "./chain-config.ts";
import {
  REGISTRY_DOMAIN_NAME,
  REGISTRY_DOMAIN_VERSION,
  type StartRequest,
} from "./create-round-auth.ts";
import type { RoundSnapshot } from "./round-request.ts";
import {
  type ClientSeed,
  expectedStake,
  type ModeCost,
  wholeSeconds,
} from "./start-inputs.ts";
import { solanaSourceOf } from "./start-slot.ts";

/**
 * Why no start was signed for a round whose Snapshot carried `start`: no
 * `drawRegistryDomain` pinned (W-75), no `solana` source to pin the cluster
 * (W-79), `StartIssued` missing or not the runtime signer's (W-76), another
 * round, another session, a currency with no `bytes32` form, a stake that is
 * not the checked one (W-79), no usable slot (W-78), or the signed deadline
 * passed before the signature (W-79).
 */
export type StartFailure =
  | "no-draw-domain"
  | "no-cluster"
  | "issuance"
  | "round"
  | "session"
  | "currency"
  | "stake"
  | "no-slot"
  | "deadline";

/** The engine's `StartIssued`, verified (W-76): kept with the evidence. */
export type VerifiedIssuance = {
  readonly secretHash: Bytes32;
  /** `start.expiresAt` as the Snapshot gave it. */
  readonly expiresAt: string;
  /** The signed deadline: whole Unix seconds, a decimal string. */
  readonly deadline: string;
  /** The runtime signer's signature over `StartIssued`. */
  readonly issued: string;
};

/** A refusal of the start, as the backend gave it (W-81). */
export type StartRefusal = {
  /** `SIGNED_START_FAILED`, `SECOND_START`, or another Play API code. */
  readonly code: string;
  /** The backend's refusal detail, when the problem carries one. */
  readonly detail?: string;
};

/** A `startReceipt` verified against the start the shell sent (W-80). */
export type StartReceipt = {
  readonly startHash: Bytes32;
  readonly signature: string;
};

/**
 * What the UI is shown of a book round's signed start (W-77, W-78, W-80, W-81):
 * public values for the round's details, never the action key. Each member is
 * absent until the shell has it.
 */
export type SignedStartState = {
  /** The engine's `StartIssued`, verified (W-76). */
  readonly issuance?: VerifiedIssuance;
  /** The client seed the start binds, the player's or generated (W-77). */
  readonly clientSeed?: ClientSeed;
  /** The signed slot (W-78): `slotSource` 1 the kit's read, 2 the fallback. */
  readonly slot?: {
    readonly slot: string;
    readonly blockhash: Bytes32;
    readonly slotSource: 1 | 2;
    /** The kit's read ran with a quorum of 1 (W-26a's degraded mode). */
    readonly degraded: boolean;
  };
  /** The signed start's EIP-712 digest. */
  readonly startHash?: Bytes32;
  /** The engine's acknowledgement of that start, verified (W-80). */
  readonly receipt?: StartReceipt;
  /** The backend's refusal of the start (W-81); never retried. */
  readonly refusal?: StartRefusal;
};

/** What passed the checks: every field the start signs but seed and slot. */
export type CheckedStart = {
  readonly domain: Domain;
  readonly issuance: VerifiedIssuance;
  readonly deadline: bigint;
  readonly round: Bytes32;
  readonly session: Bytes32;
  readonly currency: Bytes32;
  readonly stake: bigint;
  readonly cluster: Bytes32;
};

export type StartCheckInput = {
  readonly config: ChainConfig;
  /** The round the shell tracks: the start's answer named it. */
  readonly roundId: string;
  readonly request: StartRequest;
  /** The session's id from the redeem (`ses_` and 32 hex digits). */
  readonly sessionId: string;
  readonly modeCost: ModeCost;
};

type WithStart = RoundSnapshot & {
  readonly start: NonNullable<RoundSnapshot["start"]>;
};

const issuedBy = (
  config: ChainConfig,
  domain: Domain,
  round: Bytes32,
  snapshot: WithStart,
  deadline: bigint,
): boolean => {
  try {
    return verifyStartIssued(
      domain,
      {
        round,
        secretHash: snapshot.start.secretHash as Bytes32,
        expiresAt: deadline,
      },
      snapshot.start.issued,
      config.runtimeSigner,
    );
  } catch {
    // A field outside its type, or a signature recovery refused: fail closed.
    return false;
  }
};

const sessionOf = (sessionId: string): Bytes32 | undefined => {
  try {
    return sessionIdBytes32(sessionId);
  } catch {
    return undefined;
  }
};

/** W-79's checks up to the stake, in order; the first failure, or the start. */
export const checkStart = (
  input: StartCheckInput,
  snapshot: WithStart,
): CheckedStart | StartFailure => {
  const { config, request } = input;
  const pins = config.drawRegistryDomain;
  if (pins === undefined) return "no-draw-domain";
  const genesis = solanaSourceOf(config)?.genesisHash;
  const cluster = base58Bytes32(genesis);
  if (cluster === undefined) return "no-cluster";
  const domain: Domain = {
    name: REGISTRY_DOMAIN_NAME,
    version: REGISTRY_DOMAIN_VERSION,
    chainId: pins.chainId,
    verifyingContract: pins.verifyingContract,
  };
  const round = roundIdBytes32(snapshot.roundId);
  const deadline = wholeSeconds(snapshot.start.expiresAt);
  if (
    snapshot.status !== "starting" ||
    round === undefined ||
    deadline === undefined ||
    !issuedBy(config, domain, round, snapshot, deadline)
  ) {
    return "issuance";
  }
  if (snapshot.roundId !== input.roundId) return "round";
  const session = sessionOf(input.sessionId);
  if (session === undefined || snapshot.context.sessionId !== input.sessionId) {
    return "session";
  }
  const currency = asciiBytes32(request.bet.unit);
  if (currency === undefined) return "currency";
  if (snapshot.config.kind !== "book") return "stake";
  const cost = input.modeCost({
    packageHash: snapshot.config.packageHash,
    mode: snapshot.config.model,
  });
  const stake =
    cost === undefined ? undefined : expectedStake(request.bet.value, cost);
  if (stake === undefined || stake !== BigInt(snapshot.start.stake)) {
    return "stake";
  }
  return Object.freeze({
    domain: Object.freeze(domain),
    issuance: Object.freeze({
      secretHash: snapshot.start.secretHash.toLowerCase() as Bytes32,
      expiresAt: snapshot.start.expiresAt,
      deadline: deadline.toString(),
      issued: snapshot.start.issued,
    }),
    deadline,
    round,
    session,
    currency,
    stake,
    cluster,
  });
};
