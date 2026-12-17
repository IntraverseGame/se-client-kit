// The game-side client's public types (RFC-013 section F): what `connect`
// takes, the grant it settles with, the events, and the client itself.

import type { AutoplayPolicy, Money } from "./money.ts";
import type { GamePlaybackSnapshot, GameSnapshot } from "./snapshot-types.ts";
import type {
  GameCapability,
  Presentation,
  RoundStatus,
  Status,
  Toasts,
} from "./vocabulary.ts";

/**
 * The game's audio output, as much of it as the SDK reads: a Web Audio
 * `AudioContext` fits as it is.
 */
export type AudioOutput = {
  /** `"suspended"` while the browser blocks it; `"running"` once it plays. */
  readonly state: string;
  readonly addEventListener: (
    type: "statechange",
    listener: () => void,
  ) => void;
  readonly removeEventListener: (
    type: "statechange",
    listener: () => void,
  ) => void;
};

/** What the game declares in its `hello`, and how the SDK connects. */
export type ConnectOptions = {
  /**
   * The capabilities the game honours, in any order; the SDK sends them in the
   * protocol's order, without repeats. `controls` asks for the HUD grant and
   * needs `reveal`.
   */
  readonly capabilities: readonly GameCapability[];
  /** The presentations the game plays: `steps`, `playback`, or both. */
  readonly presentations: readonly Presentation[];
  /** The round statuses the game handles: all seven, or no Wrapper plays it. */
  readonly statuses: readonly RoundStatus[];
  /**
   * With `controls`: who draws the Wrapper's non-blocking statuses, the game
   * (from the `status` event) or the Wrapper. Default `"wrapper"`.
   */
  readonly toasts?: Toasts;
  /** Each fallback tier's wait for the Wrapper's first message, in ms. Default 2000. */
  readonly timeoutMs?: number;
  /** Logs every message both ways and explains each refusal. Default off. */
  readonly debug?: boolean;
  /**
   * With `sound`: the game's `AudioContext`. When the Wrapper's `sound` says
   * `on: true` and, `SOUND_CHECK_MS` after the `sound` event (where the game
   * resumes it), the context is still `"suspended"`, the SDK tells the Wrapper
   * that the audio stayed blocked; once it runs again (after a tap in the game,
   * say), that it plays. Never while granted. Without it, nothing is reported.
   */
  readonly audio?: AudioOutput;
};

/** The SDK version gate's answer (W-110), as the `controls` answer carries it. */
export type SdkGate = {
  readonly status: "ok" | "deprecated" | "blocked";
  /** With `deprecated`: the UTC date (`YYYY-MM-DD`) it is blocked from. */
  readonly requiredFrom: string | null;
  /** A GitHub advisory id or a path of the SDK's docs; never free text. */
  readonly advisory: string | null;
};

/** What `connect` settled with; `granted` turns false if the grant is withdrawn. */
export type Grant = {
  /** Draw your HUD only while true; else play as an ordinary game. */
  readonly granted: boolean;
  /** The session's mode while granted: a demo session plays no real money. */
  readonly mode: "real" | "demo" | null;
  /** The session's currency unit while granted. */
  readonly unit: string | null;
  /** The decimals of the unit while granted. */
  readonly decimals: number | null;
  /** The version gate's answer; `null` when no `controls` answer came. */
  readonly sdk: SdkGate | null;
};

/** What the game asks the Wrapper's autoplay dialog to open with. */
export type AutoplayRequest = {
  /** One of the `autoplayPolicy` event's `counts`. */
  readonly rounds: number;
  /** A loss limit in base units, a decimal string. */
  readonly lossLimit?: string;
  /** A win limit in base units, a decimal string. */
  readonly winLimit?: string;
  readonly stopOnWin?: boolean;
};

/** The events of `on`, with the value each carries. */
export type Events = {
  /** The latest Snapshot's copy. */
  readonly snapshot: GameSnapshot | GamePlaybackSnapshot;
  /** Granted only: the ladder, the armed stake, the payout, the banked amount. */
  readonly money: Money;
  /** Granted with `toasts: "game"`: a non-blocking status to show. */
  readonly status: Status;
  /**
   * With `inset`: the band the Wrapper's bar covers, in CSS pixels; 0 while
   * granted.
   */
  readonly layout: number;
  /** With `turbo`: the player's turbo switch; never while granted. */
  readonly settings: boolean;
  /** With `sound`: whether the game may sound now; never while granted. */
  readonly sound: boolean;
  /** With `overlap`: the most book rounds in flight. */
  readonly rounds: number;
  /** Granted only: the round counts autoplay may run, or `null` when off. */
  readonly autoplayPolicy: AutoplayPolicy;
  /** The grant was withdrawn: hide your HUD and play as an ordinary game. */
  readonly grantWithdrawn: undefined;
};

/** The connected client. Every command rejects with a `ControllerError`. */
export type GameSdk = {
  /** The grant, as it stands now. */
  readonly grant: Grant;
  /** Granted only: arms one of the ladder's stakes (an `Amount`'s `value`). */
  readonly setStake: (amount: string) => Promise<void>;
  /**
   * Granted only: starts a round at the armed stake, from the player's press.
   * If the grant is withdrawn while it is pending, it rejects `not_granted`,
   * yet the Wrapper may have started the round: the `snapshot` and `money`
   * events that follow say what is true, never the rejection.
   */
  readonly start: (amount: string) => Promise<void>;
  /** Granted only: cashes out the open round, from the player's press. */
  readonly cashOut: () => Promise<void>;
  /**
   * Picks `option` of `step`. Granted: settles on the Wrapper's answer. Not
   * granted: resolves on a `snapshot` of the round current at the pick showing
   * that step's `selectedIndex` equal to `option`; rejects `superseded` when
   * that round shows another option or another round comes, with the reason on
   * a `reject`, else `timeout` (the pick may still land).
   */
  readonly pick: (step: number, option: number) => Promise<void>;
  /**
   * The reveal of a round (or of every held result) is done. Not granted:
   * resolves once posted.
   */
  readonly revealed: (roundId?: string) => Promise<void>;
  /** Granted only: opens the Wrapper's autoplay dialog, from the player's press. */
  readonly autoplay: (request: AutoplayRequest) => Promise<void>;
  /**
   * With `sound`, not granted: the player pressed the game's own sound button.
   * The Wrapper answers with a `sound` event, or ignores a request it refuses;
   * change the button only on that event.
   */
  readonly setSound: (on: boolean) => void;
  /**
   * Subscribes; the latest value, if any, is given at once. Returns the
   * unsubscribe.
   */
  readonly on: <E extends keyof Events>(
    event: E,
    listener: (value: Events[E]) => void,
  ) => () => void;
  /** Stops listening; pending commands reject `closed`. */
  readonly close: () => void;
};
