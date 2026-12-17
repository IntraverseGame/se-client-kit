// The game's mount for the open session (W-37, W-38): the controller bridge
// for the session's D, its allow-list, own origin, environment, and pick use
// case, all fixed at open; W-38's hold at the mount; and what stops an
// autoplay run on the game's side (a game not compatible, a `playback` copy
// that failed closed; RFC-005 section 6); and the reveal hold of a game that
// declared `reveal` (W-38, reveal-hold.ts), told to the UI's `onReveal`. The
// UI gets the mount's answer and the `layout` sender (RFC-005), never the
// bridge.

import type { Clock } from "@intraverse/se-client-play-client";
import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";

import type { AutoplayRun } from "./autoplay-run.ts";
import {
  type ControllerBridge,
  createControllerBridge,
  type PickUseCase,
} from "./controller-bridge.ts";
import type { HudOptions } from "./controller-hud-types.ts";
import type { GameCapability } from "./controller-protocol.ts";
import type { GameMount, GameMountOptions } from "./game-mount-types.ts";
import { createRevealHold } from "./reveal-hold.ts";
import type { Environment } from "./session-config.ts";

export type GameMountingHost = {
  /** D, the redeem answer's `gameOrigin`, fixed at open (W-37). */
  readonly gameOrigin: string;
  /** The path of the game's page on D, fixed at open (W-37). */
  readonly gamePath: string;
  readonly gameOrigins: readonly string[];
  readonly ownOrigin: string;
  readonly environment: Environment;
  readonly pick: PickUseCase;
  /**
   * The redeem answer's HUD grant (W-104, ADR-023), fixed at open: without it,
   * the mount's `hud` is dropped, so a game's `controls` request is refused
   * whatever the UI passes.
   */
  readonly controls: boolean;
  /** The session's clock corrected by the server's offset (W-6, W-110). */
  readonly serverNow: () => number;
  readonly ended: () => boolean;
  /** The session changed (W-53): nothing is forwarded to the game. */
  readonly changed: () => boolean;
  /** The latest Snapshot the hold gives the game at the mount (W-38). */
  readonly atMount: () => ValidSnapshotV2 | undefined;
  /**
   * The session's run of autoplay: stopped when the game can no longer show it,
   * and read for a granted game's commands (W-111).
   */
  readonly autoplay: Pick<AutoplayRun, "stop" | "running">;
  /** The game's accepted `hello` declared these (RFC-011's `overlap`). */
  readonly capable?: (capabilities: readonly GameCapability[]) => void;
  /** The depth the `rounds` message carries, fixed when read (RFC-011). */
  readonly depth?: () => number;
  /** After `rounds` went: give the game what the fixed depth made due. */
  readonly roundsSent?: () => void;
  /** The session has its first validated Snapshot (W-53): `rounds` may go. */
  readonly presented?: () => boolean;
  /** The session's clock: the reveal hold's deadline, the bridge's bounds. */
  readonly clock: Clock;
};

export type GameMounting = {
  readonly mountGame: (mount: GameMountOptions) => GameMount;
  /** The mounted bridge, while it is open. */
  readonly bridge: () => ControllerBridge | undefined;
  /** Closes the bridge: nothing more is sent to or accepted from the game. */
  readonly close: () => void;
  /**
   * Runs `go` once the game's reveal of `roundId`'s result ended
   * (reveal-hold.ts); returns the cancel.
   */
  readonly afterReveal: (go: () => void, roundId: string) => () => void;
};

/**
 * `hud` whose state reads a run as going when the session's own run goes, or
 * the Wrapper says one does: a granted game's commands and picks get `not_now`
 * during the session's run even if the Wrapper's value lags. A withdrawal is
 * noted, so no later mount of the session is granted (D6).
 */
const withSessionRun = (
  hud: HudOptions,
  running: () => boolean,
  withdrawn: () => void,
): HudOptions => ({
  ...hud,
  onGrant: (grant, toasts, why) => {
    if (grant === "withdrawn") withdrawn();
    hud.onGrant?.(grant, toasts, why);
  },
  state: () => {
    const state = hud.state();
    return state.autoplayRunning || !running()
      ? state
      : { ...state, autoplayRunning: true };
  },
});

export const createGameMounting = (host: GameMountingHost): GameMounting => {
  const gameOrigins: readonly string[] = Object.freeze([...host.gameOrigins]);
  let bridge: ControllerBridge | undefined;
  let unfollow: (() => void) | undefined;
  let withdrawn = false;
  const reveal = createRevealHold({
    setTimeout: (callback, delayMs) => host.clock.setTimeout(callback, delayMs),
    clearTimeout: handle => host.clock.clearTimeout(handle),
  });

  const close = (): void => {
    bridge?.close();
    bridge = undefined;
    // A closed bridge's game reveals nothing more.
    reveal.expect(false);
    unfollow?.();
    unfollow = undefined;
  };

  const mountGame = (mount: GameMountOptions): GameMount => {
    const origin = host.gameOrigin;
    if (host.ended()) {
      return Object.freeze({ ok: false, refusal: "session-ended" });
    }
    // The grant is the session's, never the UI's (W-104): no `hud` without it.
    // The gate's clock is the session's too, corrected by the server's offset.
    const { onReveal, hud, gameSdk, ...options } = mount;
    const result = createControllerBridge({
      ...options,
      onIncompatible: () => {
        host.autoplay.stop("incompatible");
        reveal.expect(false);
        mount.onIncompatible();
      },
      onCopy: copied => {
        if (!copied) host.autoplay.stop("playback-failed");
        mount.onCopy?.(copied);
      },
      // The session hears `overlap` before the `rounds` message reads the
      // depth, and the hold hears `reveal` (ADR-019).
      onCapabilities: capabilities => {
        host.capable?.(capabilities);
        reveal.expect(capabilities.includes("reveal"));
        mount.onCapabilities?.(capabilities);
      },
      ...(hud !== undefined && host.controls && !withdrawn
        ? {
            hud: withSessionRun(hud, host.autoplay.running, () => {
              withdrawn = true;
            }),
          }
        : {}),
      gameSdk: { ...gameSdk, now: host.serverNow },
      ...(host.depth === undefined ? {} : { depth: host.depth }),
      ...(host.roundsSent === undefined ? {} : { onRounds: host.roundsSent }),
      ...(host.presented === undefined ? {} : { presented: host.presented }),
      gameOrigin: origin,
      gameOrigins,
      ownOrigin: host.ownOrigin,
      environment: host.environment,
      pick: host.pick,
      clock: host.clock,
      onRevealing: roundId => reveal.hold(roundId),
      onRevealed: roundId => reveal.release(roundId),
    });
    if (!result.ok) {
      return Object.freeze({ ok: false, refusal: result.refusal });
    }
    close();
    const own = result.bridge;
    const mounted: GameMount = Object.freeze({
      ok: true,
      gameOrigin: origin,
      gamePath: host.gamePath,
      // A closed bridge sends nothing, so a changed session's mount sends no
      // `layout` either (W-53).
      layout: own.layout,
      settings: own.settings,
      sound: own.sound,
      money: own.money,
      autoplayPolicy: own.autoplayPolicy,
      status: own.status,
      withdrawGrant: own.withdrawGrant,
    });
    if (host.changed()) {
      // A changed session forwards nothing to the game (W-53).
      own.close();
      return mounted;
    }
    bridge = own;
    if (onReveal !== undefined) unfollow = reveal.onChange(onReveal);
    // W-38's hold at the mount: a held Snapshot is not given.
    const latest = host.atMount();
    if (latest !== undefined) own.sendSnapshot(latest);
    return mounted;
  };

  return Object.freeze({
    mountGame,
    bridge: () => bridge,
    close,
    afterReveal: reveal.afterRelease,
  });
};
