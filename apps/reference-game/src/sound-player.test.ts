// The game's sound player (sound.ts) alone, with a fake Web Audio context: the
// first cue finds a context that started suspended (it plays once resume
// resolves, and never after a mute or a close), a mute followed at once by an
// unmute resumes, and a rejected resume schedules no tone.

import { describe, expect, it, vi } from "vitest";

import { fakeContext } from "./fixtures/audio.ts";
import { createSound } from "./sound.ts";

const flush = async (): Promise<void> => {
  await Promise.resolve();
  await Promise.resolve();
};

/** A context whose `resume` turns it to running, as a browser's does. */
const resumable = (state = "suspended") => {
  const fake = fakeContext(state);
  const raw = fake.context as unknown as { state: string; resume: () => void };
  const resume = raw.resume;
  raw.resume = () => {
    raw.state = "running";
    return resume();
  };
  return fake;
};

describe("the first cue (a context that starts suspended)", () => {
  it("finds the context running once it is audible, and plays once", async () => {
    const { context, tones, calls } = resumable();
    const player = createSound(() => context);
    player.enabled(true);
    await flush();
    player.cue("pick");
    expect(calls).toEqual(["resume"]);
    expect(tones).toHaveLength(1);
  });

  it("plays a cue that found it suspended once resume resolves", async () => {
    const { context, tones } = fakeContext("suspended");
    const player = createSound(() => context);
    player.enabled(true);
    player.cue("pick");
    expect(tones).toHaveLength(0);
    await flush();
    expect(tones).toHaveLength(1);
  });

  it("drops a cue waiting on resume when it goes muted meanwhile", async () => {
    const { context, tones } = fakeContext("suspended");
    const player = createSound(() => context);
    player.enabled(true);
    player.cue("pick");
    player.enabled(false);
    await flush();
    expect(tones).toHaveLength(0);
  });

  it("drops a cue waiting on resume when it is closed meanwhile", async () => {
    const { context, tones } = fakeContext("suspended");
    const player = createSound(() => context);
    player.enabled(true);
    player.cue("pick");
    player.close();
    await flush();
    expect(tones).toHaveLength(0);
  });

  it("plays only the latest of the cues asked while audio was blocked", async () => {
    const { context, tones } = fakeContext("suspended");
    // Every resume pending, as a browser keeps them until audio may start.
    const allows: (() => void)[] = [];
    context.resume = () =>
      new Promise<void>(resolve => {
        allows.push(resolve);
      });
    const player = createSound(() => context);
    player.enabled(true);
    player.cue("pick");
    player.cue("loss");
    player.cue("win");
    for (const allow of allows) allow();
    await flush();
    // The win's three notes only, not the pick's or the loss's.
    expect(tones).toHaveLength(3);
  });
});

describe("mute then unmute at once", () => {
  it("resumes though the context still reads running", () => {
    const { context, calls } = fakeContext();
    const player = createSound(() => context);
    player.enabled(true);
    player.enabled(false);
    player.enabled(true);
    expect(calls).toEqual(["resume", "suspend", "resume"]);
  });
});

describe("the player alone", () => {
  it("does not schedule a tone when the browser rejects resume", async () => {
    const { context, tones } = fakeContext("suspended");
    const resume = vi.fn<() => Promise<void>>(() =>
      Promise.reject(new Error("blocked")),
    );
    context.resume = resume;
    const player = createSound(() => context);
    player.enabled(true);
    player.cue("pick");
    await expect(resume.mock.results[0]?.value).rejects.toThrow("blocked");
    expect(tones).toEqual([]);
  });
});
