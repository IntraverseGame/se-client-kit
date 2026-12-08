// The player-seed rule set's checks (W-83 to W-87), pure: the seed made before
// the bet, the commitment check, the receipt check, and the reveal check. The
// formulas, tags, and layouts are `signing`'s (the backend's vendored vectors);
// nothing here writes one. The configuration is the only trust anchor: the
// registry domain and the engine's signer come from it, never from a Snapshot.
// Nothing in it is secret.

import {
  type Address,
  type Bytes32,
  checkRoundCommitment,
  type CommitmentRefusal,
  type Domain,
  hashPlayerSeed,
  type Hex,
  mixPlayerSeed,
  type RandomSource,
  roundCommitmentDigest,
  type RoundCommitment,
  sameHex,
  typedSeedHex,
} from "@intraverse/se-client-signing";
import {
  openingRecordOf,
  type ValidSnapshotV2,
} from "@intraverse/se-client-snapshot";

import { asciiBytes32, roundIdBytes32 } from "./bytes32-text.ts";
import {
  REGISTRY_DOMAIN_NAME,
  REGISTRY_DOMAIN_VERSION,
} from "./round-types.ts";
import type { SessionConfig } from "./session-config.ts";

const SEED_BYTES = 32;

/** The Snapshot's commitment, as the Snapshot shows it. */
type SnapshotCommitment = NonNullable<ValidSnapshotV2["proofs"]>["commitment"];

/** The seed made before the bet (W-83): both parts and what derives from them. */
export type SeedParts = {
  /** 32 fresh bytes of the shell's random source; never reused. */
  readonly fresh: Bytes32;
  /** The player's typed text; empty when nothing was typed. */
  readonly typed: string;
  /** The typed bytes as `PlayerSeedStart` carries them (`0x` when none). */
  readonly typedHex: Hex;
  /** The player's seed `p`. */
  readonly playerSeed: Bytes32;
  /** The seed hash the bet carries. */
  readonly playerSeedHash: Bytes32;
};

/**
 * Whether `text` may be set as a typed seed: 1 to 64 UTF-8 bytes (W-83), with
 * no lone surrogate.
 */
export const isTypedSeed = (text: unknown): text is string => {
  if (typeof text !== "string" || text === "") return false;
  try {
    typedSeedHex(text);
    return true;
  } catch {
    return false;
  }
};

/**
 * The seed of the next bet (W-83): 32 bytes from `random`, mixed with the typed
 * text when there is one. A source that does not give 32 bytes throws a
 * `TypeError`; the shell never goes on with a short seed.
 */
export const makeSeed = (random: RandomSource, typed: string): SeedParts => {
  const bytes = random(SEED_BYTES);
  if (!(bytes instanceof Uint8Array) || bytes.length !== SEED_BYTES) {
    throw new TypeError("the random source gave no 32 bytes");
  }
  const fresh: Bytes32 = `0x${[...bytes]
    .map(b => b.toString(16).padStart(2, "0"))
    .join("")}`;
  const typedHex = typedSeedHex(typed);
  const playerSeed = mixPlayerSeed(fresh, typedHex);
  return Object.freeze({
    fresh,
    typed,
    typedHex,
    playerSeed,
    playerSeedHash: hashPlayerSeed(playerSeed),
  });
};

/** The game and version a session plays, as its launch configuration names them. */
export type ExpectedGame = {
  readonly gameId: number;
  readonly gameVersion: number;
};

/** Which kind of game: it decides the registry domain and the terms (W-84). */
export type GameKind = "book" | "config";

/** The registry domain the round is recorded in, pinned in the configuration. */
export const pinnedDomain = (
  config: SessionConfig,
  kind: GameKind,
): Domain | undefined => {
  const pins =
    kind === "book" ? config.drawRegistryDomain : config.registryDomain;
  return pins === undefined
    ? undefined
    : Object.freeze({
        name: REGISTRY_DOMAIN_NAME,
        version: REGISTRY_DOMAIN_VERSION,
        chainId: pins.chainId,
        verifyingContract: pins.verifyingContract,
      });
};

/** Why a commitment is refused (W-84): `signing`'s reasons and the shell's. */
export type CommitmentFailure =
  | CommitmentRefusal
  /** The commitment's fields are not of their types. */
  | "malformed"
  /** No registry domain is pinned for the game kind (`drawRegistryDomain`). */
  | "no-domain"
  /** The commitment names a domain other than the pinned one. */
  | "domain"
  /** The commitment names a signer other than the pinned engine key. */
  | "signer"
  /** The commitment's digest is not the one its fields hash to. */
  | "digest"
  /** The opening record is missing, of the other kind, or names another round. */
  | "record"
  /** The start deadline is not in the future (the injected clock). */
  | "deadline"
  /**
   * A later Snapshot of a book round has a package hash other than the terms
   * hash.
   */
  | "terms";

/** What the player asked for, as the shell holds it (W-84, check 2). */
export type CommitmentAsk = {
  readonly kind: GameKind;
  /** The Snapshot `roundId`. */
  readonly roundId: string;
  /** The stake the bet reserves: the bet times the verified mode's cost. */
  readonly stake: bigint;
  /** The bet's `unit`, as the Snapshot shows it (`EUR`). */
  readonly currency: string;
  /** This session's action key. */
  readonly actionKey: Address;
  readonly playerSeedHash: Bytes32;
  /**
   * The game and version the session plays: the embedder's, or the first
   * round's.
   */
  readonly game: ExpectedGame | undefined;
  /** A book game's verified package hash. */
  readonly termsHash?: Bytes32;
};

/** A commitment that passed: the typed message, its signature, and its digest. */
export type CheckedCommitment = {
  readonly domain: Domain;
  readonly message: RoundCommitment;
  readonly signature: Hex;
  readonly digest: Bytes32;
  /** The start deadline, whole Unix seconds. */
  readonly deadline: number;
};

/**
 * The Snapshot's commitment as `signing`'s message. The Snapshot names the
 * currency as its code (`EUR`); the message carries the registry's `bytes32`
 * form of it (ASCII, left-aligned), as the backend encodes it. `undefined` for
 * a code with no such form.
 */
export const commitmentMessage = (
  commitment: SnapshotCommitment,
): RoundCommitment | undefined => {
  const currency = asciiBytes32(commitment.currency);
  if (currency === undefined) return undefined;
  const {
    round,
    recordHash,
    secretHash,
    playerSeedHash,
    actionKey,
    stake,
    gameId,
    gameVersion,
    termsHash,
    startDeadline,
  } = commitment;
  return {
    round,
    recordHash,
    secretHash,
    playerSeedHash,
    actionKey,
    currency,
    stake,
    gameId,
    gameVersion,
    termsHash,
    startDeadline: String(startDeadline),
  } as RoundCommitment;
};

const sameDomain = (
  given: SnapshotCommitment["domain"],
  pinned: Domain,
): boolean =>
  given.name === pinned.name &&
  given.version === pinned.version &&
  BigInt(given.chainId) === BigInt(pinned.chainId) &&
  sameHex(given.verifyingContract, pinned.verifyingContract);

/** `true` when `now` (ms) is before the whole-second deadline. */
export const beforeDeadline = (deadline: number, nowMs: number): boolean =>
  Math.floor(nowMs / 1000) < deadline;

/**
 * W-84's six checks, in order, on the Snapshot's commitment: the signature is
 * the pinned engine key's under the pinned registry domain; the round, stake,
 * currency, game and version are the ones asked for; the key is this session's;
 * the seed hash is the one sent; `H(s)` differs from it; and the start deadline
 * is in the future by the injected clock (whole seconds). The first failure is
 * the answer. The game and its version are the session's own, pinned outside
 * the Snapshot (`ask.game`), and the record hash is kept, never recomputed
 * (V-38 does).
 */
export const checkCommitment = (
  snapshot: ValidSnapshotV2,
  ask: CommitmentAsk,
  config: SessionConfig,
  nowMs: number,
): CheckedCommitment | CommitmentFailure => {
  const proofs = snapshot.proofs;
  const record = openingRecordOf(snapshot);
  if (proofs === undefined || record === undefined) return "record";
  const commitment = proofs.commitment;
  const domain = pinnedDomain(config, ask.kind);
  if (domain === undefined) return "no-domain";
  if (!sameDomain(commitment.domain, domain)) return "domain";
  if (!sameHex(commitment.signer, config.runtimeSigner)) return "signer";
  // shortcut: with no game pinned yet (the embedder gave none and this is the
  // session's first round), the record's own game is trusted as signed; the
  // caller pins it for the rest of the session. Upgrade when the launch carries
  // the game identity.
  const game = ask.game ?? {
    gameId: record.gameId,
    gameVersion: record.gameVersion,
  };
  const message = commitmentMessage(commitment);
  const round = roundIdBytes32(ask.roundId);
  const currency = asciiBytes32(ask.currency);
  if (message === undefined || round === undefined || currency === undefined) {
    return "malformed";
  }
  if (
    record.kind !== (ask.kind === "book" ? "newDrawRound" : "newRound") ||
    !sameHex(record.roundId, round)
  ) {
    return "record";
  }
  try {
    const refusal = checkRoundCommitment(
      domain,
      message,
      commitment.signature,
      {
        signer: config.runtimeSigner,
        round,
        stake: ask.stake,
        currency,
        ...game,
        actionKey: ask.actionKey,
        playerSeedHash: ask.playerSeedHash,
        ...(ask.termsHash === undefined ? {} : { termsHash: ask.termsHash }),
      },
    );
    if (refusal !== undefined) return refusal;
    const digest = roundCommitmentDigest(domain, message);
    if (!sameHex(digest, commitment.digest)) return "digest";
    if (!beforeDeadline(commitment.startDeadline, nowMs)) return "deadline";
    return Object.freeze({
      domain,
      message,
      signature: commitment.signature as Hex,
      digest,
      deadline: commitment.startDeadline,
    });
  } catch {
    // `signing` refuses a field that is not of its type, or a signature that
    // is not canonical, by throwing.
    return "malformed";
  }
};
