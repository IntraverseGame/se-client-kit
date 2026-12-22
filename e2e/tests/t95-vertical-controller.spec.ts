// T-95's browser row (W-104): the game's `hello` names a controller.
// The reference game names none, so an init script adds the name to its
// `hello` (harness/game-with-controller.ts). While the game's page is held,
// the bar is hidden in its box and the stage keeps its place. Once the game
// says `hello` naming `vertical`, at 1280 by 720 the bar shows in a 340-pixel
// card at the left, top to bottom from its head; the stage and the game's frame take the
// rest at the page's whole height; and the bar is docked, never floating, so
// the game, which declares `inset`, is told a band of 0. At 800 by 900, under
// 62rem, the name changes nothing. A name the Wrapper does not know leaves the
// bar under the game. In the split controller an alert stands at the bar's
// bottom, between the ledger and the disc. Every browser project.

import type { Page } from "@playwright/test";

import { gameWithController } from "./harness/game-with-controller.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { holdGame } from "./harness/turbo-bar.ts";
import { launch, statusHeading, TEXT } from "./harness/wrapper-page.ts";

type Box = {
  readonly top: number;
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
};

type Boxes = {
  readonly controller: string | undefined;
  readonly docking: string | undefined;
  readonly barShown: boolean;
  readonly main: Box;
  readonly stage: Box;
  readonly game: Box;
  readonly bar: Box;
};

/** The Wrapper's layout, read in its page. */
const boxesOf = (): Boxes => {
  // oxlint-disable-next-line unicorn/consistent-function-scoping -- runs in the page: `page.evaluate` serializes only `boxesOf`
  const box = (selector: string): Box => {
    const rect =
      document.querySelector(selector)?.getBoundingClientRect() ??
      new DOMRect();
    return {
      top: Math.round(rect.top),
      bottom: Math.round(rect.bottom),
      left: Math.round(rect.left),
      right: Math.round(rect.right),
    };
  };
  const main = document.querySelector<HTMLElement>(".se-main");
  const bar = document.querySelector(".se-bar");
  return {
    controller: main?.dataset["controller"],
    docking: main?.dataset["bar"],
    barShown: bar !== null && getComputedStyle(bar).visibility === "visible",
    main: box(".se-main"),
    stage: box(".se-stage"),
    game: box(".se-game iframe"),
    bar: box(".se-bar"),
  };
};

/** The band the game's page was told (`layout`), read inside its frame. */
const insetOf = (): string | undefined =>
  document.documentElement.dataset["inset"];

/** The layout once the game's `hello` was answered and the bar shows. */
const answered = async (page: Page): Promise<Boxes> => {
  await expect(statusHeading(page)).toHaveText(TEXT.idle);
  await expect(page.locator('.se-stage[data-frame="inset"]')).toHaveCount(1);
  await expect(page.locator(".se-bar")).toBeVisible();
  return page.evaluate(boxesOf);
};

test("the bar is hidden until the game's hello, then stands in a column at the left", async ({
  page,
  context,
  fakePlayApi,
}) => {
  await gameWithController(context, "vertical");
  await page.setViewportSize({ width: 1280, height: 720 });
  const release = await holdGame(page);
  await launch(page, fakePlayApi);
  // The session is open and the frame is mounted, but the game has not said
  // `hello`: the bar is hidden in its box.
  await expect(page.locator('.se-main[data-controller="pending"]')).toHaveCount(
    1,
  );
  const held = await page.evaluate(boxesOf);
  expect(held.barShown).toBe(false);
  expect(held.bar.bottom - held.bar.top).toBeGreaterThan(0);
  await expect(page.locator(".se-bar")).toBeHidden();

  release();
  await expect(
    page.locator('.se-main[data-controller="vertical"]'),
  ).toHaveCount(1);
  const boxes = await answered(page);
  expect(boxes.barShown).toBe(true);
  expect(boxes.docking).toBe("dock");
  // The page fills the viewport, but for a scroll bar's gutter.
  expect(boxes.main.right - boxes.main.left).toBeGreaterThan(1240);
  expect(boxes.main.bottom - boxes.main.top).toBe(720);
  // The card: 340 pixels wide, set 12 pixels in from the page's edges.
  expect(boxes.bar.left).toBe(boxes.main.left + 12);
  expect(boxes.bar.right - boxes.bar.left).toBe(340);
  expect(boxes.bar.top).toBe(boxes.main.top + 12);
  expect(boxes.bar.bottom).toBeLessThan(boxes.main.bottom);
  // Top to bottom: the menu, the bet, the start control, the status under it,
  // and the balance at the column's foot.
  const tops = await page.evaluate(() =>
    [
      ".se-menu-button",
      ".se-bet-slot",
      ".se-start",
      ".se-status-slot",
      ".se-balance",
    ].map(selector =>
      Math.round(
        document.querySelector(selector)?.getBoundingClientRect().top ?? -1,
      ),
    ),
  );
  expect(tops).toEqual(tops.toSorted((a, b) => a - b));
  expect(new Set(tops).size).toBe(5);
  // The stage takes the rest, at the whole height, and the frame fills it.
  expect(boxes.stage.left).toBe(boxes.bar.right + 12);
  expect(boxes.stage.right).toBe(boxes.main.right);
  expect(boxes.stage.top).toBe(boxes.main.top);
  expect(boxes.stage.bottom).toBe(boxes.main.bottom);
  expect(boxes.game.top).toBe(boxes.stage.top);
  expect(boxes.game.bottom).toBe(boxes.stage.bottom);
  expect(boxes.game.right).toBe(boxes.stage.right);
  // The bar covers no part of the game: its band is 0.
  const game = page.frames().find(frame => frame !== page.mainFrame());
  if (game === undefined) throw new Error("no game frame");
  await expect.poll(async () => await game.evaluate(insetOf)).toBe("0");
});

test.describe("vertical overlay", () => {
  test.use({ seedCaseName: "book-on-config" });

  test("floats with the ball selector, and stands beside the stage when too short", async ({
    page,
    context,
    fakePlayApi,
  }) => {
    await gameWithController(context, "vertical-overlay", {
      overlap: true,
      multiBet: { unit: "balls", counts: [1, 2, 3, 5, 8] },
    });
    await page.setViewportSize({ width: 1280, height: 900 });
    await launch(page, fakePlayApi);
    await expect(page.locator('.se-main[data-bar="float"]')).toHaveCount(1);
    const boxes = await answered(page);
    const game = page.frames().find(frame => frame !== page.mainFrame());
    if (game === undefined) throw new Error("no game frame");
    expect(boxes.game.left).toBe(boxes.main.left);
    expect(boxes.bar.left).toBeGreaterThan(boxes.game.left);
    expect(boxes.bar.right).toBeLessThan(boxes.game.right);
    expect(boxes.bar.bottom).toBeLessThan(boxes.game.bottom);
    expect(boxes.bar.top).toBeGreaterThan(boxes.game.top);
    await expect.poll(async () => await game.evaluate(insetOf)).toBe("0");
    await expect(page.getByRole("button", { name: "8 Balls" })).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 390 });
    await expect(page.locator('.se-main[data-bar="dock"]')).toHaveCount(1);
    await expect.poll(async () => await game.evaluate(insetOf)).toBe("0");
    const beside = await page.evaluate(boxesOf);
    expect(beside.game.left).toBeGreaterThanOrEqual(beside.bar.right);
  });
});

test("a page under 62rem: the name changes nothing, the bar is across the bottom", async ({
  page,
  context,
  fakePlayApi,
}) => {
  await gameWithController(context, "vertical");
  await page.setViewportSize({ width: 800, height: 900 });
  await launch(page, fakePlayApi);
  await expect(
    page.locator('.se-main[data-controller="vertical"]'),
  ).toHaveCount(1);
  const boxes = await answered(page);
  expect(boxes.main.right - boxes.main.left).toBeGreaterThan(760);
  // The stage is the page's whole width: no column beside it.
  expect(boxes.stage.left).toBe(boxes.main.left);
  expect(boxes.stage.right).toBe(boxes.main.right);
  // The bar is W-57's: over an `inset` game it floats from 40rem, across the
  // stage's bottom, inside its gaps.
  expect(boxes.docking).toBe("float");
  expect(boxes.bar.right - boxes.bar.left).toBeGreaterThan(700);
  expect(boxes.bar.top).toBeGreaterThan(boxes.main.top + 400);
});

test("a name the Wrapper does not know: the hello is taken and the bar stays under the game", async ({
  page,
  context,
  fakePlayApi,
}) => {
  await gameWithController(context, "side-2");
  await page.setViewportSize({ width: 1280, height: 720 });
  await launch(page, fakePlayApi);
  const boxes = await answered(page);
  expect(boxes.controller).toBeUndefined();
  expect(boxes.docking).toBe("float");
  expect(boxes.bar.right - boxes.bar.left).toBeGreaterThan(1000);
  expect(boxes.stage.left).toBe(boxes.main.left);
});

test("the split controller reserves a bottom band and reflows to the default bar", async ({
  page,
  context,
  fakePlayApi,
}) => {
  await gameWithController(context, "split");
  await page.setViewportSize({ width: 1280, height: 720 });
  await launch(page, fakePlayApi);
  const boxes = await answered(page);
  expect(boxes.controller).toBe("split");
  expect(boxes.docking).toBe("float");
  expect(boxes.game.left).toBe(boxes.main.left);
  expect(boxes.game.right).toBe(boxes.main.right);
  const game = page.frames().find(frame => frame !== page.mainFrame());
  if (game === undefined) throw new Error("no game frame");
  await expect
    .poll(async () => Number(await game.evaluate(insetOf)))
    .toBe(boxes.stage.bottom - boxes.bar.top);

  const menu = page.locator(".se-menu-button");
  const start = page.locator(".se-start");
  const bet = page.getByRole("spinbutton", { name: "Bet" });
  const [left, primary, stake] = await Promise.all([
    menu.boundingBox(),
    start.boundingBox(),
    bet.boundingBox(),
  ]);
  if (left === null || primary === null || stake === null) {
    throw new Error("missing split controls");
  }
  expect(primary.x - left.x).toBeGreaterThan(600);
  // The disc: as wide as it is tall, its spin mark shown, its label its name.
  expect(Math.abs(primary.width - primary.height)).toBeLessThan(1);
  await expect(start.locator(".se-glyph--spin")).toBeVisible();
  await expect(start).toHaveAccessibleName(/Play|Place bet/u);
  expect(stake.y).toBeGreaterThanOrEqual(primary.y + primary.height);

  await bet.focus();
  await page.setViewportSize({ width: 768, height: 720 });
  await expect(bet).toBeFocused();
  // The bar reflows after the resize into the default bar's pills: wait for
  // them, then the start control is a pill inside the bar, lower than the
  // disc, rather than read once mid-render.
  await expect(page.locator(".se-bar")).toHaveAttribute("data-pills", "");
  await expect
    .poll(async () => (await start.boundingBox())?.height ?? Infinity)
    .toBeLessThan(primary.height);
  const [bar, narrow] = await Promise.all([
    page.locator(".se-bar").boundingBox(),
    start.boundingBox(),
  ]);
  if (bar === null || narrow === null) throw new Error("missing default bar");
  expect(narrow.x).toBeGreaterThanOrEqual(bar.x);
  expect(narrow.x + narrow.width).toBeLessThanOrEqual(bar.x + bar.width + 0.5);
  expect(narrow.y + narrow.height).toBeLessThanOrEqual(
    bar.y + bar.height + 0.5,
  );
});

test("the split controller's alert stands at the bar's bottom, between the ledger and the disc", async ({
  page,
  context,
  fakePlayApi,
}) => {
  await gameWithController(context, "split");
  await page.setViewportSize({ width: 1280, height: 720 });
  await launch(page, fakePlayApi);
  await answered(page);
  fakePlayApi.answer("startRound", {
    kind: "problem",
    vector: "problem-insufficient-funds",
  });
  await page.locator(".se-start").click();
  const alert = page.locator(".se-alert");
  await expect(alert).toContainText("Add funds or lower your bet.");
  const [box, balance, disc, bar] = await Promise.all([
    alert.boundingBox(),
    page.locator(".se-balance").boundingBox(),
    page.locator(".se-start").boundingBox(),
    page.locator(".se-bar").boundingBox(),
  ]);
  if (box === null || balance === null || disc === null || bar === null) {
    throw new Error("missing split boxes");
  }
  expect(box.x).toBeGreaterThanOrEqual(balance.x + balance.width);
  expect(box.x + box.width).toBeLessThanOrEqual(disc.x);
  expect(box.y + box.height).toBeLessThanOrEqual(bar.y + bar.height + 0.5);
  expect(box.y + box.height).toBeGreaterThan(disc.y + disc.height);
});
