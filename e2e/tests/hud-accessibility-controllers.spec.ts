// T-14c (specs/wrapper.md): the HUD's accessibility over the Wrapper's two
// named controllers (W-104): `vertical`, a column at the left, and `split`,
// two groups at the ends of the bottom, each from 62rem; the game names one in
// its `hello` (harness/game-with-controller.ts). At 1280 by 800, at rest and
// with a result shown, each passes axe; every control is reached
// by the Tab key, in an order that reads, and is a 24 px target with a
// visible, unobscured focus ring; the bar neither clips nor scrolls under a
// reader's text spacing (WCAG 1.4.12); and under forced colours the controls
// keep a boundary and the Turbo switch its state. The vertical controller's
// Manual / Auto switch is audited too, in Manual and in Auto, in a session
// whose Snapshots state an autoplay policy.

import { auditAccessibility } from "./harness/accessibility.ts";
import { statingPolicy, vectorPolicy } from "./harness/autoplay-policy.ts";
import { scrollsSideways } from "./harness/bar-targets.ts";
import {
  clippedInBar,
  expectOrderReads,
  expectReachable,
  idle,
  switchLook,
  TEXT_SPACING,
  toResult,
  unboundedControls,
} from "./harness/controller-a11y.ts";
import { gameWithController } from "./harness/game-with-controller.ts";
import { serveListing } from "./harness/operator-page.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { TEXT } from "./harness/wrapper-page.ts";

const CONTROLLERS = ["vertical", "split"] as const;

test.beforeEach(async ({ context, playApiBaseUrl, round, engine: _engine }) => {
  await serveListing(context, seededConfig(playApiBaseUrl, round));
});

for (const controller of CONTROLLERS) {
  test.describe(`T-14c: the ${controller} controller's accessibility`, () => {
    test.beforeEach(async ({ context }) => {
      await gameWithController(context, controller);
    });

    test("at rest it passes axe, with Turbo on and with the menu open", async ({
      page,
      fakePlayApi,
    }) => {
      await idle(page, fakePlayApi, controller);
      expect(await auditAccessibility(page)).toEqual([]);
      expect(await scrollsSideways(page)).toBe(false);
      await page.getByRole("switch", { name: "Turbo", exact: true }).click();
      expect(await auditAccessibility(page)).toEqual([]);
      await page.getByRole("button", { name: TEXT.menu }).click();
      expect(await auditAccessibility(page)).toEqual([]);
    });

    test("a result passes axe", async ({
      page,
      fakePlayApi,
      engine,
      round,
    }) => {
      await idle(page, fakePlayApi, controller);
      await toResult(page, fakePlayApi, engine, round);
      expect(await auditAccessibility(page)).toEqual([]);
    });

    test("every control is reached by Tab, whole and ringed, at rest and with a result", async ({
      page,
      fakePlayApi,
      engine,
      round,
    }) => {
      await idle(page, fakePlayApi, controller);
      await expectReachable(page);
      await toResult(page, fakePlayApi, engine, round);
      await expectReachable(page);
    });

    test("the Tab order reads, at rest and with a result", async ({
      page,
      fakePlayApi,
      engine,
      round,
    }) => {
      await idle(page, fakePlayApi, controller);
      await expectOrderReads(page, controller);
      await toResult(page, fakePlayApi, engine, round);
      await expectOrderReads(page, controller);
    });

    test.describe("under a reader's text spacing (WCAG 1.4.12)", () => {
      // A reader's own stylesheet is not subject to the page's policy.
      test.use({ bypassCSP: true });

      test("the bar neither clips nor scrolls", async ({
        page,
        fakePlayApi,
      }) => {
        await idle(page, fakePlayApi, controller);
        await page.addStyleTag({ content: TEXT_SPACING });
        expect(await clippedInBar(page)).toEqual([]);
        expect(await scrollsSideways(page)).toBe(false);
        await expectReachable(page);
      });
    });

    test("under forced colours every control keeps a boundary", async ({
      page,
      fakePlayApi,
    }) => {
      await page.emulateMedia({ forcedColors: "active" });
      await idle(page, fakePlayApi, controller);
      await expect.poll(() => unboundedControls(page)).toEqual([]);
    });

    test("under forced colours the Turbo switch keeps its boundary and its state", async ({
      page,
      fakePlayApi,
    }) => {
      await page.emulateMedia({ forcedColors: "active" });
      await idle(page, fakePlayApi, controller);
      const turbo = page.getByRole("switch", { name: "Turbo", exact: true });
      const off = await switchLook(turbo);
      await turbo.click();
      await expect(turbo).toHaveAttribute("aria-checked", "true");
      expect(off.boundary).not.toBe("none");
      // Read once the thumb's slide (0.15 s) is over.
      await expect
        .poll(async () => (await switchLook(turbo)).state)
        .not.toBe(off.state);
    });
  });
}

test.describe("T-14c: the vertical controller's Manual / Auto switch", () => {
  test.use({ seedCaseName: "book-on-config" });

  test.beforeEach(async ({ context, engine }) => {
    await gameWithController(context, "vertical");
    engine.shapeSnapshots(
      statingPolicy({ ...vectorPolicy(), requireLossLimit: false }),
    );
  });

  test("in Manual and in Auto it passes axe, and its options are reached by Tab", async ({
    page,
    fakePlayApi,
  }) => {
    await idle(page, fakePlayApi, "vertical");
    const manual = page.getByRole("button", { name: "Manual", exact: true });
    const auto = page.getByRole("button", { name: "Auto", exact: true });
    await expect(manual).toHaveAttribute("aria-pressed", "true");
    expect(await auditAccessibility(page)).toEqual([]);
    await expectReachable(page);
    await auto.click();
    await expect(auto).toHaveAttribute("aria-pressed", "true");
    expect(await auditAccessibility(page)).toEqual([]);
    await expectReachable(page);
  });

  test("the Tab order reads with the switch, in Manual and in Auto", async ({
    page,
    fakePlayApi,
  }) => {
    await idle(page, fakePlayApi, "vertical");
    await expectOrderReads(page, "vertical");
    await page.getByRole("button", { name: "Auto", exact: true }).click();
    await expectOrderReads(page, "vertical");
  });
});
