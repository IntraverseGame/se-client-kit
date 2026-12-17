// Mounts the game frame of a session with or without the HUD grant (W-104,
// W-110). The SDK version gate's policy and its cover apply to every game. An
// ungranted session mounts at once, as it always has, and wires none of the
// HUD; a granted one mounts once the first Snapshot gave the `controls` answer
// its mode, unit, and decimals. A withdrawn grant reloads the frame without
// the HUD for the rest of the session (D6). The HUD's code stays in the page's
// one script, which loads only by its tag with SRI: a chunk loaded by
// `import()` would load without it (D13, release-integrity.ts).

import type { PlaySession } from "@intraverse/se-client-shell";

import { type GameMountWiring, mountGame } from "./game-mount.ts";
import {
  type HudPlatform,
  type HudPorts,
  type HudWiring,
  wireHud,
} from "./hud-wiring.ts";

/** The mount's wiring, with the platform a granted session needs. */
export type HudMountWiring = GameMountWiring & {
  /**
   * The platform a game-owned HUD needs (W-104 to W-112): the window for
   * W-106's activation, the dialogs' timers, the configuration's `gameSdk`
   * (W-110), and the log of the grant's counts (D14). Without it no game is
   * granted and no policy applies.
   */
  readonly hud?: HudPlatform;
};

export const mountWithHud = (
  options: HudMountWiring,
  session: PlaySession,
  ports: HudPorts,
  revealing: (reveals: boolean) => void,
): void => {
  const { app } = options;
  const platform = options.hud;
  const gate =
    platform === undefined
      ? undefined
      : {
          ...(platform.gameSdk === undefined
            ? {}
            : { gameSdk: { policy: platform.gameSdk } }),
          // The gate blocked the game's SDK: the "needs an update" cover.
          onBlocked: app.gameBlocked,
        };
  let unmount: (() => void) | undefined;
  const mount = (hud?: HudWiring): void => {
    unmount?.();
    unmount = mountGame(options, session, revealing, gate, hud);
  };
  // A game origin on the configuration's deny-list plays under the bar (S1).
  if (
    !session.controls ||
    platform === undefined ||
    platform.denyOrigins?.includes(session.gameOrigin()) === true
  ) {
    mount();
    return;
  }
  const hud = wireHud(
    {
      ...platform,
      ...ports,
      app,
      doc: options.doc,
      withdrawn: () => {
        mount();
      },
    },
    session,
  );
  let mounted = false;
  app.onUpdate(state => {
    if (mounted || state.snapshot === undefined) return;
    mounted = true;
    mount(hud);
  });
};
