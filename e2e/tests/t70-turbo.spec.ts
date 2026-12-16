// T-70's browser row (RFC-010, W-38, W-57): the reference game declares the
// `turbo` capability, so the Wrapper's bar shows the Turbo button beside the
// start control, which passes the accessibility audit; the game starts with
// turbo off (the first `settings`, right after its `hello`) and takes each
// press of the button. In a 320 by 640 box the button is a 44 px square icon:
// the bar keeps the height it had before the game's `hello`, and neither the
// start control (a large cash-out amount, or a book round with autoplay) nor
// the button overflows. From 40rem to 50rem, with autoplay or without, the
// square comes out of the start control, so the start slot keeps its width;
// from 50rem the slot widens by the switch, so the start control keeps its
// own; the bar's controls stay inside it, and a start in flight keeps the
// control's label clear of its spinner; at 640 and 1040 a large cash-out
// amount stays inside the control, within its height at idle. Every browser
// project.

import type { Frame, Locator, Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import { statingPolicy } from "./harness/autoplay-policy.ts";
import { embedWrapper, serveListing } from "./harness/operator-page.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import {
  FIRST_PICK,
  stakeShare,
  stepsShape,
} from "./harness/player-seed-steps.ts";
import { actionCheck, seededDocument } from "./harness/player-seed-ui.ts";
import { advanceUntil, gameFrame } from "./harness/round-play.ts";
import {
  barHeight,
  fits,
  holdGame,
  insideBar,
  labelClearOfSpinner,
  labelHeight,
  shownTurbo,
  keptWidth,
} from "./harness/turbo-bar.ts";
import { launch, TEXT, WRAPPER_PAGE } from "./harness/wrapper-page.ts";

/** The narrowest operator box (W-57). */
const NARROW = { width: 320, height: 640 } as const;

/**
 * The game's page applied `turbo`, and its transitions last `motion`. Read
 * through a locator, never `Frame.evaluate` in the game's frame: in Firefox an
 * evaluate there, followed by axe's audit of the frames, crashed the page.
 */
const expectApplied = async (
  page: Page,
  turbo: boolean,
  motion: string,
): Promise<void> => {
  const root = gameFrame(page).locator("html");
  await expect(root).toHaveAttribute("data-turbo", String(turbo));
  await expect(root).toHaveAttribute(
    "style",
    new RegExp(`--rg-motion:\\s*${motion}`, "u"),
  );
};

/**
 * From 40rem, in a `width` by 640 box (W-57): under 50rem the Turbo square
 * comes out of the start control, so the start slot keeps its width from before
 * the game's `hello`; from 50rem the slot widens by the switch, so the start
 * control keeps its own. The bar's content and every button in it stay inside
 * the bar, and neither the start control nor the button overflows. Returns the
 * Wrapper's frame.
 */
const fitsFrom40rem = async (
  page: Page,
  launchUrl: string,
  width: number,
  autoplay: boolean,
): Promise<Frame> => {
  const release = await holdGame(page);
  const frame = await embedWrapper(page, launchUrl, {
    box: { width, height: 640 },
  });
  await expect(frame.locator(".se-status h1")).toHaveText(TEXT.idle);
  const segment = frame.getByRole("button", { name: "Autoplay", exact: true });
  await expect(segment).toHaveCount(autoplay ? 1 : 0);
  const before = await keptWidth(frame, width);
  release();
  const turbo = await shownTurbo(frame);
  expect(await keptWidth(frame, width)).toBe(before);
  expect(await insideBar(frame)).toBe(true);
  expect(await fits(frame.locator(".se-start"))).toBe(true);
  expect(await fits(turbo)).toBe(true);
  return frame;
};

test.beforeEach(async ({ context, playApiBaseUrl, round, engine: _engine }) => {
  await serveListing(context, seededConfig(playApiBaseUrl, round));
});

/**
 * The bar's Turbo switch on the Wrapper's own page, not embedded: Firefox's
 * page crashed when axe finished an audit of the operator page, with the
 * Wrapper and the game nested in it as cross-origin frames.
 */
const ownPageTurbo = async (
  page: Page,
  fakePlayApi: Parameters<typeof launch>[1],
): Promise<Locator> => {
  await launch(page, fakePlayApi);
  const frame = page.mainFrame();
  await expect(frame.locator(".se-status h1")).toHaveText(TEXT.idle);
  const turbo = frame.getByRole("switch", { name: "Turbo", exact: true });
  await expect(turbo).toBeVisible();
  return turbo;
};

test("the bar's Turbo button for a game that declared turbo, and the game takes each press", async ({
  page,
  fakePlayApi,
}) => {
  // The switch shows after the game's `hello`, so its page loaded before a read.
  const turbo = await ownPageTurbo(page, fakePlayApi);
  // The first `settings`, right after the `hello`: turbo off.
  await expectApplied(page, false, "150ms");

  await turbo.click();
  await expect(turbo).toHaveAttribute("aria-checked", "true");
  await expectApplied(page, true, "0ms");

  await turbo.click();
  await expect(turbo).toHaveAttribute("aria-checked", "false");
  await expectApplied(page, false, "150ms");
});

test("the bar's Turbo button, off and on, passes the accessibility audit as a 44 px target", async ({
  page,
  fakePlayApi,
}) => {
  // Never reads the game's frame: in Firefox, axe's audit of the frames after
  // a read there crashed the page; the test above reads it, with no audit.
  const turbo = await ownPageTurbo(page, fakePlayApi);
  await expect(turbo).toHaveAttribute("aria-checked", "false");
  const box = await turbo.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(await auditAccessibility(page)).toEqual([]);

  await turbo.click();
  await expect(turbo).toHaveAttribute("aria-checked", "true");
  expect(await auditAccessibility(page)).toEqual([]);
});

// The cash-out's label wraps inside the narrower control from 40rem (W-57).
// Autoplay runs book rounds only (W-61), so no cash-out shows beside it.
for (const box of [
  NARROW,
  { width: 640, height: 640 },
  { width: 1040, height: 640 },
]) {
  test(`in a ${String(box.width)} by 640 box, the Turbo square beside a large cash-out amount: the bar keeps its height and nothing overflows`, async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.shapeSnapshots(stepsShape(round, { picks: [] }));
    const quote = stakeShare(round, 1455);
    const release = await holdGame(page);
    const frame = await embedWrapper(
      page,
      fakePlayApi.launchUrl(WRAPPER_PAGE),
      {
        box,
      },
    );
    const heading = frame.locator(".se-status h1");
    await expect(heading).toHaveText(TEXT.idle);
    const before = await barHeight(frame);
    release();
    await shownTurbo(frame);
    expect(await barHeight(frame)).toBe(before);
    const placeBet = frame.getByRole("button", { name: TEXT.placeBet });
    const startHeight = (await placeBet.boundingBox())?.height;

    await placeBet.click();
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
    // Its label wraps within the start control's height at idle: it never
    // grows the control, which only stretches to its row (the bar's height is
    // unchanged).
    expect(await labelHeight(cashOut)).toBeLessThanOrEqual(startHeight ?? 0);
    expect(await fits(cashOut)).toBe(true);
    expect(await fits(turbo)).toBe(true);
    expect(await insideBar(frame)).toBe(true);
  });
}

// 640 is a 1280 px screen at 200 % zoom, where the reference game's bar
// floats; 1040 is in the one-line bar's narrowest band (62rem to 70rem),
// where the switch is a square again.
for (const width of [640, 760, 1040]) {
  test(`in a ${String(width)} by 640 box, the Turbo square beside the start control at idle: the start slot or the start control keeps its width and the bar's controls stay inside it; a start in flight keeps its label clear of the spinner`, async ({
    page,
    fakePlayApi,
  }) => {
    const frame = await fitsFrom40rem(
      page,
      fakePlayApi.launchUrl(WRAPPER_PAGE),
      width,
      false,
    );
    fakePlayApi.answer("startRound", { kind: "hang" });
    await frame.getByRole("button", { name: TEXT.placeBet }).click();
    await expect(frame.locator('.se-start[aria-busy="true"]')).toHaveCount(1);
    expect(await frame.evaluate(labelClearOfSpinner)).toBe(true);
  });
}

test.describe("a book round with autoplay", () => {
  test.use({ seedCaseName: "book-on-config" });

  test("in a 320 by 640 box, the Turbo square beside the start control at idle: the bar keeps its height and nothing overflows", async ({
    page,
    fakePlayApi,
    engine,
  }) => {
    // The Snapshots state the operator's autoplay policy.
    engine.shapeSnapshots(
      statingPolicy({
        counts: [2, 5],
        minIntervalMs: 2000,
        requireLossLimit: false,
      }),
    );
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

  for (const width of [800, 1040]) {
    test(`in a ${String(width)} by 640 box, the Turbo switch beside the autoplay segment at idle: the start control keeps its width and the bar's controls stay inside it`, async ({
      page,
      fakePlayApi,
      engine,
    }) => {
      engine.shapeSnapshots(
        statingPolicy({
          counts: [2, 5],
          minIntervalMs: 2000,
          requireLossLimit: false,
        }),
      );
      await fitsFrom40rem(
        page,
        fakePlayApi.launchUrl(WRAPPER_PAGE),
        width,
        true,
      );
    });
  }
});
