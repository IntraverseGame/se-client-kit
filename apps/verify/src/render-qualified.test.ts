// @vitest-environment jsdom
// V-6a and V-14: a "matches" whose cancel no signed action authenticates (a
// canceled book round's) says so in its heading and its text, and text from the verify
// API is shown with its control and bidi characters escaped.

import { describe, expect, it } from "vitest";

import type { CheckResult } from "./check-result.ts";
import { bookEvidence, checks, evidence, report } from "./fixtures/page.ts";
import { mount } from "./fixtures/render.ts";
import { MESSAGES as M } from "./messages.ts";
import type { RoundEvidence } from "./round-evidence.ts";
import type { Verdict } from "./round-report.ts";

const shown = (
  verdict: Verdict,
  overrides: Parameters<typeof report>[1] = {},
) => {
  const ui = mount();
  ui.show({ kind: "report", report: report(verdict, overrides) });
  return ui;
};

describe("a qualified matches (V-6a)", () => {
  it("says in its heading that a cancellation is not authenticated", () => {
    const ui = shown(
      { kind: "matches", unsigned: "cancel" },
      { evidence: evidence({ status: "canceled" }) },
    );
    expect(ui.heading()).toBe(M["matchesCancel.heading"]);
    expect(ui.heading()).toContain("cancellation is not authenticated");
    expect(ui.host.querySelector(".vp-verdict--qualified")).not.toBeNull();
    expect(ui.text()).toContain(M["matchesCancel.text"]);
  });

  it("names a check that was not run in the heading, and marks it with the warning", () => {
    const ui = shown({ kind: "matches", unrun: [6] });
    expect(ui.heading()).toBe(
      "This round matches its evidence, but not every check ran: Block N (check 6)",
    );
    expect(ui.host.querySelector(".vp-verdict")?.className).toBe(
      "vp-verdict vp-card vp-verdict--qualified",
    );
    expect(ui.host.querySelector(".vp-mark [role='img']")?.textContent).toBe(
      "!",
    );
    expect(ui.text()).not.toContain(M["matches.text"]);
  });

  it("keeps the plain wording and the proof mark for a matches nothing qualifies", () => {
    const ui = shown({ kind: "matches" });
    expect(ui.heading()).toBe(M["matches.heading"]);
    expect(ui.text()).toContain(M["matches.text"]);
    expect(ui.host.querySelector(".vp-verdict")?.className).toBe(
      "vp-verdict vp-card vp-verdict--ok",
    );
  });
});

describe("text from the verify API, escaped (V-14)", () => {
  const BIDI = "\u202E";

  it("escapes a book round's mode", () => {
    const base = bookEvidence();
    const ui = shown(
      { kind: "not-recomputable", reason: "book-payout" },
      {
        evidence: {
          ...base,
          book: {
            ...(base.book as NonNullable<RoundEvidence["book"]>),
            mode: `base${BIDI}x`,
          },
        },
      },
    );
    expect(ui.text()).toContain("base[U+202E]x");
    expect(ui.text()).not.toContain(BIDI);
  });

  it("escapes a check's detail and note", () => {
    const detailed: CheckResult = {
      ...(checks()[0] as CheckResult),
      note: `a\u2066b`,
      details: [{ label: `l${BIDI}`, value: `v\u200Bw\nz` }],
    };
    const ui = shown(
      { kind: "matches" },
      { checks: [detailed, ...checks().slice(1)] },
    );
    expect(ui.text()).toContain("a[U+2066]b");
    expect(ui.text()).toContain("l[U+202E]");
    expect(ui.text()).toContain("v[U+200B]w[U+000A]z");
    expect(ui.text()).not.toMatch(/[\u202E\u2066\u200B]/u);
  });

  it("escapes the text of a signed action", () => {
    const check10: CheckResult = {
      id: 10,
      title: "Signed actions",
      status: "not-checked",
      comparisons: [],
      actions: {
        key: `0x${"ab".repeat(20)}`,
        total: 1,
        rows: [
          {
            sequence: 1,
            kind: "action",
            text: `pick${BIDI} row`,
            signedBy: "key",
          },
        ],
        complete: false,
      },
    };
    const ui = shown({ kind: "matches" }, { checks: [...checks(), check10] });
    expect(ui.host.querySelector(".vp-actions code")?.textContent).toBe(
      "pick[U+202E] row",
    );
  });
});
