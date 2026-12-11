// T-16 (W-57, W-58, ADR-014): at `active` the alert line (and the note line)
// sit above the bar, over the stage's bottom edge, outside the `inset` band the
// game is told about. The game stays playable under a typed error: none
// of its controls is under either line, and a point at each control's centre
// reaches the game's iframe.

import { expect, test } from "./harness/player-seed-play.ts";
import { toPlay } from "./harness/player-seed-ui.ts";
import { callTails, gameFrame } from "./harness/round-play.ts";
import { alertPanel, TEXT } from "./harness/wrapper-page.ts";

type Rect = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

const meets = (a: Rect, b: Rect): boolean =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

test.describe("T-16: the lines above the bar over a live game (W-57)", () => {
  test("a typed error at active leaves every game control clear of the lines and reachable", async ({
    page,
    fakePlayApi,
  }) => {
    await toPlay(page, fakePlayApi);
    // A refused move (400) shows the typed error and leaves the round active.
    fakePlayApi.answer("continueRound", {
      kind: "problem",
      vector: "problem-default-code-invalid-argument",
    });
    await callTails(page);
    await expect(alertPanel(page)).toContainText(TEXT.error);
    await expect(page.locator("iframe")).not.toHaveAttribute("inert");

    const visibleBoxes = async (): Promise<Rect[]> => {
      const found = await Promise.all(
        [page.locator(".se-alert"), page.locator(".se-note")].map(async line =>
          (await line.isVisible()) ? await line.boundingBox() : null,
        ),
      );
      return found.filter(box => box !== null);
    };
    const lines = await visibleBoxes();
    expect(lines.length).toBeGreaterThan(0);

    const buttons = gameFrame(page).getByRole("button");
    const count = await buttons.count();
    expect(count).toBeGreaterThan(0);
    const controls = await Promise.all(
      Array.from({ length: count }, (_, index) =>
        buttons.nth(index).boundingBox(),
      ),
    );
    for (const box of controls.filter(found => found !== null)) {
      for (const line of lines) expect(meets(box, line)).toBe(false);
    }
    // A point at each control's centre reaches the game's iframe.
    const hits = await page.evaluate(
      points =>
        points.map(
          ([x = 0, y = 0]) =>
            document.elementFromPoint(x, y) instanceof HTMLIFrameElement,
        ),
      controls
        .filter(found => found !== null)
        .map(box => [box.x + box.width / 2, box.y + box.height / 2]),
    );
    expect(hits.length).toBe(count);
    expect(hits.every(Boolean)).toBe(true);
  });
});
