// What boot (boot.ts) is given: the page's platform parts, injected so tests
// drive them, and the session's opening.

import type {
  ActivationWindow,
  Logger,
  OperatorWindow,
  PlaySession,
  SessionOpening,
} from "@intraverse/se-client-shell";

import type { LeaveTarget } from "./close-on-leave.ts";
import type { EnvironmentConfig } from "./environment-config.ts";
import type { KeptEvidenceOptions } from "./kept-evidence.ts";
import type { ConfigFetch } from "./load-environment-config.ts";
import type { OperatorGateOptions } from "./operator-gate.ts";
import type { SessionWiringOptions } from "./session-wiring.ts";
import type { WrapperApp, WrapperAppOptions } from "./wrapper-app.ts";

/** The page's window: its `message` events and its own origin. */
export type PageWindow = OperatorGateOptions["window"] & {
  /** The Wrapper's own origin, the SE origin. */
  readonly origin: string;
};

export type BootOptions = KeptEvidenceOptions & {
  readonly doc: Document;
  readonly host: HTMLElement;
  readonly timers: WrapperAppOptions["timers"];
  readonly fetch: ConfigFetch;
  readonly configUrl: string;
  readonly logger: Logger;
  readonly connectivity?: WrapperAppOptions["connectivity"];
  /** Calls back when the page is visible again (RFC-001 Q16). */
  readonly returns?: (onReturn: () => void) => () => void;
  /** The page's leave events; without them no close is sent (W-103). */
  readonly page?: LeaveTarget;
  readonly copyText?: (text: string) => Promise<void>;
  /**
   * Opens the session for the accepted configuration (the shell's
   * `openPlaySession` over the launch code). Without it, no session is opened.
   */
  readonly openSession?: (config: EnvironmentConfig) => Promise<SessionOpening>;
  /** The page's window: one `message` listener (W-38, W-49b), its origin. */
  readonly window: PageWindow;
  /**
   * The page's framing (W-49a). With `openSession` and without it, the framing
   * is unknown, and no session is opened (fail closed).
   */
  readonly embedding?: OperatorGateOptions["embedding"];
  /** `window.parent`, when the page is framed: the operator page (W-49b). */
  readonly parent?: OperatorWindow;
  /** The handshake timeout (W-49c); the shell's 10 s unless given. */
  readonly handshakeTimeoutMs?: number;
  /** Observes the content's height for `resize` (W-49d, height-observer.ts). */
  readonly observeHeight?: (onHeight: (height: number) => void) => void;
  /** Where the bar sits and the band it covers (RFC-005), once rendered. */
  readonly stageLayout?: () => NonNullable<SessionWiringOptions["layout"]>;
  /**
   * Discards the sealed launch code, called once when boot opens no session
   * with it (a refused configuration or framing): it is never redeemed.
   */
  readonly discardLaunchCode?: () => void;
  /**
   * The wallet delegation's platform parts (W-64, W-66), used when the
   * configuration names a signing page; without them nothing is offered.
   */
  readonly delegation?: Omit<
    NonNullable<SessionWiringOptions["delegation"]>,
    "signingPageOrigin"
  >;
  /**
   * The Wrapper's window, for W-106's activation check of a game granted the
   * HUD; without it no game is granted (W-104).
   */
  readonly activation?: ActivationWindow;
};

export type BootResult =
  | {
      readonly kind: "configured";
      readonly app: WrapperApp;
      readonly config: EnvironmentConfig;
      /** The session, when one opened. */
      readonly session?: PlaySession;
    }
  | { readonly kind: "refused"; readonly app: WrapperApp };
