// The Wrapper's press-to-result marks as a test reads them. The page's installed
// clock replaces `performance.mark` with a no-op, so the calls are recorded at
// that function.

import type { Page } from "@playwright/test";

type Recorded = { playMarks?: string[] };

/** Records every mark from now on; the answer reads them, in order. */
export const recordMarks = async (
  page: Page,
): Promise<() => Promise<readonly string[]>> => {
  await page.evaluate(() => {
    const names: string[] = [];
    (globalThis as Recorded).playMarks = names;
    performance.mark = (name: string): PerformanceMark => {
      names.push(name);
      return new PerformanceMark(name);
    };
  });
  return () => page.evaluate(() => (globalThis as Recorded).playMarks ?? []);
};
