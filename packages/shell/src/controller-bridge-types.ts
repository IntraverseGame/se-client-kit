// The types of the game bridge (controller-bridge.ts): its options, its state,
// what it gives, and the pick use case it hands an accepted pick to. No type
// here holds a key, a token, or a signing capability.

import type { Clock } from "@intraverse/se-client-play-client";
import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type {
  GameFrame,
  GameMessageEvent,
  ListenForMessages,
} from "./controller-frame.ts";
import type { HudOptions } from "./controller-hud-types.ts";
import type {
  GameAutoplayPolicy,
  GameCapability,
  Money,
  Pick,
  RejectReason,
  Status,
} from "./controller-protocol.ts";
import type { RevealOptions } from "./controller-reveal.ts";
import type { PlaySettings } from "./play-settings.ts";
import type { SdkGateOptions } from "./sdk-gate.ts";
import type { Environment } from "./session-config.ts";

export type { GameMessageEvent };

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
   * The session's clock: the rate bound, the `controlsAck` deadline, and the
   * HUD's gaps (W-104, W-105).
   */
  readonly clock: Clock;
  /**
   * Once, when the first valid `hello` lacks one of the seven statuses, a
   * Snapshot to send is in a presentation the game did not declare, or the game
   * flooded the bridge for 5 s (W-105): the generic "game not compatible"
   * error; nothing more is sent or accepted.
   */
  readonly onIncompatible: () => void;
  /**
   * The HUD grant's ports (W-104 to W-112), only for a session whose redeem
   * answer holds the grant; without them a `controls` request is refused.
   */
  readonly hud?: HudOptions;
  /** The SDK version gate's policy and corrected clock (W-110). */
  readonly gameSdk?: SdkGateOptions;
  /**
   * Once, when the SDK version gate blocks the game's SDK (W-110): the
   * Wrapper's "This game needs an update" cover; nothing more is sent or
   * accepted.
   */
  readonly onBlocked?: () => void;
  /** Each Snapshot given (not stale): whether its copy was built (W-38, W-55). */
  readonly onCopy?: (copied: boolean) => void;
  /** Once, after a compatible `hello`, with its capabilities (RFC-005). */
  readonly onCapabilities?: (capabilities: readonly GameCapability[]) => void;
  /** The bar's band over the frame, for the first `layout` (0 without it). */
  readonly insetBottom?: () => number;
  /** The play settings, for the first `settings` (defaults without it). */
  readonly playSettings?: () => PlaySettings;
  /**
   * "Audible now", for the first `sound` (RFC-012, ADR-020): the player's Sound
   * switch, the page visible, and no Wrapper cover over the frame; on without
   * it, as the switch starts at every page load.
   */
  readonly audible?: () => boolean;
  /**
   * A `sound` game's own sound button (RFC-012): asks to set the player's
   * switch to `on`. The Wrapper accepts it only while the frame is not inert
   * (W-58), sets the switch, and returns the resulting "audible now", which the
   * bridge always sends as the answer; `undefined` refuses it, unanswered.
   * Never called while the game's HUD grant is in effect (W-107).
   */
  readonly onSound?: (on: boolean) => boolean | undefined;
  /**
   * A `sound` game reports that its audio stayed blocked after the last `sound`
   * said `on: true` (`true`; in WebKit a press in the Wrapper never unlocks the
   * frame's audio), or that it plays again (`false`), RFC-012. The Wrapper may
   * then ask the player to tap the game. A `true` is dropped unless the last
   * `sound` sent was `on: true`; never called while the game's HUD grant is in
   * effect (W-107).
   */
  readonly onSoundBlocked?: (blocked: boolean) => void;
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

/** The options the session gives the bridge itself, fixed at open (W-37). */
export type SessionOwned =
  | "gameOrigin"
  | "gameOrigins"
  | "ownOrigin"
  | "environment"
  | "pick"
  | "depth"
  | "clock";

/**
 * Where the bridge is: no valid `hello` yet (nothing is sent), `ready` (the
 * game declared all seven statuses), `incompatible` (it did not, a Snapshot
 * came in a presentation it did not declare, or it flooded the bridge: nothing
 * is sent or accepted), `blocked` (the SDK version gate blocked it, W-110:
 * nothing more is sent or accepted), or `closed`.
 */
export type ControllerBridgeState =
  | "awaiting-hello"
  | "ready"
  | "incompatible"
  | "blocked"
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
  readonly sendSnapshot: (snapshot: ValidSnapshotV2) => void;
  readonly state: () => ControllerBridgeState;
  /**
   * A new band: `layout` to a game that declared `inset`
   * (controller-layout.ts).
   */
  readonly layout: (insetBottom: number) => void;
  /** New play settings: `settings` to a `turbo` game (RFC-010). */
  readonly settings: (settings: PlaySettings) => void;
  /**
   * A new "audible now": `sound` to a `sound` game (RFC-012), only on a change,
   * never while its HUD grant is in effect.
   */
  readonly sound: (on: boolean) => void;
  /**
   * The session validated its first Snapshot (W-53), given to the game or not
   * (W-38): `rounds` goes to a game that declared `overlap` (ADR-018).
   */
  readonly presented: () => void;
  /**
   * The money a granted game may show (W-107): sent while the grant is in
   * effect, only on a change, and never when it breaks W-107's shape.
   */
  readonly money: (money: Money) => void;
  /** The session's autoplay counts for a granted game (W-107). */
  readonly autoplayPolicy: (policy: GameAutoplayPolicy) => void;
  /** A non-blocking status, for a granted game with `toasts: "game"`. */
  readonly status: (status: Status) => void;
  /**
   * Withdraws a grant in effect, once (W-104): the Wrapper's consumption of its
   * own press failed W-106's self-check.
   */
  readonly withdrawGrant: () => void;
  /** Stops listening; nothing more is sent or accepted. */
  readonly close: () => void;
};
