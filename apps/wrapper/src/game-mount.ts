// The game frame's mount for an open session (W-37, W-38, RFC-005, RFC-010,
// RFC-011, ADR-019): the frame, sandboxed and titled, pointed at the game
// origin D only once the shell's bridge accepted it, with the bridge's
// callbacks wired to the UI. It never sees a key, a token, or a signing
// capability.

import type {
  GameMountOptions,
  PlaySession,
} from "@intraverse/se-client-shell";

import type { HudWiring } from "./hud-wiring.ts";
import type { MessageDispatch } from "./message-dispatch.ts";
import { messagesFor } from "./messages.ts";
import { wireSound } from "./sound-wiring.ts";
import type { StageLayout } from "./stage-layout.ts";
import type { WrapperApp } from "./wrapper-app.ts";

/** What the mount needs of the session's wiring (session-wiring.ts). */
export type GameMountWiring = {
  readonly app: WrapperApp;
  readonly doc: Document;
  /** The Wrapper's own origin, the SE origin: the game URL's `parentOrigin`. */
  readonly ownOrigin: string;
  /** The page's one `message` listener: the game frame's route (W-49b). */
  readonly messages: MessageDispatch;
  /**
   * Where the bar sits and the band it covers (RFC-005): the frame of a game
   * that declared `inset` is told it through `layout`. Without it the band is 0
   * (the bar docks).
   */
  readonly layout?: StageLayout;
};

/**
 * The game frame's URL: the game's page on D, at the redeem answer's `gamePath`
 * (`/`, D's root, when it has none), with the Wrapper's own origin as
 * `parentOrigin` (decided in human review, 2026-10-17), which the game checks
 * against `location.ancestorOrigins[0]` where that exists. It is not a secret.
 * Built with the `URL` API, never by joining strings; the path is an absolute
 * path that play-client checked, so the URL stays on D.
 */
export const gameUrlOf = (
  gameOrigin: string,
  gamePath: string,
  ownOrigin: string,
): string => {
  const url = new URL(gamePath, gameOrigin);
  url.searchParams.set("parentOrigin", ownOrigin);
  return url.href;
};

/**
 * Mounts the game iframe for the session's D, the redeem answer's `gameOrigin`
 * (W-37): sandboxed, titled, and pointed at D only once the shell's bridge
 * accepted it (D a serialized origin, on the `gameOrigins` the session was
 * opened with, and not the Wrapper's own). A refused D is never loaded: the
 * frame is removed without a `src`. Answers the unmount, which removes the
 * frame before a mount again (D6, hud-mount.ts).
 */
export const mountGame = (
  options: GameMountWiring,
  session: PlaySession,
  revealing?: (reveals: boolean) => void,
  gate?: Pick<GameMountOptions, "gameSdk" | "onBlocked">,
  hud?: HudWiring,
): (() => void) => {
  const { app, doc, messages } = options;
  const frame = doc.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
  frame.setAttribute("referrerpolicy", "no-referrer");
  // The game may play sound (W-37, ADR-020 decision 4); never `payment` or
  // `web-share`, which are the Wrapper's own (RFC-013 decision 97).
  frame.setAttribute("allow", "autoplay");
  // Inert from its mount: no round is playable yet (W-58). The UI's next
  // update keeps it so until one is.
  frame.toggleAttribute("inert", true);
  frame.title = messagesFor(app.state().snapshot?.context.language).messages[
    "label.game"
  ];
  app.gameHost().append(frame);
  // `sound`: the menu's switch and "audible now" (W-57, RFC-012).
  const sound = wireSound(app, doc);
  // What this mount follows, stopped with it (D6's reload mounts again).
  const stops = [sound.stop];
  const unmount = (): void => {
    for (const stop of stops) stop();
    frame.remove();
  };
  const target = frame.contentWindow;
  if (target === null) {
    unmount();
    return unmount;
  }
  const mounted = session.mountGame({
    frame: target,
    // Only the frame's own messages reach the bridge (W-38, W-49b).
    listen: handler => messages.onGame(target, handler),
    // An incompatible game reveals nothing: the early result shows again.
    onIncompatible: () => {
      revealing?.(false);
      app.gameIncompatible();
    },
    // A book round's `playback` copy that failed closed (W-38, W-55).
    onCopy: copied => {
      app.gameCopied(copied);
    },
    // `inset`: the whole stage and the band the bar covers, right after the
    // `hello` (RFC-005); `turbo`: the bar's turbo button (RFC-010); `reveal`:
    // no early result is shown (W-86, W-101).
    onCapabilities: capabilities => {
      revealing?.(capabilities.includes("reveal"));
      app.gameCapable(capabilities);
      sound.capable(capabilities);
    },
    // `reveal`: the bar holds each result the game is revealing (W-101).
    onReveal: app.gameRevealing,
    insetBottom: () => options.layout?.measure() ?? 0,
    playSettings: app.playSettings,
    ...sound.options,
    // The SDK version gate and the HUD grant's ports (W-104 to W-112).
    ...gate,
    ...hud?.options,
  });
  if (!mounted.ok) {
    unmount();
    return unmount;
  }
  hud?.mounted(mounted);
  sound.mounted(mounted);
  stops.push(app.onPlaySettings(mounted.settings));
  const inset = options.layout?.onInset(insetBottom => {
    mounted.layout(insetBottom);
  });
  if (inset !== undefined) stops.push(inset);
  frame.src = gameUrlOf(
    mounted.gameOrigin,
    mounted.gamePath,
    options.ownOrigin,
  );
  return unmount;
};
