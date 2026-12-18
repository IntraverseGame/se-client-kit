// The Wrapper's side of a `sound` game (W-57, W-38, RFC-012, ADR-020): the
// menu's Sound switch, the player's choice, on at every page load and kept in
// memory only (W-11, W-12); "audible now", what the bridge sends as `sound`,
// is that choice with the page visible and no Wrapper cover over the frame. A
// game's own sound button sets the choice only while the frame takes input
// (W-58). Where no press can unlock the game's audio the menu says so in place
// of the switch: a book game not granted the HUD takes no press in its frame
// (W-58), so the browser's policy refusing `autoplay` to this document, or the
// game's report that its audio stayed blocked, leaves it silent. Any other
// game's report asks the player to tap the game. The notice clears on the
// game's `blocked: false` or the next `sound` the Wrapper sends. A game granted
// the HUD owns its sound (W-107, W-108): the bridge sends it nothing, and the
// menu hides the switch.

import type { GameCapability } from "@intraverse/se-client-shell";

import type { SoundView } from "./view-options.ts";
import type { WrapperApp } from "./wrapper-app.ts";

/** What the mount takes (the bridge's options) and gives back. */
export type SoundWiring = {
  readonly options: {
    readonly audible: () => boolean;
    readonly onSound: (on: boolean) => boolean | undefined;
    readonly onSoundBlocked: (blocked: boolean) => void;
  };
  readonly capable: (capabilities: readonly GameCapability[]) => void;
  /** The mount's `sound`, once the bridge accepted the frame. */
  readonly mounted: (mount: { readonly sound: (on: boolean) => void }) => void;
  /** The frame was removed: this mount's listeners are removed. */
  readonly stop: () => void;
};

type PolicyDocument = Document & {
  readonly permissionsPolicy?: {
    readonly allowsFeature: (feature: string) => boolean;
  };
  readonly featurePolicy?: {
    readonly allowsFeature: (feature: string) => boolean;
  };
};

/** The document's policy refuses `autoplay` (Chromium); unknown elsewhere. */
const autoplayRefused = (doc: PolicyDocument): boolean =>
  (doc.permissionsPolicy ?? doc.featurePolicy)?.allowsFeature("autoplay") ===
  false;

export const wireSound = (app: WrapperApp, doc: Document): SoundWiring => {
  let on = true;
  let blocked = false;
  let sent: boolean | undefined;
  let sound: ((on: boolean) => void) | undefined;
  const audible = (): boolean =>
    on && doc.visibilityState === "visible" && !app.frameCovered();
  // A book round, shown as playback, as the bar reads it (round-controls.ts).
  const book = (): boolean => app.state().snapshot?.presentation === "playback";
  const view: SoundView = Object.freeze({
    on: (): boolean => on,
    notice: (): ReturnType<SoundView["notice"]> => {
      if (book() && (blocked || autoplayRefused(doc))) return "unavailable";
      return blocked ? "blocked" : undefined;
    },
    set: (next: boolean): void => {
      on = next;
      follow(true);
    },
  });
  /** Sends a changed "audible now", which clears the game's report. */
  const follow = (repaint: boolean): void => {
    const now = audible();
    if (now !== sent) {
      sent = now;
      blocked = false;
      sound?.(now);
      app.sound(view);
    } else if (repaint) {
      app.sound(view);
    }
  };
  let declared = false;
  const followed = (): void => {
    if (declared) follow(false);
  };
  const unfollow = app.onUpdate(followed);
  doc.addEventListener("visibilitychange", followed);
  return Object.freeze({
    options: Object.freeze({
      audible: (): boolean => {
        sent = audible();
        return sent;
      },
      onSound: (next: boolean): boolean | undefined => {
        if (!app.frameLive()) return undefined;
        on = next;
        // The bridge answers with this, a new `sound`.
        sent = audible();
        blocked = false;
        app.sound(view);
        return sent;
      },
      onSoundBlocked: (next: boolean): void => {
        blocked = next;
        app.sound(view);
      },
    }),
    capable: (capabilities): void => {
      declared = capabilities.includes("sound");
      app.sound(declared ? view : undefined);
    },
    mounted: (mount): void => {
      sound = mount.sound;
    },
    stop: (): void => {
      unfollow();
      doc.removeEventListener("visibilitychange", followed);
      sound = undefined;
    },
  });
};
