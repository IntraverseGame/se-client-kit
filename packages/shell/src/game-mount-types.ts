// The game frame's mount, as the session gives it to the UI (W-37): what the
// UI passes (`GameMountOptions`) and what it gets back (`GameMount`). The
// game origin, the allow-list, the Wrapper's own origin, the configuration's
// `environment`, the pick use case, and the clock are the session's own,
// fixed at open, as are the SDK gate's clock and, without the redeem answer's
// grant, the absence of `hud`; everything else of the bridge's options, the
// game-owned HUD's `hud`, the gate's policy, and the `sound` capability's
// `audible` and `onSound` included, is the UI's.

import type {
  ControllerBridge,
  ControllerBridgeOptions,
  ControllerMountRefusal,
  RevealMountOptions,
  SessionOwned,
} from "./controller-bridge.ts";
import type { SdkGateOptions } from "./sdk-gate.ts";

/**
 * The game frame's mount: the frame, its messages, the incompatible-game
 * notice, and, for a session that holds the HUD grant, `hud` (W-104).
 */
export type GameMountOptions = Omit<
  ControllerBridgeOptions,
  SessionOwned | "gameSdk"
> &
  RevealMountOptions & {
    /**
     * The SDK version gate's policy, the accepted configuration's `gameSdk`
     * (W-110). Its `now` is the session's: the injected clock corrected by the
     * redeem answer's server offset (W-6). The compiled floor applies without a
     * policy.
     */
    readonly gameSdk?: Omit<SdkGateOptions, "now">;
  };

export type GameMount =
  | ({
      readonly ok: true;
      readonly gameOrigin: string;
      /** The path of the game's page on D, to frame D plus it (W-37). */
      readonly gamePath: string;
    } & Pick<
      ControllerBridge,
      /**
       * Each forwards to the mounted bridge, through its rules: `layout` and
       * `settings` (RFC-005, RFC-010), `sound` (RFC-012), and, for a game whose
       * HUD grant is in effect, `money`, `autoplayPolicy`, `status`, and
       * `withdrawGrant` (W-104, W-107). A changed session's mount sends nothing
       * (W-53).
       */
      | "layout"
      | "settings"
      | "sound"
      | "money"
      | "autoplayPolicy"
      | "status"
      | "withdrawGrant"
    >)
  | {
      readonly ok: false;
      /** `session-ended`: the session ended, so it mounts no game (W-37). */
      readonly refusal: ControllerMountRefusal | "session-ended";
    };
