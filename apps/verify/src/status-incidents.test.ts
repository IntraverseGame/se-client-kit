// @vitest-environment jsdom
// VT-27: the declared incidents on the status page (V-49).
import { describe, expect, it } from "vitest";

import { ORIGIN } from "./fixtures/page.ts";
import { type Body, statusBody } from "./fixtures/status.ts";
import { RECORDS } from "./messages-records.ts";
import { parseStatus } from "./status-body.ts";
import { formatTime } from "./status-format.ts";
import type { StatusState } from "./status-page.ts";
import { mountStatusPage } from "./status-view.ts";

const answered = (body: Body): StatusState => {
  const status = parseStatus(body);
  if (status === undefined) throw new TypeError("not a valid status body");
  return { kind: "answered", status, verifyBaseUrl: `${ORIGIN}/verify` };
};
const mount = () => {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  const view = mountStatusPage(document, host, {
    retry: () => {},
    copy: () => Promise.resolve(),
  });
  return {
    show: (state: StatusState) => {
      view.show(state, false);
    },
    heading: () => host.querySelector("h1")?.textContent,
    text: () => host.textContent,
  };
};

describe("the declared incidents (V-49)", () => {
  const incidents = [
    {
      kind: "pipeline",
      declaredAt: "2026-01-02T03:00:00Z",
      endsAt: "2026-01-02T05:00:00Z",
    },
  ];

  it("lists each one and leaves the result as it is", () => {
    const ui = mount();
    ui.show(answered(statusBody({ incidents })));
    expect(ui.heading()).toBe("No mismatch is open");
    expect(ui.text()).toContain(RECORDS.incidents);
    expect(ui.text()).toContain(RECORDS.incidentKind.pipeline);
    expect(ui.text()).toContain(
      `${RECORDS.ends} ${formatTime(new Date("2026-01-02T05:00:00Z"))}`,
    );
  });

  it("shows nothing when there is none, or when the status is unavailable", () => {
    const ui = mount();
    ui.show(answered(statusBody({ incidents })));
    ui.show(answered(statusBody({ incidents: [] })));
    expect(ui.text()).not.toContain(RECORDS.incidents);
    ui.show(answered(statusBody({ incidents })));
    ui.show({ kind: "unavailable" });
    expect(ui.text()).not.toContain(RECORDS.incidents);
  });
});
