// Test fixtures of the status page's view (jsdom): a mounted view with query
// helpers, and an answered state from a body.

import { vi } from "vitest";

import { parseStatus } from "../status-body.ts";
import type { StatusState } from "../status-page.ts";
import { mountStatusPage } from "../status-view.ts";
import { ORIGIN } from "./page.ts";
import type { Body } from "./status.ts";

export const answered = (body: Body, outdated = false): StatusState => {
  const status = parseStatus(body);
  if (status === undefined) throw new TypeError("not a valid status body");
  return {
    kind: "answered",
    status,
    verifyBaseUrl: `${ORIGIN}/verify`,
    outdated,
  };
};

export const mountStatusView = () => {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  const retry = vi.fn<() => void>();
  const view = mountStatusPage(document, host, {
    retry,
    copy: () => Promise.resolve(),
  });
  const textOf = (selector: string): string =>
    host.querySelector(selector)?.textContent ?? "";
  return {
    host,
    view,
    retry,
    show: (state: StatusState, ageMs?: number, focus = false) => {
      view.show(state, focus);
      view.age(ageMs);
    },
    heading: () => textOf("h1"),
    alert: () => textOf('[role="alert"]'),
    polite: () => textOf('[aria-live="polite"]'),
    icon: () =>
      host.querySelector('.vp-mark [role="img"]')?.getAttribute("aria-label"),
    text: () => host.textContent,
    links: () => [...host.querySelectorAll("a")],
    fact: (label: string) =>
      [...host.querySelectorAll("dt")].find(dt => dt.textContent === label)
        ?.nextElementSibling?.textContent,
  };
};
