// The stand-in session's game mount: the shell's real controller bridge,
// mounted as the session's own mount does it (session-mount.ts), with every
// message both ways shown on the page and the reveal hold simulated
// (stand-in-reveal.ts). Local only.

import {
  type ControllerBridge,
  type ControllerBridgeOptions,
  createControllerBridge,
  type GameFrame,
  type GameMessageEvent,
  type GameMount,
  type GameMountOptions,
  type PickUseCase,
  type ValidSnapshotV2,
} from "@intraverse/se-client-shell";

import type { StandInReveal } from "./stand-in-reveal.ts";

/** The HUD grant: in effect, refused (`granted: false`), or never answered. */
export type GrantChoice = "granted" | "refused" | "silent";

export type Direction = "to-game" | "from-game";

/** The page's wall clock, as the Wrapper's entry gives the session. */
export const clock: ControllerBridgeOptions["clock"] = {
  now: () => Date.now(),
  setTimeout: (callback, delayMs) => globalThis.setTimeout(callback, delayMs),
  clearTimeout: handle => {
    if (typeof handle === "number") globalThis.clearTimeout(handle);
  },
};

/** A `hello` without its `controls` request: the Wrapper never answers it. */
const silenced = (event: GameMessageEvent): GameMessageEvent => {
  const { data } = event;
  if (typeof data !== "object" || data === null || !("controls" in data)) {
    return event;
  }
  const { controls: _request, ...rest } = data;
  return { ...event, data: rest };
};

export type StandInMountHost = {
  readonly game: URL;
  readonly grant: GrantChoice;
  readonly log: (direction: Direction, message: unknown) => void;
  readonly reveal: StandInReveal;
  readonly pick: PickUseCase;
  /** The latest Snapshot, given to the game at the mount (W-38). */
  readonly current: () => ValidSnapshotV2;
  /** A game not compatible: the run of autoplay stops. */
  readonly incompatible: () => void;
};

export type StandInMount = {
  readonly mountGame: (mount: GameMountOptions) => GameMount;
  /** The mounted bridge, while it is open. */
  readonly bridge: () => ControllerBridge | undefined;
};

export const createStandInMount = (host: StandInMountHost): StandInMount => {
  const { game, log, reveal } = host;
  const gameOrigin = game.origin;
  let bridge: ControllerBridge | undefined;
  const mountGame = (mount: GameMountOptions): GameMount => {
    const { hud, gameSdk, frame, listen, ...rest } = mount;
    reveal.releaseAll();
    reveal.listen(mount.onReveal);
    const logged: GameFrame = {
      postMessage: (message, targetOrigin) => {
        log("to-game", message);
        frame.postMessage(message, targetOrigin);
      },
    };
    const result = createControllerBridge({
      ...rest,
      frame: logged,
      // `listen` hears only the frame's own messages (W-49b); the bridge
      // compares their source with the logged frame it posts through.
      listen: handler =>
        listen(event => {
          log("from-game", event.data);
          const own = { ...event, source: logged };
          handler(host.grant === "silent" ? silenced(own) : own);
        }),
      // The grant is the session's, never the UI's (W-104).
      ...(hud !== undefined && host.grant === "granted" ? { hud } : {}),
      gameSdk: { ...gameSdk, now: clock.now },
      gameOrigin,
      gameOrigins: [gameOrigin],
      ownOrigin: globalThis.location.origin,
      // Only `local` lets a loopback game beside a loopback Wrapper (W-37).
      environment: "local",
      pick: host.pick,
      // A game not compatible reveals nothing and stops a run, as the
      // session's mount does.
      onIncompatible: () => {
        host.incompatible();
        reveal.releaseAll();
        mount.onIncompatible();
      },
      clock,
      presented: () => true,
      onRevealing: reveal.hold,
      onRevealed: reveal.release,
    });
    if (!result.ok) return { ok: false, refusal: result.refusal };
    bridge?.close();
    const own = result.bridge;
    bridge = own;
    own.sendSnapshot(host.current());
    return {
      ok: true,
      gameOrigin,
      gamePath: `${game.pathname}${game.search}`,
      layout: own.layout,
      settings: own.settings,
      sound: own.sound,
      money: own.money,
      autoplayPolicy: own.autoplayPolicy,
      status: own.status,
      withdrawGrant: own.withdrawGrant,
    };
  };
  return { mountGame, bridge: () => bridge };
};
