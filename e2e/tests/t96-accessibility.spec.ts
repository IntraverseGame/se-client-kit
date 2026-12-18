// T-96's accessibility row, the part of `pnpm check:a11y` that covers the
// screens the Wrapper draws for a game granted the HUD (W-104, W-106, W-108,
// W-110, W-111), each audited by axe at the wide and the narrow widths:
// - the armed-stake chip and the menu button, then the open menu with the
//   balance a granted game is never sent (W-108);
// - the confirm of a raised stake over the inert frame, the focus on Cancel
//   (W-106): the reference game arms the highest stake of a $25, $50, $100
//   ladder whose baseline is $50, and presses its Bet;
// - the autoplay dialog a granted game's `autoplay` asks for (W-111), opened by
//   a real press on the test game's Autoplay (harness/hud-play.ts), on a steps
//   round whose Snapshots state the operator's policy;
// - the SDK version gate's cover (W-110), "This game needs an update.", over a
//   round the player started from the bar, and the menu open over it.
// A build with no silent consumer (detected: Firefox, Linux WebKit) is never
// granted (W-104): there only the gate's cover, which needs no grant, is
// audited.

import { auditAccessibility } from "./harness/accessibility.ts";
import { statingPolicy, vectorPolicy } from "./harness/autoplay-policy.ts";
import { noGrant, silentConsumer } from "./harness/consumer-probe.ts";
import { serveEnvironmentConfig } from "./harness/environment-config.ts";
import {
  centreOf,
  gameFrameOf,
  GRANTED_GAME,
  recordMessages,
  serveHudGame,
} from "./harness/hud-play.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { amountOf } from "./harness/player-seed-snapshot.ts";
import { stepsShape } from "./harness/player-seed-steps.ts";
import { advanceUntil, gameFrame } from "./harness/round-play.ts";
import {
  coverHeading,
  isPlayable,
  launch,
  TEXT,
} from "./harness/wrapper-page.ts";

const NARROW = { width: 320, height: 640 } as const;
const SDK_NAME = "@intraverse/se-client-game-sdk-ts";

/** Waits until every finite animation of the page has ended (W-95). */
const arrived = (
  page: Parameters<typeof auditAccessibility>[0],
): Promise<unknown> =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter(one => one.effect?.getComputedTiming().endTime !== Infinity)
        .map(one => one.finished),
    ),
  );

/** No axe violation at the project's width, then at 320 CSS pixels. */
const passesAtBothWidths = async (
  page: Parameters<typeof auditAccessibility>[0],
): Promise<void> => {
  await arrived(page);
  expect(await auditAccessibility(page)).toEqual([]);
  const wide = page.viewportSize();
  await page.setViewportSize(NARROW);
  await arrived(page);
  expect(await auditAccessibility(page)).toEqual([]);
  if (wide !== null) await page.setViewportSize(wide);
};

test.beforeEach(async ({ context }) => {
  await recordMessages(context);
});

test.describe("T-96: the HUD screens pass axe", () => {
  test("the chip and the menu of a granted game", async ({
    context,
    page,
    fakePlayApi,
    browser,
    browserName,
  }) => {
    test.skip((await silentConsumer(browser)) === null, noGrant(browserName));
    await serveHudGame(context, GRANTED_GAME);
    fakePlayApi.redeemGranting(true);
    await launch(page, fakePlayApi);
    await expect(page.locator(".se-stake-chip")).toBeVisible();
    await passesAtBothWidths(page);
    await page.getByRole("button", { name: TEXT.menu }).click();
    await expect(page.locator(".se-hud-menu")).toContainText("Balance");
    await passesAtBothWidths(page);
  });

  test("the confirm of a raised stake", async ({
    page,
    fakePlayApi,
    engine,
    round,
    browser,
    browserName,
  }) => {
    test.skip((await silentConsumer(browser)) === null, noGrant(browserName));
    engine.shapeSnapshots(document => {
      const bet = document["bet"] as Record<string, unknown>;
      bet["suggestedBets"] = ["25000000", "50000000", "100000000"].map(value =>
        amountOf(value, round.currency),
      );
      bet["defaultBet"] = amountOf("50000000", round.currency);
    });
    fakePlayApi.redeemGranting(true);
    await launch(page, fakePlayApi);
    await expect(page.locator("main[data-hud]")).toHaveCount(1);
    const game = gameFrame(page);
    await game.getByLabel("Stake").selectOption("100000000");
    await game.getByRole("button", { name: "Bet", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveAccessibleName("Bet $100.00");
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    await passesAtBothWidths(page);
  });

  test("the autoplay dialog a granted game asks for", async ({
    context,
    page,
    playApiBaseUrl,
    fakePlayApi,
    engine,
    round,
    browser,
    browserName,
  }) => {
    test.skip((await silentConsumer(browser)) === null, noGrant(browserName));
    // Steps autoplay is the operator's to turn on (off by default).
    await serveEnvironmentConfig(context, {
      ...seededConfig(playApiBaseUrl, round),
      stepsAutoplay: true,
    });
    const policy = statingPolicy(vectorPolicy());
    engine.shapeSnapshots((document, stage) => {
      stepsShape(round, { picks: [] })(document, stage);
      policy(document);
    });
    await serveHudGame(context, GRANTED_GAME);
    fakePlayApi.redeemGranting(true);
    await launch(page, fakePlayApi);
    await expect(page.locator("main[data-hud]")).toHaveCount(1);
    // A real press: the request needs the Wrapper's activation (W-106).
    const autoplay = await centreOf(await gameFrameOf(page), "#autoplay");
    await page.mouse.click(autoplay.x, autoplay.y);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveAccessibleName("Autoplay");
    await expect(
      dialog.getByRole("button", { name: "Start autoplay" }),
    ).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
    await expect(page.locator("iframe[inert]")).toHaveCount(1);
    await passesAtBothWidths(page);
  });

  test("the SDK version gate's cover, and the menu over it", async ({
    context,
    page,
    fakePlayApi,
    engine,
    round,
    playApiBaseUrl,
  }) => {
    await serveEnvironmentConfig(context, {
      ...seededConfig(playApiBaseUrl, round),
      gameSdk: { [SDK_NAME]: { minimum: "99.0.0" } },
    });
    const cue = await serveHudGame(context, {
      ...GRANTED_GAME,
      controls: {
        toasts: "wrapper",
        sdk: { name: SDK_NAME, version: "1.0.0" },
      },
      cue: true,
      helloOnCue: true,
    });
    engine.shapeSnapshots(stepsShape(round, { picks: [] }));
    fakePlayApi.redeemGranting(true);
    await launch(page, fakePlayApi);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await advanceUntil(page, () => isPlayable(page));
    cue.value = "hello";
    await expect(coverHeading(page)).toHaveText("This game needs an update.");
    await passesAtBothWidths(page);
    await page.getByRole("button", { name: TEXT.menu }).click();
    await expect(page.locator(".se-menu")).toBeVisible();
    await passesAtBothWidths(page);
  });
});
