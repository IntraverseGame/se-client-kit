// @vitest-environment jsdom
// V-30 over reports the page's own checks produce: whatever a check says it did
// not establish is outside its panel, so a closed row that matches never hides
// it. Each case names a line it must show, so the corpus cannot go empty.

import { describe, expect, it } from "vitest";

import { BOOK_CASES } from "./fixtures/not-established-book.ts";
import { CONFIG_CASES } from "./fixtures/not-established-config.ts";
import { buriedLines, only } from "./fixtures/not-established.ts";
import { mount, outsidePanel } from "./fixtures/render.ts";
import { MESSAGES as M } from "./messages.ts";
import type { RoundReport } from "./round-report.ts";

const LONG_LIST_TIMEOUT_MS = 30_000;

const items = (made: RoundReport): readonly Element[] => {
  const ui = mount();
  ui.show({ kind: "report", report: made });
  return [...ui.host.querySelectorAll(".vp-check")];
};

describe("what a check did not establish (V-30)", () => {
  it.each([...BOOK_CASES, ...CONFIG_CASES])(
    "is outside every panel: %s",
    { timeout: LONG_LIST_TIMEOUT_MS },
    async (_name, make, lines) => {
      const rows = items(await make());
      const outside = rows.map(row => outsidePanel(row).text).join("\n");
      for (const line of lines) expect(outside).toContain(line);
      expect(rows.flatMap(row => buriedLines(row))).toEqual([]);
    },
  );

  it("is found when a panel holds it", () => {
    const rows = items(
      only({
        id: 11,
        title: "Signed start",
        status: "matches",
        comparisons: [],
        details: [{ label: "book.resultHash", value: M["check.notChecked"] }],
      }),
    );
    expect(rows.flatMap(row => buriedLines(row))).toEqual([
      M["check.notChecked"],
    ]);
  });
});
