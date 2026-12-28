// The verify page's browser entry: wires the controller to the real `fetch`,
// timers, address bar, and clipboard, and mounts the view into `#verify-root`.
// It holds no key, no token, and no session, and it never imports `shell`. It
// persists nothing: the round id lives only in the URL.

import { browserPorts, copyText } from "./browser-ports.ts";
import { STATUS } from "./messages-status.ts";
import { appendPageLink } from "./page-link.ts";
import { createVerifyPage, type VerifyPage } from "./page-state.ts";
import { mountPage } from "./render.ts";
import { isStatusPath, statusUrl } from "./round-id.ts";
import { startStatusPage } from "./start-status-page.ts";

/** Where the build serves the page (V-1). */
const BASE_PATH = "/verify";

/** The status page's address, when it is one this entry shows the status at. */
const servedStatusUrl = (verifyBaseUrl: string): string | undefined => {
  const url = statusUrl(verifyBaseUrl);
  return isStatusPath(new URL(url).pathname, BASE_PATH) ? url : undefined;
};

export const startVerifyPage = (win: Window): void => {
  const doc = win.document;
  const host = doc.querySelector("#verify-root");
  if (host === null) return;
  if (isStatusPath(win.location.pathname, BASE_PATH)) {
    startStatusPage(win, host);
    return;
  }
  // A late-bound controller: the view's actions call into it.
  const ref: { page?: VerifyPage } = {};
  const view = mountPage(doc, host, {
    submit: text => {
      void ref.page?.submit(text);
    },
    retry: () => {
      void ref.page?.retry();
    },
    copy: copyText(win),
  });
  const page = createVerifyPage(
    {
      ...browserPorts(win),
      location: {
        pathname: () => win.location.pathname,
        hash: () => win.location.hash,
        // Replaces the entry, so the fragment is gone from the history too.
        clearHash: () => {
          win.history.replaceState(
            null,
            "",
            win.location.pathname + win.location.search,
          );
        },
        push: url => {
          win.history.pushState(null, "", url);
        },
        assign: url => {
          win.location.assign(url);
        },
      },
      isOffline: () => !win.navigator.onLine,
      onConfigured: ({ verifyBaseUrl }) => {
        const url = servedStatusUrl(verifyBaseUrl);
        if (url !== undefined) appendPageLink(host, STATUS.link, url);
      },
    },
    view,
  );
  ref.page = page;
  win.addEventListener("popstate", () => {
    void page.route();
  });
  void page.start();
};
