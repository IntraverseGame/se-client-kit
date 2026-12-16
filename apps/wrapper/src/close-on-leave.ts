// The session's close when the player leaves (W-103): the lobby control sends
// it first and navigates after it answers or after `LOBBY_CLOSE_WAIT_MS`,
// whichever is first; a page leave (`pagehide`) sends it as the shell's
// `keepalive` fetch. The shell sends one close per session, so the lobby and
// the page leave together never send two. The navigation is the control's own
// anchor, clicked again once the close is in: its URL, target, and `rel` are
// the ones W-49e built.

import type { PlaySession } from "@intraverse/se-client-shell";

import type { Timers } from "./timers.ts";
import type { WrapperApp } from "./wrapper-app.ts";

/** The longest the lobby control's navigation waits for the close (W-103). */
export const LOBBY_CLOSE_WAIT_MS = 500;

/** The page's `pagehide` and `pageshow` events. */
export type LeaveTarget = {
  readonly addEventListener: (
    type: "pagehide" | "pageshow",
    listener: (event: { readonly persisted: boolean }) => void,
  ) => void;
};

export type CloseOnLeaveOptions = {
  readonly doc: Document;
  /** Without it, nothing is wired. */
  readonly page: LeaveTarget | undefined;
  readonly timers: Timers;
  readonly app: Pick<WrapperApp, "block">;
};

/** Wires the lobby control's and the page leave's close for `session`. */
export const closeOnLeave = (
  options: CloseOnLeaveOptions,
  session: PlaySession,
): void => {
  const { app, page, timers } = options;
  if (page === undefined) return;
  // A page that left is not asked again: a restore from the back/forward cache
  // shows the ended session, and no call is made with the old token.
  page.addEventListener("pagehide", () => {
    void session.close(true);
  });
  page.addEventListener("pageshow", event => {
    if (event.persisted && session.ended()) app.block("session-lapsed");
  });
  // The anchors this module clicked again: their click is the navigation.
  const released = new WeakSet<Element>();
  options.doc.addEventListener("click", event => {
    const link = (event.target as Element | null)?.closest<HTMLAnchorElement>(
      'a[data-focus-key="lobby"]',
    );
    // An ended session sends nothing, so its click is the anchor's own; so is
    // the one released below, whether or not the session shows as ended yet.
    if (
      link === null ||
      link === undefined ||
      released.delete(link) ||
      session.ended() ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    let waiting = true;
    const go = (): void => {
      if (!waiting) return;
      waiting = false;
      timers.clearTimeout(timer);
      released.add(link);
      link.click();
    };
    const timer = timers.setTimeout(go, LOBBY_CLOSE_WAIT_MS);
    void session.close().then(go);
  });
};
