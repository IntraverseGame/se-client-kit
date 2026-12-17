// The report of a game's audio that stayed blocked (RFC-012): after the
// Wrapper's `sound` says `on: true`, the game resumes its `AudioContext` in
// its `sound` listener; in WebKit a press in the Wrapper never unlocks a
// frame's audio, so the context may stay `"suspended"`. A short wait after the
// `sound` event, the SDK reads the context's `state` and tells the Wrapper
// `sound { blocked: true }`, then `sound { blocked: false }` once it runs (a
// tap in the game, say). Never while granted, and only for a game that
// declared `sound` and gave its `audio`.

import type { ConnectOptions, Grant } from "./client-types.ts";
import type { SoundBlockedMessage } from "./game-messages.ts";
import type { Platform } from "./platform.ts";
import { CONTROLLER_SCHEMA } from "./vocabulary.ts";

/** The wait after a `sound` with `on: true` before the context is read. */
export const SOUND_CHECK_MS = 500;

export type SoundWatch = {
  /** The Wrapper's `sound`, after the game's listeners heard it. */
  readonly heard: (on: boolean) => void;
  readonly close: () => void;
};

const report = (blocked: boolean): SoundBlockedMessage =>
  Object.freeze({ schema: CONTROLLER_SCHEMA, type: "sound", blocked });

/** The watch of `options.audio`, posting through `post`. */
export const createSoundWatch = (
  platform: Pick<Platform, "setTimeout" | "clearTimeout">,
  options: Pick<ConnectOptions, "audio" | "capabilities">,
  post: (message: SoundBlockedMessage) => void,
  grant: () => Grant,
): SoundWatch => {
  const { audio } = options;
  // The game declared `sound` and holds no HUD grant.
  const active = (): boolean =>
    !grant().granted && options.capabilities.includes("sound");
  let timer: unknown;
  // A `blocked: true` went, and no `false` since.
  let reported = false;

  const onState = (): void => {
    if (!reported || audio?.state !== "running") return;
    reported = false;
    if (active()) post(report(false));
  };
  audio?.addEventListener("statechange", onState);

  return Object.freeze({
    heard: (on: boolean): void => {
      platform.clearTimeout(timer);
      timer = undefined;
      // Each `sound` is a new "audible now": the Wrapper drops the last report.
      reported = false;
      if (!on || audio === undefined || !active()) return;
      timer = platform.setTimeout(() => {
        timer = undefined;
        if (audio.state !== "suspended" || !active()) return;
        reported = true;
        post(report(true));
      }, SOUND_CHECK_MS);
    },
    close: (): void => {
      platform.clearTimeout(timer);
      audio?.removeEventListener("statechange", onState);
    },
  });
};
