// The game's own playback (the `sound` capability): the Wrapper only says
// whether sound is audible now (`sound`, effective audibility: the player's
// speaker switch and the page being visible); the game plays its cues itself
// with a few built-in Web Audio tones, no files and no dependencies.
//
// It starts muted. A cue is played only while audible and only at the moment
// it is asked for: a cue asked for while muted is dropped, never kept for
// later, so resuming plays nothing old. Going muted stops every tone in flight
// and suspends the context. It never works around the browser's autoplay
// rule: the context is made and asked to resume when sound becomes audible and
// on a real gesture in the game's own document; a cue that finds it not running
// asks it to resume and plays once, when that resolves, only if still audible
// and still the latest cue asked for.
// Without Web Audio, or when it throws, it stays silent.

/** The sounds the game makes, each tied to a real change of a round. */
export type Cue = "pick" | "win" | "loss";

/**
 * The cue for a result (`won` or `lost`) the game began revealing, else none:
 * the reveal's once-per-round rule, so a later copy of an ended round never
 * cues again.
 */
export const resultCue = (
  status: string,
  revealed: boolean,
): Cue | undefined => {
  if (!revealed) return undefined;
  return status === "won" ? "win" : status === "lost" ? "loss" : undefined;
};

/** Makes the context lazily, or returns `undefined` without Web Audio. */
export type AudioContextFactory = () => AudioContext | undefined;

/** The game's playback: audibility from the Wrapper, and cues. */
export type Sound = {
  /** The Wrapper's effective audibility; false until it says true. */
  readonly enabled: (audible: boolean) => void;
  /** A cue for a round change: played now if audible, else dropped. */
  readonly cue: (cue: Cue) => void;
  /** A real gesture in the game's document: lets the browser start audio. */
  readonly activate: () => void;
  /** Stops everything and closes the context; nothing plays afterwards. */
  readonly close: () => void;
};

type Note = {
  readonly hz: number;
  readonly at: number;
  readonly length: number;
};

const CUES: Readonly<Record<Cue, readonly Note[]>> = Object.freeze({
  pick: [{ hz: 440, at: 0, length: 0.08 }],
  win: [
    { hz: 523.25, at: 0, length: 0.12 },
    { hz: 659.25, at: 0.12, length: 0.12 },
    { hz: 783.99, at: 0.24, length: 0.24 },
  ],
  loss: [
    { hz: 261.63, at: 0, length: 0.15 },
    { hz: 196, at: 0.15, length: 0.3 },
  ],
});

const VOLUME = 0.12;

const quietly = (action: () => void | Promise<void>): void => {
  try {
    const result = action();
    if (result instanceof Promise) void result.catch(() => {});
  } catch {
    // Audio is a courtesy; a failure leaves the game silent.
  }
};

/** Asks `current` to run; `then` runs once that resolves, never if it fails. */
const resume = (current: AudioContext, then?: () => void): void => {
  try {
    void current
      .resume()
      .then(then)
      .catch(() => {});
  } catch {
    // Audio is a courtesy; a failure leaves the game silent.
  }
};

/** The game's sound: muted until `enabled(true)`, silent without Web Audio. */
export const createSound = (
  factory: AudioContextFactory | undefined,
): Sound => {
  let audible = false;
  let closed = false;
  let context: AudioContext | undefined;
  let failed = false;
  // Counts the times it went muted: a cue waiting on resume dies with one.
  let mutes = 0;
  // Counts the cues asked for: only the latest may wait on resume, so cues
  // asked while the browser blocks audio never all play at the first tap.
  let cues = 0;
  // The tones in flight, to stop on mute.
  const tones = new Set<() => void>();

  const ensure = (): AudioContext | undefined => {
    if (context === undefined && !failed && factory !== undefined) {
      try {
        context = factory();
      } catch {
        context = undefined;
      }
      if (context === undefined) failed = true;
    }
    return context;
  };

  const stopTones = (): void => {
    for (const stop of tones) quietly(stop);
    tones.clear();
  };

  const play = (current: AudioContext, notes: readonly Note[]): void => {
    const now = current.currentTime;
    for (const note of notes) {
      const oscillator = current.createOscillator();
      const gain = current.createGain();
      const start = now + note.at;
      const end = start + note.length;
      oscillator.frequency.value = note.hz;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(VOLUME, start + 0.01);
      gain.gain.linearRampToValueAtTime(0, end);
      oscillator.connect(gain);
      gain.connect(current.destination);
      const stop = (): void => {
        oscillator.removeEventListener("ended", finish);
        oscillator.stop(0);
        finish();
      };
      const finish = (): void => {
        tones.delete(stop);
        oscillator.disconnect();
        gain.disconnect();
      };
      tones.add(stop);
      oscillator.addEventListener("ended", finish, { once: true });
      oscillator.start(start);
      oscillator.stop(end + 0.02);
    }
  };

  return Object.freeze({
    enabled: (next: boolean): void => {
      if (closed || next === audible) return;
      audible = next;
      if (audible) {
        // Made now, not at the first cue, so a later cue finds it running. The
        // state is not read: after a `suspend` it may still say `running`.
        const current = ensure();
        if (current !== undefined) resume(current);
        return;
      }
      mutes += 1;
      stopTones();
      if (context !== undefined) {
        const current = context;
        quietly(() => current.suspend());
      }
    },
    cue: (cue: Cue): void => {
      if (closed || !audible) return;
      const current = ensure();
      if (current === undefined) return;
      cues += 1;
      if (current.state === "running") {
        quietly(() => {
          play(current, CUES[cue]);
        });
        return;
      }
      // Not running yet: ask, and play this cue once it runs if it is still
      // the latest and the game is still audible.
      const asked = mutes;
      const mine = cues;
      resume(current, () => {
        if (closed || !audible || mutes !== asked || cues !== mine) return;
        play(current, CUES[cue]);
      });
    },
    activate: (): void => {
      if (closed || !audible) return;
      const current = ensure();
      if (current !== undefined && current.state !== "running") {
        resume(current);
      }
    },
    close: (): void => {
      if (closed) return;
      closed = true;
      audible = false;
      stopTones();
      const current = context;
      context = undefined;
      if (current !== undefined) quietly(() => current.close());
    },
  });
};
