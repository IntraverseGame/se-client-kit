// The game frame's mount as the session gives it to the Wrapper UI (W-37):
// the options it takes and the mount it answers. No type here holds a key, a
// token, or a signing capability.

import type {
  ControllerBridgeOptions,
  ControllerMountRefusal,
  RevealMountOptions,
} from "./controller-bridge.ts";
import type { PlaySettings } from "./play-settings.ts";

/**
 * The game frame's mount: the frame, its messages, and the incompatible-game
 * notice. The game origin, the allow-list, the Wrapper's own origin, the
 * configuration's `environment`, and the pick use case are the session's own,
 * fixed at open (W-37).
 */
export type GameMountOptions = Omit<
  ControllerBridgeOptions,
  "gameOrigin" | "gameOrigins" | "ownOrigin" | "environment" | "pick" | "depth"
> &
  RevealMountOptions;

export type GameMount =
  | {
      readonly ok: true;
      readonly gameOrigin: string;
      /** The path of the game's page on D, to frame D plus it (W-37). */
      readonly gamePath: string;
      /**
       * The band the Wrapper's bar covers from the frame's bottom changed
       * (RFC-005): sent as `layout` to a game that declared `inset`, through
       * the bridge's rules (`ControllerBridge.layout`); nothing otherwise.
       */
      readonly layout: (insetBottom: number) => void;
      /**
       * The player's play settings changed (RFC-010): sent as `settings` to a
       * game that declared `turbo`, through the bridge's rules
       * (`ControllerBridge.settings`); nothing otherwise.
       */
      readonly settings: (settings: PlaySettings) => void;
      /**
       * The effective audibility changed (ADR-020): sent as `sound` to a game
       * that declared `sound`, only when it changed (`ControllerBridge.sound`);
       * nothing otherwise.
       */
      readonly sound: (on: boolean) => void;
      /**
       * The answer to the game's `onSoundRequest` (ADR-020): `sound`, always
       * sent, even with the value last sent (`ControllerBridge.answerSound`).
       */
      readonly answerSound: (on: boolean) => void;
    }
  | {
      readonly ok: false;
      /** `session-ended`: the session ended, so it mounts no game (W-37). */
      readonly refusal: ControllerMountRefusal | "session-ended";
    };
