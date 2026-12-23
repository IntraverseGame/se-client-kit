// A `player-seed` round's own evidence as the page holds it (V-38,
// `PlayerSeedEvidence` of the vendored verify API document): the engine's
// signed commitment, every start it received with its receipt, the opening
// record, and the opening pair. Every value stays as the document spells it
// (hex text, integers as `number` for unix seconds and chain ids, the stake as
// base-10 text), never an amount as a `number`.

import type {
  RecordIncidentEvidence,
  RecordsEvidence,
} from "./round-evidence-records.ts";

/** The engine's signed `RoundCommitment` and the domain it names. */
export type SeedCommitmentEvidence = {
  readonly round: string;
  readonly recordHash: string;
  readonly secretHash: string;
  readonly playerSeedHash: string;
  readonly actionKey: string;
  readonly currency: string;
  /** Base-10 text of base units, at most 39 digits. */
  readonly stake: string;
  readonly gameId: number;
  readonly gameVersion: number;
  readonly termsHash: string;
  /** Unix seconds. */
  readonly startDeadline: number;
  readonly digest: string;
  readonly signature: string;
  readonly registryChainId?: number | undefined;
  readonly registryAddress?: string | undefined;
  readonly signer?: string | undefined;
};

/** A `PlayerSeedStart` as the player signed it. */
export type SeedStartEvidence = {
  readonly round: string;
  /** The commitment's digest. */
  readonly commitment: string;
  readonly fresh: string;
  /** 0 to 64 bytes of hex. */
  readonly typed: string;
  readonly digest: string;
  readonly signature: string;
};

/** The engine's signed `StartReceipt`. */
export type SeedReceiptEvidence = {
  readonly round: string;
  readonly start: string;
  readonly standing: string;
  /** 1 accepted, 2 late, 3 seed mismatch, 4 second start, 5 not open. */
  readonly result: number;
  /** Unix seconds. */
  readonly receivedAt: number;
  readonly signature: string;
};

export type SeedStartWithReceipt = {
  readonly start: SeedStartEvidence;
  readonly receipt: SeedReceiptEvidence;
};

/** What a `player-seed` round adds to the verify body. */
export type PlayerSeedEvidence = {
  readonly commitment?: SeedCommitmentEvidence | undefined;
  /** `abi.encode(NewRound)` or `abi.encode(NewDrawRound)`, as hex. */
  readonly openingRecord?: string | undefined;
  readonly starts: readonly SeedStartWithReceipt[];
  /** `openingMessages.markReadyAuth.seedHash`, when the opening pair landed. */
  readonly openedSeedHash?: string | undefined;
  /** The round's signed statements, proofs, and close (V-46). */
  readonly records?: RecordsEvidence | undefined;
};

/** `reveal` of the body: the round secret `s`, the seed, the configuration. */
export type RevealEvidence = {
  readonly roundSecret: string;
  readonly seed?: string | undefined;
  readonly configuration?: string | undefined;
};

/** What a `player-seed` round adds to `RoundEvidence` (V-37, V-38). */
export type SeedRoundFields = {
  /** `startRule`: the rule set the engine says the round started under (V-37). */
  readonly startRule?: string | undefined;
  /**
   * A staff-confirmed void of a config round whose opening pair landed: settled
   * off chain.
   */
  readonly settledOffChain?: boolean | undefined;
  /** A demo round (Fun Mode, ADR-076): play money, signed by the demo key. */
  readonly demo?: true | undefined;
  /** A `player-seed` round's commitment, starts, and opening record (V-38). */
  readonly playerSeed?: PlayerSeedEvidence | undefined;
  /** `reveal`: `s`, and what the engine published beside it. */
  readonly reveal?: RevealEvidence | undefined;
  /** A declared delay in writing records (V-48). */
  readonly recordIncident?: RecordIncidentEvidence | undefined;
  /** `game.gameId` and `game.gameVersion`, which the commitment names too. */
  readonly gameId?: number | undefined;
  readonly gameVersion?: number | undefined;
};
