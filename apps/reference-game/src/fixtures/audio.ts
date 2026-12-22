// Test-only: a fake Web Audio context for the game's sound tests, with the
// tones it was asked to play and the calls made on it.

/** A tone the fake context made. */
export type FakeTone = { started: boolean; stopped: boolean };

/** A fake Web Audio context (state `state`) and what the game did to it. */
export const fakeContext = (state = "running") => {
  const tones: FakeTone[] = [];
  const calls: string[] = [];
  const context = {
    state,
    currentTime: 0,
    destination: {},
    resume: () => {
      calls.push("resume");
      return Promise.resolve();
    },
    suspend: () => {
      calls.push("suspend");
      return Promise.resolve();
    },
    close: () => {
      calls.push("close");
      return Promise.resolve();
    },
    createOscillator: () => {
      const tone: FakeTone = { started: false, stopped: false };
      tones.push(tone);
      return {
        type: "",
        frequency: { value: 0 },
        addEventListener: () => {},
        removeEventListener: () => {},
        connect: () => {},
        disconnect: () => {},
        start: () => {
          tone.started = true;
        },
        stop: (when: number) => {
          if (when === 0) tone.stopped = true;
        },
      };
    },
    createGain: () => ({
      gain: {
        value: 0,
        setValueAtTime: () => {},
        linearRampToValueAtTime: () => {},
      },
      connect: () => {},
      disconnect: () => {},
    }),
  };
  // Only the Web Audio operations the game uses are needed in jsdom.
  return { context: context as unknown as AudioContext, tones, calls };
};
