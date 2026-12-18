// The Wrapper app's types (wrapper-app.ts): its options, the intents the
// session wires in, and what the app gives the session's wiring and boot.

import type {
  AutoplayPolicy,
  GameCapability,
  PlaySettings,
} from "@intraverse/se-client-shell";

import type { AutoplayLimitStop } from "./autoplay-view.ts";
import type { Connectivity } from "./connectivity.ts";
import type { EarlierRound } from "./earlier-round-input.ts";
import type { EnvironmentConfig } from "./environment-config.ts";
import type { SnapshotRead } from "./round-input.ts";
import type { PollConfig } from "./snapshot-poller.ts";
import type { Timers } from "./timers.ts";
import type {
  ChangeCause,
  DelegationView,
  EvidenceView,
  FreeBetView,
  Intents,
  OverlapView,
  ShownGrant,
  ViewOptions,
} from "./view-options.ts";
import type {
  BlockingState,
  FailedRound,
  WrapperState,
} from "./wrapper-state.ts";

export type WrapperAppOptions = {
  readonly doc: Document;
  readonly host: HTMLElement;
  readonly timers: Timers;
  readonly connectivity?: Connectivity;
  /** The platform clipboard, for the round id's copy control (W-39). */
  readonly copyText?: (text: string) => Promise<void>;
  readonly pollConfig?: PollConfig;
};

/**
 * The player intents the session wires in (start, cash-out, "check again",
 * autoplay's begin and stop, W-61, and the player's seed, W-83).
 */
export type RoundIntents = Pick<
  Intents,
  "start" | "cashOut" | "checkAgain" | "autoplay" | "stopAutoplay" | "seed"
>;

export type WrapperApp = {
  /** Applies a validated environment configuration (W-39). */
  readonly configure: (config: EnvironmentConfig) => void;
  /** Offers the lobby and deposit controls, once the gate opened (W-49e). */
  readonly allowLinks: (rules: NonNullable<ViewOptions["links"]>) => void;
  /** A start or cash-out call is in flight: no lobby or deposit (W-49f). */
  readonly callInFlight: (inFlight: boolean) => void;
  /** Connects the session's Snapshot read and the round flows' intents. */
  readonly connect: (session: {
    readonly readSnapshot: () => Promise<SnapshotRead>;
    /**
     * The usable free-bet grants (W-74): read at connect, after each round, and
     * after a refused free-bet start.
     */
    readonly readGrants?: () => Promise<readonly ShownGrant[]>;
    readonly intents?: RoundIntents;
  }) => void;
  /** A read the Wrapper did not poll for, such as the answer to an action. */
  readonly accept: (read: SnapshotRead, cause: ChangeCause) => void;
  /**
   * The earlier round the redeem answer named (W-40a), shown at `idle` until a
   * round of this page shows. It is kept in memory only.
   */
  readonly earlierRound: (round: EarlierRound) => void;
  /** Shows a blocking state (W-44). */
  readonly block: (state: BlockingState, cause?: ChangeCause) => void;
  /**
   * A round of this page that is not the shell's current one failed a check
   * (W-88): the failed-round state, naming that round and its check.
   */
  readonly roundFailed: (failed: FailedRound) => void;
  /** The game's `hello` did not declare what the Wrapper sends (W-38). */
  readonly gameIncompatible: () => void;
  /** The SDK version gate blocked the game (W-110): "needs an update". */
  readonly gameBlocked: () => void;
  /**
   * A game granted the HUD, while the grant is in effect: the bar hidden, its
   * furniture over the frame (W-108); `undefined` shows the bar again.
   */
  readonly hud: (view: ViewOptions["hud"]) => void;
  /** Whether the frame took input at the last update (W-58, W-109). */
  readonly frameLive: () => boolean;
  /** Whether a cover hid the frame at the last update (RFC-012). */
  readonly frameCovered: () => boolean;
  /** The free-bet switch, while the player has a usable grant (W-74). */
  readonly freeBet: () => FreeBetView | undefined;
  /** Called after every update of the UI, with its state; answers the stop. */
  readonly onUpdate: (listener: (state: WrapperState) => void) => () => void;
  /**
   * The rounds whose result a `reveal` game is revealing, or an empty list when
   * the shell's reveal hold ends them all (W-38, ADR-019; `onReveal`): the bar
   * holds each of those results.
   */
  readonly gameRevealing: (held: readonly string[]) => void;
  /** Whether the latest game copy was built (W-38, W-55; `onCopy`). */
  readonly gameCopied: (copied: boolean) => void;
  /** Where the game iframe is mounted (W-37); see `View.gameHost`. */
  readonly gameHost: () => HTMLElement;
  readonly state: () => WrapperState;
  /** A start or cash-out call, or a run of autoplay, is in flight (W-49f). */
  readonly calling: () => boolean;
  /**
   * The shell's run of autoplay: `left` starts to come, or none, and the
   * player's limit that stopped it, if one did (W-61).
   */
  readonly autoplayRun: (
    run: { readonly left: number } | undefined,
    limitStop?: AutoplayLimitStop,
  ) => void;
  /**
   * The autoplay policy's interval and loss-limit gate, for a count the latest
   * Snapshot's policy offers only (W-61).
   */
  readonly autoplayRule: (
    count: number,
  ) => Pick<AutoplayPolicy, "minIntervalMs" | "requireLossLimit"> | undefined;
  /**
   * The capabilities the game's accepted `hello` declared: `inset` gives it the
   * whole stage (RFC-005), `turbo` the bar's turbo button (RFC-010).
   */
  readonly gameCapable: (capabilities: readonly GameCapability[]) => void;
  /** The player's play settings now, for the game's first `settings`. */
  readonly playSettings: () => PlaySettings;
  /** Called with every change of the play settings (RFC-010); answers the stop. */
  readonly onPlaySettings: (
    listener: (settings: PlaySettings) => void,
  ) => () => void;
  /** The wallet delegation as the UI shows it (W-62 to W-71). */
  readonly delegation: (view: DelegationView) => void;
  /** The tab's kept evidence, for the verify links and the download (W-98). */
  readonly evidence: (view: EvidenceView) => void;
  /** The tab's kept evidence, once given. */
  readonly keptEvidence: () => EvidenceView | undefined;
  /** Overlapping book rounds (W-100): the bar's view of them, or none. */
  readonly overlap: (view: OverlapView | undefined) => void;
  /** The menu's Sound switch of a `sound` game (W-57), or none. */
  readonly sound: (view: ViewOptions["sound"]) => void;
  /** Clears the typed error the player set aside ("Continue without", W-71). */
  readonly dismissProblem: () => void;
  /** One quiet read of the session's Snapshot (RFC-001 Q16); see `readQuiet`. */
  readonly readQuiet: () => Promise<void>;
  readonly dispose: () => void;
};
