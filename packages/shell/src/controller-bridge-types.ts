// The types of the game bridge (controller-bridge.ts): its options, its state,
// what it gives, and the pick use case it hands an accepted pick to. No type
// here holds a key, a token, or a signing capability.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type { GameFrame, ListenForMessages } from "./controller-frame.ts";
import type {
  GameCapability,
  HelloAsks,
  Pick,
  RejectReason,
} from "./controller-protocol.ts";
import type { RevealOptions } from "./controller-reveal.ts";
import type { PlaySettings } from "./play-settings.ts";
import type { Environment } from "./session-config.ts";

/** What the pick use case answers: accepted, or a closed reject reason. */
export type PickOutcome =
  | { readonly accepted: true }
  | { readonly accepted: false; readonly reason: RejectReason };

/**
 * The pick use case: the security gate of a pick. The bridge's pre-check is an
 * early filter only: it reads the latest Snapshot sent to the game, and its
 * in-flight slot is freed when the use case settles, so a second pick for the
 * same step can pass it before the Snapshot that answers the first arrives. The
 * use case MUST therefore re-check W-23's legality against the shell's own
 * latest validated Snapshot, MUST refuse a step it has already signed (W-15),
 * checks what the bridge cannot (W-84 passed), and builds, signs, and sends the
 * move (W-23). It settles once the pick's outcome is known; until then the
 * bridge answers every other pick `busy`.
 */
export type PickUseCase = (pick: Pick) => Promise<PickOutcome>;

export type ControllerBridgeOptions = RevealOptions & {
  /** The game origin D, the `sessions:redeem` answer's `gameOrigin` (W-37). */
  readonly gameOrigin: string;
  /** The configuration's allow-list of game origins (`gameOrigins`). */
  readonly gameOrigins: readonly string[];
  /** The Wrapper's own origin, the SE origin. */
  readonly ownOrigin: string;
  /** `environment`: only `local` exempts two loopback hosts (W-37, ADR-007). */
  readonly environment: Environment;
  readonly frame: GameFrame;
  readonly listen: ListenForMessages;
  readonly pick: PickUseCase;
  /**
   * Once, when the first valid `hello` lacks one of the seven statuses, or a
   * Snapshot to send is in a presentation the game did not declare: the generic
   * "game not compatible" error; nothing more is sent or accepted.
   */
  readonly onIncompatible: () => void;
  /** Each Snapshot given (not stale): whether its copy was built (W-38, W-55). */
  readonly onCopy?: (copied: boolean) => void;
  /** A `snapshot` message was posted to the game: the Snapshot it copies. */
  readonly onSent?: (snapshot: ValidSnapshotV2) => void;
  /**
   * Once, after a compatible `hello`, with its capabilities (RFC-005) and what
   * else it asked for: the controller it named and its offer of several rounds
   * from one press, each if it gave one.
   */
  readonly onCapabilities?: (
    capabilities: readonly GameCapability[],
    asks?: HelloAsks,
  ) => void;
  /** The bar's band over the frame, for the first `layout` (0 without it). */
  readonly insetBottom?: () => number;
  /** The play settings, for the first `settings` (defaults without it). */
  readonly playSettings?: () => PlaySettings;
  /**
   * The effective audibility for the first `sound` (muted without it, or when
   * it does not return a boolean).
   */
  readonly soundEnabled?: () => boolean;
  /**
   * A game that declared `sound` asked for audibility `on` (ADR-020). The
   * bridge knows no round; the shell decides and answers with `answerSound`.
   */
  readonly onSoundRequest?: (on: boolean) => void;
  /** The depth the `rounds` message carries (1 without it); the shell's. */
  readonly depth?: () => number;
  /**
   * After `rounds` went: the copies the fixed depth made due follow it (W-100,
   * ADR-018), never before it.
   */
  readonly onRounds?: () => void;
  /**
   * The session has its first validated Snapshot (W-53), for the `rounds` due
   * at the `hello`; without it, a `snapshot` message given says so.
   */
  readonly presented?: () => boolean;
};

/**
 * Where the bridge is: no valid `hello` yet (nothing is sent), `ready` (the
 * game declared all seven statuses), `incompatible` (it did not, or a Snapshot
 * came in a presentation it did not declare: nothing is sent or accepted), or
 * `closed`.
 */
export type ControllerBridgeState =
  | "awaiting-hello"
  | "ready"
  | "incompatible"
  | "closed";

export type ControllerBridge = {
  /**
   * Gives the bridge a Snapshot that passed W-28. A lower `version` than the
   * latest given is ignored (W-29; of its round, for a game that declared
   * `overlap`, RFC-011). Its allow-listed copy is built at once and kept as the
   * latest, and sent once the game is ready; before the `hello`, only the
   * latest is kept and it is sent when the `hello` arrives. A `playback` copy
   * that fails closed is neither kept nor sent (`onCopy`).
   */
  readonly sendSnapshot: (
    snapshot: ValidSnapshotV2,
    /** Not sent when it repeats the last copy's round, status, and step. */
    unlessRepeated?: boolean,
  ) => void;
  readonly state: () => ControllerBridgeState;
  /**
   * A new band: `layout` to a game that declared `inset`
   * (controller-layout.ts).
   */
  readonly layout: (insetBottom: number) => void;
  /** New play settings: `settings` to a `turbo` game (RFC-010). */
  readonly settings: (settings: PlaySettings) => void;
  /**
   * New effective audibility: `sound` to a game that declared `sound`, only
   * when it changed (ADR-020).
   */
  readonly sound: (on: boolean) => void;
  /**
   * The answer to a game's `onSoundRequest`: `sound` with the effective
   * audibility, always sent, even with the value last sent (ADR-020).
   */
  readonly answerSound: (on: boolean) => void;
  /**
   * The session validated its first Snapshot (W-53), given to the game or not
   * (W-38): `rounds` goes to a game that declared `overlap` (ADR-018).
   */
  readonly presented: () => void;
  /** Stops listening; nothing more is sent or accepted. */
  readonly close: () => void;
};
