// T-70's browser row (RFC-010, W-38, W-57): the reference game declares the
// `turbo` capability, so the Wrapper's bar shows the Turbo button beside the
// start control, which passes the accessibility audit; the game starts with
// turbo off (the first `settings`, right after its `hello`) and takes each
// press of the button. In a 320 by 640 box the button is a 44 px square icon:
// the bar keeps the height it had before the game's `hello`, and neither the
// start control (a large cash-out amount, or a book round with autoplay) nor
// the button overflows. Every browser project.

import type { Frame, Locator, Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import { embedWrapper, serveListing } from "./harness/operator-page.ts";
import { GAME_ORIGIN } from "./harness/origins.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import {
  FIRST_PICK,
  stakeShare,
  stepsShape,
} from "./harness/player-seed-steps.ts";
import { actionCheck, seededDocument } from "./harness/player-seed-ui.ts";
import { advanceUntil } from "./harness/round-play.ts";
import { TEXT, WRAPPER_PAGE } from "./harness/wrapper-page.ts";

/** The narrowest operator box (W-57). */
const NARROW = { width: 320, height: 640 } as const;

/** The game's frame inside the Wrapper's. */
const gameOf = (wrapper: Frame): Frame => {
  const [game] = wrapper.childFrames();
  if (game === undefined) throw new Error("no game frame");
  return game;
};

/** The turbo switch the game's page applied, and its transitions. */
const appliedOf = (): readonly string[] => [
  document.documentElement.dataset["turbo"] ?? "",
  document.documentElement.style.getPropertyValue("--rg-motion"),
];

/** Holds the game's page until the returned release: no `hello` before it. */
const holdGame = async (page: Page): Promise<() => void> => {
  const releases: (() => void)[] = [];
  const held = new Promise<void>(resolve => {
    releases.push(resolve);
  });
  await page.route(`${GAME_ORIGIN}/**`, async route => {
    await held;
    await route.fallback();
  });
  return () => {
    for (const release of releases) release();
  };
};

/** The bar's height, in CSS pixels. */
const barHeight = (frame: Frame): Promise<number> =>
  frame.locator(".se-bar").evaluate(bar => bar.getBoundingClientRect().height);

/** Whether `control`'s content fits its box, both ways. */
const fits = (control: Locator): Promise<boolean> =>
  control.evaluate(
    element =>
      element.scrollHeight <= element.clientHeight &&
      element.scrollWidth <= element.clientWidth,
  );

/** The Turbo button, shown, with its box at least 44 by 44. */
const shownTurbo = async (frame: Frame): Promise<Locator> => {
  const turbo = frame.getByRole("button", { name: "Turbo", exact: true });
  await expect(turbo).toBeVisible();
  const box = await turbo.boundingBox();
  expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  return turbo;
};

test.beforeEach(async ({ context, playApiBaseUrl, round, engine: _engine }) => {
  await serveListing(context, seededConfig(playApiBaseUrl, round));
});

test("the bar's Turbo button for a game that declared turbo, and the game takes each press", async ({
  page,
  fakePlayApi,
}) => {
  const frame = await embedWrapper(page, fakePlayApi.launchUrl(WRAPPER_PAGE));
  await expect(frame.locator(".se-status h1")).toHaveText(TEXT.idle);
  const game = gameOf(frame);
  // The first `settings`, right after the `hello`: turbo off.
  await expect.poll(() => game.evaluate(appliedOf)).toEqual(["false", "150ms"]);

  const turbo = frame.getByRole("button", { name: "Turbo", exact: true });
  await expect(turbo).toBeVisible();
  await expect(turbo).toHaveAttribute("aria-pressed", "false");
  const box = await turbo.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(await auditAccessibility(page)).toEqual([]);

  await turbo.click();
  await expect(turbo).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => game.evaluate(appliedOf)).toEqual(["true", "0ms"]);
  expect(await auditAccessibility(page)).toEqual([]);

  await turbo.click();
  await expect(turbo).toHaveAttribute("aria-pressed", "false");
  await expect.poll(() => game.evaluate(appliedOf)).toEqual(["false", "150ms"]);
});

test("in a 320 by 640 box, the Turbo square beside a large cash-out amount: the bar keeps its height and nothing overflows", async ({
  page,
  fakePlayApi,
  engine,
  round,
}) => {
  engine.shapeSnapshots(stepsShape(round, { picks: [] }));
  const quote = stakeShare(round, 1455);
  const release = await holdGame(page);
  const frame = await embedWrapper(page, fakePlayApi.launchUrl(WRAPPER_PAGE), {
    box: NARROW,
  });
  const heading = frame.locator(".se-status h1");
  await expect(heading).toHaveText(TEXT.idle);
  const before = await barHeight(frame);
  release();
  await shownTurbo(frame);
  expect(await barHeight(frame)).toBe(before);

  await frame.getByRole("button", { name: TEXT.placeBet }).click();
  const game = frame.locator("iframe:not([inert])");
  await advanceUntil(page, () => game.isVisible());
  await expect(heading).toHaveText(TEXT.active);
  fakePlayApi.answer("continueRound", {
    kind: "snapshot-document",
    expect: actionCheck(round),
    document: seededDocument(
      round,
      "active",
      engine.version() + 1,
      document => {
        stepsShape(round, { picks: [FIRST_PICK], quote: 1455 })(
          document,
          "active",
        );
      },
    ),
  });
  const tile = frame
    .frameLocator("iframe")
    .getByRole("group", { name: "Row 1" })
    .getByRole("button", { name: "Tile 3" });
  await expect(tile).toHaveAttribute("aria-disabled", "false");
  await tile.click();

  const cashOut = frame.getByRole("button", { name: TEXT.cashOut });
  await expect(cashOut).toHaveText(
    `${TEXT.cashOut} ${String(quote["formatted"])}`,
  );
  const turbo = await shownTurbo(frame);
  expect(await barHeight(frame)).toBe(before);
  expect(await fits(cashOut)).toBe(true);
  expect(await fits(turbo)).toBe(true);
});

test.describe("a book round with autoplay", () => {
  test.use({ seedCaseName: "book-on-config" });

  test("in a 320 by 640 box, the Turbo square beside the start control at idle: the bar keeps its height and nothing overflows", async ({
    context,
    page,
    fakePlayApi,
    playApiBaseUrl,
    round,
  }) => {
    // The round's configuration, with autoplay turned on (a later route wins).
    await serveListing(context, {
      ...seededConfig(playApiBaseUrl, round),
      autoplay: { counts: [2, 5], minIntervalMs: 2000 },
    });
    const release = await holdGame(page);
    const frame = await embedWrapper(
      page,
      fakePlayApi.launchUrl(WRAPPER_PAGE),
      { box: NARROW },
    );
    await expect(frame.locator(".se-status h1")).toHaveText(TEXT.idle);
    await expect(
      frame.getByRole("button", { name: "Autoplay", exact: true }),
    ).toBeVisible();
    const before = await barHeight(frame);
    release();

    const turbo = await shownTurbo(frame);
    expect(await barHeight(frame)).toBe(before);
    expect(await fits(frame.locator(".se-start"))).toBe(true);
    expect(await fits(turbo)).toBe(true);
  });
});
