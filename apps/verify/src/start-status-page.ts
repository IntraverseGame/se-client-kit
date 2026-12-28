// The verifier status page's browser entry (V-42). Like the round page it holds
// no credential and persists nothing.

import { browserPorts, copyText } from "./browser-ports.ts";
import { STATUS } from "./messages-status.ts";
import { appendPageLink } from "./page-link.ts";
import { formUrl } from "./round-id.ts";
import { createStatusPage, type StatusPage } from "./status-page.ts";
import { mountStatusPage } from "./status-view.ts";

export const startStatusPage = (win: Window, host: Element): void => {
  const doc = win.document;
  // The static line says the page recomputes, which this page does not.
  const footer = doc.querySelector("footer");
  if (footer !== null) footer.textContent = STATUS.footer;

  const ref: { page?: StatusPage } = {};
  const view = mountStatusPage(doc, host, {
    retry: () => {
      void ref.page?.retry();
    },
    copy: copyText(win),
  });
  const page = createStatusPage(
    {
      ...browserPorts(win),
      now: () => Date.now(),
      isVisible: () => doc.visibilityState === "visible",
      onConfigured: verifyBaseUrl => {
        appendPageLink(host, STATUS.back, formUrl(verifyBaseUrl));
      },
    },
    view,
  );
  ref.page = page;
  doc.addEventListener("visibilitychange", page.visibilityChanged);
  void page.start();
};
