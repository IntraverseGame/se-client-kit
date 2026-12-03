// T-60's failure alert of a refused start (W-81, W-42): a `SIGNED_START_FAILED`
// problem, and a late start's `PREPARATION_TIMEOUT` with the detail
// `START_TIMEOUT` (#337), adds W-81's refusal line, its code and detail as
// data, to W-42's row. The voided round reads idle and is not kept, so this is where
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

/** A late start's void, with its detail (#337). */
const voided = (detail: string): ProblemInput => ({
  code: "PREPARATION_TIMEOUT",
  retryable: true,
  requestId: "req_9",
  detail,
});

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

describe("a late start's alert (W-81, W-42, #337)", () => {
  it("adds the late-start line, its code and detail as data, first in W-42's row", () => {
    const ui = idleWith(voided("START_TIMEOUT"));
    expect(alertText(ui.host)).toBe(
      `${m["error.heading"]}${m["start.late"]} PREPARATION_TIMEOUT START_TIMEOUT${m["error.PREPARATION_TIMEOUT"]}${m["label.requestId"]} req_9${m["action.backToStart"]}`,
    );
    expect(shownCode(ui.host)).toBe("PREPARATION_TIMEOUT START_TIMEOUT");
  });

  it("adds no line, and shows no detail, for another preparation void", () => {
    const ui = idleWith(voided("DEBIT_FAILED"));
    expect(shownCode(ui.host)).toBeUndefined();
    expect(alertText(ui.host)).not.toContain("DEBIT_FAILED");
  });
});
