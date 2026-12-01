// Test-only: check 10 as the page shows it (V-23), for the display tests.

import type { CheckResult } from "../check-result.ts";
import { checks, report } from "./page.ts";
import { mount } from "./render.ts";

/** Check 7's losers when every one of `count` picks survives (tile 2 loses). */
export const surviving = (count: number): number[][] =>
  Array.from({ length: count }, () => [2]);

/** The page showing `result` as check 10: the page and its check 10 item. */
export const shown = (result: CheckResult) => {
  const ui = mount();
  ui.show({
    kind: "report",
    report: report(
      result.status === "mismatch"
        ? { kind: "mismatch", failed: [10] }
        : { kind: "matches" },
      { checks: [...checks(), result] },
    ),
  });
  const item = [...ui.host.querySelectorAll<HTMLElement>(".vp-check")].find(i =>
    i.querySelector("h3")?.textContent.includes("10. Signed actions"),
  );
  if (item === undefined) throw new TypeError("no check 10 in the page");
  return { ui, item };
};
