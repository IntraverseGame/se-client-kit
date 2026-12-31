// T-20 (W-29, W-35): a later read can carry a lower `version` than the one
// last shown. The move's answer here does (`resolving`, served at a `version`
// below the `active` round's): the Wrapper drops it, so no poll starts, and it
// reads the Snapshot again where none runs. The read it takes (`lost`) is
// shown, in the Wrapper and in the game, and the dropped answer never is.

import type { Page } from "@playwright/test";

import { expect, test } from "./harness/player-seed-play.ts";
import {
  actionCheck,
  seededDocument,
  toPlay,
} from "./harness/player-seed-ui.ts";
import {
  advanceUntil,
  callTails,
  gameFrame,
  shows,
} from "./harness/round-play.ts";
import { servedFor, statusHeading, TEXT } from "./harness/wrapper-page.ts";

/** Records every status heading the Wrapper shows from now on. */
const recordHeadings = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const seen: string[] = [];
    (globalThis as { seenHeadings?: string[] }).seenHeadings = seen;
    new MutationObserver(() => {
      seen.push(document.querySelector(".se-status h1")?.textContent ?? "");
    }).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });

/** The status headings recorded since `recordHeadings`. */
const recordedHeadings = (page: Page): Promise<readonly string[]> =>
  page.evaluate(
    () => (globalThis as { seenHeadings?: string[] }).seenHeadings ?? [],
  );

test.describe("T-20: a Snapshot dropped for a lower version", () => {
  test("is read again where no poll runs, and the read taken reaches the game", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    await toPlay(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.active);
    await recordHeadings(page);
    // The board opened from the start's answer: the shell's own reads (the
    // session's first, then two of the round) end before the count begins.
    await advanceUntil(page, () =>
      Promise.resolve(servedFor(fakePlayApi, "getSnapshot").length === 3),
    );
    const readsBefore = servedFor(fakePlayApi, "getSnapshot").length;
    const active = engine.version();
    fakePlayApi.answer("continueRound", {
      kind: "snapshot-document",
      // Lower than both the board from the start's answer and the read after it.
      document: seededDocument(round, "resolving", active - 2),
      expect: actionCheck(round),
    });
    fakePlayApi.answer("getSnapshot", {
      kind: "snapshot-document",
      document: seededDocument(round, "lost", active + 1),
    });
    await callTails(page);
    await advanceUntil(page, shows(statusHeading(page), TEXT.lost));
    // One re-read, after the move's dropped answer.
    expect(servedFor(fakePlayApi, "continueRound")).toHaveLength(1);
    expect(servedFor(fakePlayApi, "getSnapshot").length).toBe(readsBefore + 1);
    // The game gets the read the Wrapper took, through the bridge (its frame
    // is hidden once the round is over, W-31).
    await expect(gameFrame(page).locator("#rg-heading")).toHaveText("×1.00");
    // W-29: the dropped `resolving` was never shown.
    expect(await recordedHeadings(page)).not.toContainEqual(
      expect.stringContaining(TEXT.resolving),
    );
    // Nothing more is read for a round that is over.
    await page.clock.runFor(60_000);
    expect(servedFor(fakePlayApi, "getSnapshot").length).toBe(readsBefore + 1);
  });
});
