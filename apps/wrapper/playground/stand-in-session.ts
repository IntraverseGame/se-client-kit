// The playground's scripted stand-in for the shell's `PlaySession` (RFC-013
// decision 46, as amended): only the Play API and signing are faked. Its rounds
// are `contracts`' `se.snapshot/2` vectors, given a rising `version` and a
// round id of their own per round; its game mount is the shell's real
// controller bridge, mounted as the session's own mount does it, with every
// message both ways shown on the page. A run of autoplay (stand-in-autoplay.ts)
// and the reveal hold with its 10 s cap (W-101) are simulated here too, as the
// shell's session behaves. Local only (playground/vite.config.ts).

import {
  type ControllerBridge,
  type ControllerBridgeOptions,
  createControllerBridge,
  type GameFrame,
  type GameMessageEvent,
  type GameMount,
  type GameMountOptions,
  type PlaySession,
  REVEAL_HOLD_CAP_MS,
  type SessionRead,
  type ValidSnapshotV2,
} from "@intraverse/se-client-shell";

import { v2Read } from "../src/fixtures/autoplay-reads.ts";
import { createFakeSession } from "../src/fixtures/fake-session.ts";
import { createStandInRun } from "./stand-in-autoplay.ts";

/** The HUD grant: in effect, refused (`granted: false`), or never answered. */
export type GrantChoice = "granted" | "refused" | "silent";

export type RoundsChoice = "book" | "steps";

export type Direction = "to-game" | "from-game";

export type StandInOptions = {
  /** The studio's game: its origin is D, its path and query the game path. */
  readonly game: URL;
  readonly grant: GrantChoice;
  readonly rounds: RoundsChoice;
  readonly demo: boolean;
  /** Every message the bridge sends to the game or hears from it. */
  readonly log: (direction: Direction, message: unknown) => void;
};

export type StandIn = {
  readonly session: PlaySession;
  /** Withdraws a grant in effect, as a failed W-106 self-check does. */
  readonly withdraw: () => void;
};

/** The vectors a round plays: idle, after the start, after a pick. */
const SCRIPTS: Readonly<
  Record<RoundsChoice, { idle: string; started: string; picked?: string }>
> = {
  book: { idle: "context-autoplay-book", started: "book-lifecycle-won" },
  steps: {
    idle: "context-autoplay-on",
    started: "config-lifecycle-active",
    picked: "config-lifecycle-won",
  },
};

/** The page's wall clock, as the Wrapper's entry gives the session. */
const clock: ControllerBridgeOptions["clock"] = {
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

export const createStandIn = (options: StandInOptions): StandIn => {
  const { game, log } = options;
  const script = SCRIPTS[options.rounds];
  const gameOrigin = game.origin;
  let version = 0;
  let round = 0;
  // A vector as the shell would hand it over, a later `version` each time.
  const vector = (name: string): ValidSnapshotV2 => {
    const read = v2Read(name);
    if (read.kind !== "snapshot") throw new TypeError(`${name}: no Snapshot`);
    const { snapshot } = read;
    version += 1;
    const context = options.demo
      ? { ...snapshot.context, mode: "demo" }
      : snapshot.context;
    const roundId =
      snapshot.roundId === undefined
        ? {}
        : {
            roundId: `${snapshot.roundId.slice(0, -12)}${round.toString(16).padStart(12, "0")}`,
          };
    return { ...snapshot, version, context, ...roundId } as ValidSnapshotV2;
  };
  let current = vector(script.idle);
  let bridge: ControllerBridge | undefined;
  const fake = createFakeSession();
  // The latest Snapshot, given to the game as the session gives it (W-38).
  const shown = (next: ValidSnapshotV2): SessionRead => {
    current = next;
    bridge?.sendSnapshot(next);
    return { kind: "snapshot", snapshot: next };
  };
  const read = (): Promise<SessionRead> =>
    Promise.resolve({ kind: "snapshot", snapshot: current });
  const active = (): boolean =>
    script.picked !== undefined && current.status === "active";

  // The reveal hold (W-38, W-101): each round a `reveal` game is revealing
  // holds its result in the bar, and a run's next start, until the game's
  // `revealed` or `REVEAL_HOLD_CAP_MS` after the hold began.
  const holds = new Map<string, unknown>();
  const waiters = new Set<{
    readonly roundId: string;
    readonly go: () => void;
  }>();
  let onReveal: GameMountOptions["onReveal"];
  const release = (roundId: string): void => {
    if (!holds.has(roundId)) return;
    clock.clearTimeout(holds.get(roundId));
    holds.delete(roundId);
    onReveal?.([...holds.keys()]);
    for (const waiter of waiters) {
      if (waiter.roundId !== roundId) continue;
      waiters.delete(waiter);
      waiter.go();
    }
  };
  const hold = (roundId: string): void => {
    if (holds.has(roundId)) return;
    holds.set(
      roundId,
      clock.setTimeout(() => {
        release(roundId);
      }, REVEAL_HOLD_CAP_MS),
    );
    onReveal?.([...holds.keys()]);
  };
  const releaseAll = (): void => {
    for (const roundId of holds.keys()) release(roundId);
  };

  const startRound = (): SessionRead => {
    round += 1;
    return shown(vector(script.started));
  };
  const run = createStandInRun({
    latest: () => current,
    // A steps round of the run makes the stand-in's one move, as a strategy
    // would; every read reaches the UI as the run's own (W-61).
    play: async () => {
      const started = startRound();
      fake.change(started, "autoplay");
      if (script.picked === undefined) return started;
      const { picked } = script;
      // A task later, as a strategy's move answers after the start's read.
      await new Promise<void>(resolve => {
        globalThis.setTimeout(resolve, 0);
      });
      const moved = shown(vector(picked));
      fake.change(moved, "autoplay");
      return moved;
    },
    afterReveal: (go, roundId) => {
      if (!holds.has(roundId)) {
        go();
        return () => {};
      }
      const waiter = { roundId, go };
      waiters.add(waiter);
      return () => {
        waiters.delete(waiter);
      };
    },
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
  });

  const mountGame = (mount: GameMountOptions): GameMount => {
    const { hud, gameSdk, frame, listen, ...rest } = mount;
    releaseAll();
    ({ onReveal } = mount);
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
          handler(options.grant === "silent" ? silenced(own) : own);
        }),
      // The grant is the session's, never the UI's (W-104).
      ...(hud !== undefined && options.grant === "granted" ? { hud } : {}),
      gameSdk: { ...gameSdk, now: clock.now },
      gameOrigin,
      gameOrigins: [gameOrigin],
      ownOrigin: globalThis.location.origin,
      // Only `local` lets a loopback game beside a loopback Wrapper (W-37).
      environment: "local",
      pick: () => {
        if (!active() || script.picked === undefined) {
          return Promise.resolve({ accepted: false, reason: "not_active" });
        }
        const picked = script.picked;
        // The move's Snapshot arrives after the pick settles, as a read's does.
        globalThis.setTimeout(() => {
          fake.change(shown(vector(picked)), "pick");
        }, 0);
        return Promise.resolve({ accepted: true });
      },
      // A game not compatible reveals nothing and stops a run, as the
      // session's mount does.
      onIncompatible: () => {
        run.stop("incompatible");
        releaseAll();
        mount.onIncompatible();
      },
      clock,
      presented: () => true,
      onRevealing: hold,
      onRevealed: release,
    });
    if (!result.ok) return { ok: false, refusal: result.refusal };
    bridge?.close();
    const own = result.bridge;
    bridge = own;
    own.sendSnapshot(current);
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

  const session: PlaySession = {
    ...fake.session,
    controls: options.grant === "granted",
    gameOrigin: () => gameOrigin,
    read,
    checkAgain: read,
    // The player's own start is refused while a run goes.
    start: () =>
      Promise.resolve(
        run.running() ? { kind: "refused", reason: "busy" } : startRound(),
      ),
    autoplay: run.begin,
    stopAutoplay: run.stop,
    autoplayState: run.state,
    onAutoplay: run.onState,
    cashOut: () =>
      Promise.resolve(
        active() && script.picked !== undefined
          ? shown(vector(script.picked))
          : { kind: "refused", reason: "not_active" },
      ),
    mountGame,
  };
  return {
    session,
    withdraw: () => {
      bridge?.withdrawGrant();
    },
  };
};
