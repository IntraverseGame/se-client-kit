// The game-owned HUD as the bridge sees it (W-104 to W-112): what the Wrapper
// gives the bridge for a session whose redeem answer holds the grant. The
// bridge knows no round and no UI: it runs the protocol's checks in the order
// the spec gives them, and asks the Wrapper, through these ports, for what
// needs the UI's or the session's state (the frame's `inert`, W-109; the
// activation of W-106; the shell's own use cases, which re-check every intent).

import type { Amount, Toasts } from "./controller-protocol.ts";

/**
 * Transient user activation in the Wrapper's document (W-106), behind a port so
 * the bridge touches no global. `dom-activation.ts` is the platform's.
 */
export type ActivationPort = {
  /**
   * Whether the engine allows a grant at all (W-104):
   * `navigator.userActivation` exists, and so does one of W-106's silent
   * consumers. Read once, at the `hello`.
   */
  readonly available: () => boolean;
  /** `navigator.userActivation.isActive` in the Wrapper's document. */
  readonly isActive: () => boolean;
  /**
   * Whether the current activation is the Wrapper's own: a trusted press in its
   * document marked it, and it was not yet consumed or expired (W-106).
   */
  readonly marked: () => boolean;
  /**
   * Consumes the activation through the silent consumers, then reads `isActive`
   * again: `true` only when it now reads `false` (the self-check).
   */
  readonly consume: () => boolean;
};

/** The Wrapper's state that a command's checks read, at the moment of each. */
export type HudState = {
  /** The frame takes input (W-109): not `inert`. */
  readonly live: boolean;
  /** A free bet is armed in the menu (W-112). */
  readonly freeBetArmed: boolean;
  /**
   * A Wrapper autoplay run is in progress (W-111): the session's
   * `autoplayState()` is `running`.
   */
  readonly autoplayRunning: boolean;
  /** The Wrapper's autoplay dialog is open (W-111). */
  readonly autoplayDialogOpen: boolean;
  /** A cash-out is open in the session's round (W-105). */
  readonly cashOutOpen: boolean;
  /** The player's balance, base units, as a decimal string (W-105, step 6). */
  readonly balance: string;
  /**
   * The last stake the player bet with in this session (W-106's baseline), base
   * units: the session's `bet.defaultBet` at first. The Wrapper updates it
   * after each accepted start, the bar's and the game's alike, so the next
   * `start` above it asks the confirm.
   */
  readonly baseline: string;
  /** The Snapshot policy's `minIntervalMs` (W-61), 0 without one. */
  readonly minIntervalMs: number;
};

/**
 * An autoplay request, as the Wrapper's dialog takes it (W-111): never a
 * strategy (ADR-027).
 */
export type HudAutoplayRequest = {
  readonly rounds: number;
  readonly lossLimit?: string;
  readonly winLimit?: string;
  readonly stopOnWin?: boolean;
};

/**
 * The HUD's part of the bridge's options, given only for a session whose redeem
 * answer holds the grant (W-104). Without it, a `hello` that declares
 * `controls` is answered `granted: false`.
 */
export type HudOptions = {
  /** `mode`, `unit`, and `decimals` of the `controls` answer (W-104). */
  readonly mode: "real" | "demo";
  readonly unit: string;
  readonly decimals: number;
  readonly activation: ActivationPort;
  readonly state: () => HudState;
  /**
   * The game armed `amount`, one of the ladder's values: the Wrapper's chip
   * shows it. It MUST call `ControllerBridge.money` (or the mount's `money`)
   * with the new `armed` synchronously, before it returns: the bridge checks a
   * `start`'s `stale` against the last `money` it sent, so a start that follows
   * at once is checked against the stake just armed.
   */
  readonly arm: (amount: string) => void;
  /**
   * W-106's confirm of a raised stake, for a `start` above the baseline: `true`
   * on the player's Confirm, `false` when the confirm closed otherwise.
   */
  readonly confirm: (stake: Amount) => Promise<boolean>;
  /** The shell's start at `amount`: `true` when the call returned (W-105). */
  readonly start: (amount: string) => Promise<boolean>;
  /** The shell's cash-out: `true` when the call returned (W-105). */
  readonly cashOut: () => Promise<boolean>;
  /**
   * Opens the Wrapper's autoplay dialog prefilled with the request: `"started"`
   * when the player started the run, `"cancelled"` when the dialog closed
   * (W-111). The request never names a strategy: for a steps game the player
   * chooses it in the dialog, which passes it as `PlaySession.autoplay`'s
   * `strategy` (decision 119, ADR-027).
   */
  readonly autoplay: (
    request: HudAutoplayRequest,
  ) => Promise<"started" | "cancelled">;
  /**
   * The grant took effect (the Wrapper hides its bar, W-108) or was withdrawn
   * after it did (it shows its bar for the rest of the session, W-104).
   * `toasts` is the game's `hello` value: with `"wrapper"`, the Wrapper shows
   * the non-blocking statuses itself while the grant is in effect (W-108).
   */
  readonly onGrant?: (grant: "effective" | "withdrawn", toasts: Toasts) => void;
};
