// The game's side of the `reveal` capability (W-38, W-101, ADR-019): after it
// shows a result (`won`, `lost`, or `canceled`) of a round, it plays its
// reveal, its motion (turbo.ts: 150 ms, none with turbo on), and then says
// `revealed` with that round's id, once per round, so the Wrapper's bar shows
// the result no sooner than the game does. Results of rounds in flight together
// (`overlap`) each get their own reveal and their own `revealed`; one never
// cancels another's. With no timers it says it at once. It decides nothing:
// the Wrapper holds its bar meanwhile, up to its own 10 s deadline.

import type {
  GamePlaybackSnapshot,
  GameSnapshot,
  PlaySettings,
} from "@intraverse/se-client-game-sdk-ts";

import { DEFAULT_SETTINGS } from "./protocol.ts";
import { motionMs } from "./turbo.ts";

/** The timers the reveal plays on; injected, so tests drive time. */
export type GameTimers = {
  readonly setTimeout: (callback: () => void, ms: number) => unknown;
  readonly clearTimeout: (handle: unknown) => void;
};

/** The statuses whose result the game reveals. */
const REVEALED: ReadonlySet<string> = new Set(["won", "lost", "canceled"]);

export type Reveal = {
  /** A Snapshot the game showed: a new result is revealed, then announced. */
  readonly shown: (snapshot: GameSnapshot | GamePlaybackSnapshot) => void;
  /** The player's settings, for the reveal's length. */
  readonly settings: (settings: PlaySettings) => void;
  /** Says nothing more. */
  readonly close: () => void;
};

// How many revealed rounds are remembered, so a later copy of one is not
// revealed again: more than the most rounds a page keeps in flight (8).
const REMEMBERED = 32;

export const createReveal = (options: {
  /** Says `revealed` for `roundId` (the SDK's `revealed`). */
  readonly say: (roundId: string) => void;
  readonly timers: GameTimers | undefined;
}): Reveal => {
  let settings: PlaySettings = DEFAULT_SETTINGS;
  // The rounds whose reveal began, newest last.
  const seen = new Set<string>();
  // Each reveal still playing, by round id.
  const playing = new Map<string, unknown>();
  let closed = false;
  return Object.freeze({
    shown: (snapshot: GameSnapshot | GamePlaybackSnapshot): void => {
      const { roundId } = snapshot;
      if (closed || roundId === undefined || seen.has(roundId)) return;
      if (!REVEALED.has(snapshot.status)) return;
      seen.add(roundId);
      if (seen.size > REMEMBERED) {
        const [oldest] = seen;
        if (oldest !== undefined) seen.delete(oldest);
      }
      const say = (): void => {
        playing.delete(roundId);
        if (!closed) options.say(roundId);
      };
      const { timers } = options;
      if (timers === undefined) say();
      else playing.set(roundId, timers.setTimeout(say, motionMs(settings)));
    },
    settings: (next: PlaySettings): void => {
      settings = next;
    },
    close: (): void => {
      closed = true;
      for (const timer of playing.values()) options.timers?.clearTimeout(timer);
      playing.clear();
    },
  });
};
