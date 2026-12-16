// Test-only: the options, statuses, and shape of the scripted engine
// (seeded-engine.ts).

import type {
  Address,
  Bytes32,
  Domain,
  Hex,
  RoundCommitment,
  StartResult,
} from "@intraverse/se-client-signing";
import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type { AutoplayPolicy } from "../autoplay-policy.ts";
import type { Responder } from "./fake-play.ts";
import type { Bet, Json, Kind } from "./seeded-engine-base.ts";

export type EngineOptions = {
  readonly kind: Kind;
  /** The autoplay policy every Snapshot states (W-61); none by default. */
  readonly autoplay?: AutoplayPolicy;
  /** The round's id (the vector's by default); another for a second round. */
  readonly roundId?: string;
  /** The game and version the record and the commitment both name. */
  readonly game?: { readonly gameId: number; readonly gameVersion: number };
  /** The secret `s`; 32 bytes. */
  readonly secret?: Bytes32;
  /** Whole seconds after the fixture clock that the start may arrive. */
  readonly deadlineIn?: number;
  /** Edits the commitment's message before it is signed (a refusal case). */
  readonly edit?: (message: Json) => Json;
  /** Signs the commitment with another key (a wrong-signer case). */
  readonly signWith?: { readonly sign: (digest: Bytes32) => Hex };
  /** The domain the commitment is signed under (the pinned one by default). */
  readonly signedUnder?: Domain;
  /**
   * A demo round (ADR-076): the Snapshots say `context.mode: "demo"` and the
   * round is signed by this key under the demo domain.
   */
  readonly demo?: {
    readonly sign: (digest: Bytes32) => Hex;
    readonly address: Address;
  };
  /** The steps of a config round (the template's one step by default). */
  readonly steps?: readonly {
    readonly index: number;
    readonly optionCount: number;
    readonly multiplier: number;
  }[];
};

export type EngineStatus =
  | "waiting"
  | "accepted"
  | "active"
  | "resolving"
  | "won"
  | "lost"
  | "bare"
  | "canceled";

/** What a read changes of the round's Snapshot. */
export type ReadOptions = {
  readonly secret?: Bytes32;
  readonly seedHash?: Bytes32;
  readonly noSeedHash?: boolean;
  /** The moves applied (a config round's `step`). */
  readonly step?: number;
  readonly version?: number;
  readonly closeReason?: "expired";
};

export type Engine = {
  readonly kind: Kind;
  readonly domain: Domain;
  readonly secret: Bytes32;
  readonly roundId: string;
  readonly round: Bytes32;
  readonly bet: () => Bet | undefined;
  readonly commitment: () => RoundCommitment | undefined;
  readonly deadline: () => number;
  /** The bet's answer: the round `starting`, carrying its commitment. */
  readonly start: Responder;
  /** The bet's answer with no commitment yet (the reserve is not confirmed). */
  readonly startBare: Responder;
  /** A start's answer: the receipt with `result`, signed for the sent start. */
  readonly receive: (
    result?: StartResult,
    options?: {
      readonly receivedAt?: number;
      /**
       * Members the answer carries beside the receipt (W-86's `draw`,
       * `payout`).
       */
      readonly extra?: Readonly<Record<string, unknown>>;
    },
  ) => Responder;
  /** The round's Snapshot read, at `status`. */
  readonly read: (status: EngineStatus, options?: ReadOptions) => Responder;
  /** The round's Snapshot at `status`, as a document. */
  readonly snapshot: (
    status: EngineStatus,
    options?: ReadOptions,
  ) => ValidSnapshotV2;
  /** The Snapshot of a session with no round: the engine made none. */
  readonly idle: Responder;
  /** The receipt the engine signed for the last start it received, if any. */
  readonly receipt: () => Json | undefined;
  /** The start's digest, once a start arrived. */
  readonly startDigest: () => Bytes32 | undefined;
  /** `seedHash` of the round seed for the player seed that started it. */
  readonly seedHash: () => Bytes32 | undefined;
};
