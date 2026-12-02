// T-60's failure alert of a refused start (W-81, W-42): a `SIGNED_START_FAILED`
// problem adds W-81's refusal line, its code and detail as data, to W-42's
// generic row. The voided round reads idle and is not kept, so this is where
// the refusal shows. The browser run is T-61's.

import { describe, expect, it } from "vitest";

import { alertText, buttonNamed, mount } from "./fixtures/app.ts";
import { snapshotVector } from "./fixtures/vectors.ts";
import { messagesFor } from "./messages.ts";
import type { ProblemInput } from "./round-input.ts";

const m = messagesFor("en").messages;

const refused = (detail?: string): ProblemInput => ({
  code: "SIGNED_START_FAILED",
  retryable: false,
  requestId: "req_7",
  ...(detail === undefined ? {} : { detail }),
});

/** The UI on an idle Snapshot, then the problem. */
const idleWith = (problem: ProblemInput) => {
  const ui = mount();
  ui.connect();
  ui.app.accept(
    { kind: "snapshot", snapshot: snapshotVector("coinflip-idle") },
    "poll",
  );
  ui.app.accept({ kind: "problem", problem }, "poll");
  return ui;
};

const shownCode = (host: HTMLElement): string | null | undefined =>
  host.querySelector('[role="alert"] code')?.textContent;

describe("a refused start's alert (W-81, W-42)", () => {
  it("adds the refusal line, its code and detail as data, first in W-42's row", () => {
    const ui = idleWith(refused("SLOT_TOO_OLD"));
    expect(alertText(ui.host)).toBe(
      `${m["error.heading"]}${m["start.refused"]} SIGNED_START_FAILED SLOT_TOO_OLD${m["error.generic"]}${m["label.requestId"]} req_7`,
    );
    expect(shownCode(ui.host)).toBe("SIGNED_START_FAILED SLOT_TOO_OLD");
    expect(buttonNamed(ui.host, m["action.retry"])).toBeUndefined();
  });

  it("shows the code alone when the problem has no detail", () => {
    expect(shownCode(idleWith(refused()).host)).toBe("SIGNED_START_FAILED");
  });

  it("puts the detail in as text, never as markup", () => {
    const ui = idleWith(refused("<b>x</b>"));
    expect(ui.host.querySelector('[role="alert"] b')).toBeNull();
    expect(shownCode(ui.host)).toBe("SIGNED_START_FAILED <b>x</b>");
  });

  it("is gone once another problem replaces it, whose detail is not shown", () => {
    const ui = idleWith(refused("SLOT_TOO_OLD"));
    ui.app.accept(
      {
        kind: "problem",
        problem: {
          code: "UNAVAILABLE",
          retryable: true,
          requestId: "req_8",
          detail: "SLOT_TOO_OLD",
        },
      },
      "poll",
    );
    expect(alertText(ui.host)).toBe(
      `${m["error.heading"]}${m["error.UNAVAILABLE"]}${m["label.requestId"]} req_8${m["action.retry"]}`,
    );
    expect(shownCode(ui.host)).toBeUndefined();
  });
});
