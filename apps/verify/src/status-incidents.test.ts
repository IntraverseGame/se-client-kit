// @vitest-environment jsdom
// VT-27: the declared incidents on the status page (V-49).
import { describe, expect, it } from "vitest";

import { statusBody } from "./fixtures/status.ts";
import { answered, mountStatusView } from "./fixtures/status-view.ts";
import { RECORDS } from "./messages-records.ts";
import { formatTime } from "./status-format.ts";

describe("the declared incidents (V-49)", () => {
  const incidents = [
    {
      kind: "pipeline",
      declaredAt: "2026-01-02T03:00:00Z",
      endsAt: "2026-01-02T05:00:00Z",
    },
  ];

  it("lists each one and leaves the result as it is", () => {
    const ui = mountStatusView();
    ui.show(answered(statusBody({ incidents })));
    expect(ui.heading()).toBe("The verifier reports no open mismatch");
    expect(ui.text()).toContain(RECORDS.incidents);
    expect(ui.text()).toContain(RECORDS.incidentKind.pipeline);
    expect(ui.text()).toContain(
      `${RECORDS.ends} ${formatTime(new Date("2026-01-02T05:00:00Z"))}`,
    );
  });

  it("shows nothing when there is none, or when the status is unavailable", () => {
    const ui = mountStatusView();
    ui.show(answered(statusBody({ incidents })));
    ui.show(answered(statusBody({ incidents: [] })));
    expect(ui.text()).not.toContain(RECORDS.incidents);
    ui.show(answered(statusBody({ incidents })));
    ui.show({ kind: "unavailable" });
    expect(ui.text()).not.toContain(RECORDS.incidents);
  });
});
