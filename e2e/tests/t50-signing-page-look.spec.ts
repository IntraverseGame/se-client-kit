// T-90, in a browser (specs/signing-page/the-look.md, SP-17 to SP-23), under
// the release's real headers: the header with and without script; the state
// fade and the spinner, and under reduced motion the spinner alone (decided by
// the human, 2026-12-11); no policy violation and no console error; no scroll
// at 480 by 720 with two wallets, none sideways at 240 wide, and every wallet
// reached by keyboard, ringed.

import type { BrowserContext, Page } from "@playwright/test";

import { expect, test } from "./harness/fixtures.ts";
import { FAKE_NOW, PAGES_ORIGIN, SIGNER_ORIGIN } from "./harness/origins.ts";
import { replayWallet } from "./harness/replay-wallet.ts";
import {
  openFromStandIn,
  sendFrom,
  vectorRequest,
} from "./harness/signer-opener.ts";
import { serveSigningPage, signerDocument } from "./harness/signing-page.ts";

const CHOOSE = "Link a wallet to your game session";
const CONFIRM = "Confirm in your wallet…";
const WALLET = "Replay Wallet";
const SECOND = "A second wallet with a rather long announced name";
const HEADER = [
  "SuperEngine",
  "A SuperEngine page, separate from the game's site",
];

const heading = (page: Page) => page.getByRole("heading", { level: 1 });

/** Every console error, policy violations among them, in any page. */
const FIREFOX_BLOCKED_FAVICON = `(img-src) at ${SIGNER_ORIGIN}/favicon.ico `;

const consoleErrors = (context: BrowserContext): readonly string[] => {
  const errors: string[] = [];
  context.on("console", message => {
    if (message.type() !== "error") return;
    if (message.text().includes(FIREFOX_BLOCKED_FAVICON)) return;
    errors.push(message.text());
  });
  context.on("weberror", error => errors.push(error.error().message));
  return errors;
};

/** The window asked by a stand-in Wrapper, at "waiting for the game". */
const opened = async (page: Page, context: BrowserContext): Promise<Page> => {
  await context.clock.install({ time: FAKE_NOW });
  await serveSigningPage(context, {
    document: signerDocument({ wrapperOrigins: [PAGES_ORIGIN] }),
  });
  await replayWallet(context, "signature");
  const signing = await openFromStandIn(page);
  await expect(heading(signing)).toBeVisible();
  return signing;
};

const toWalletList = async (
  page: Page,
  context: BrowserContext,
  signing: Page,
): Promise<void> => {
  await sendFrom(page, vectorRequest());
  await expect
    .poll(async () => {
      await context.clock.runFor(500);
      return heading(signing).textContent();
    })
    .toBe(CHOOSE);
};

/** The computed animation names of `main` and of every spinner. */
const motionOf = (signing: Page) =>
  signing.evaluate(() => {
    const main = document.querySelector("main");
    return {
      main: main === null ? null : getComputedStyle(main).animationName,
      spinners: [...document.querySelectorAll(".sp-spinner")].map(
        spinner => getComputedStyle(spinner).animationName,
      ),
    };
  });

/** The names of the animations running on the signing page. */
const runningOf = (signing: Page) =>
  signing.evaluate(() =>
    document
      .getAnimations()
      .map(animation => String(Reflect.get(animation, "animationName"))),
  );

const sidewaysAndDown = (signing: Page) =>
  signing.evaluate(() => {
    const root = document.documentElement;
    return {
      sideways: root.scrollWidth - root.clientWidth,
      down: root.scrollHeight - root.clientHeight,
    };
  });

test.describe("T-90: the signing page's look", () => {
  test("fades each state in and turns its spinners, with no console error", async ({
    page,
    context,
  }) => {
    const errors = consoleErrors(context);
    const signing = await opened(page, context);
    expect(await signing.locator("header p").allInnerTexts()).toEqual(HEADER);
    expect(await motionOf(signing)).toEqual({
      main: "sp-fade",
      spinners: ["sp-spin"],
    });
    await toWalletList(page, context, signing);
    expect(await motionOf(signing)).toEqual({ main: "sp-fade", spinners: [] });
    await signing.getByRole("button", { name: WALLET, exact: true }).click();
    await expect(signing.getByText(CONFIRM)).toBeVisible();
    expect(await motionOf(signing)).toEqual({
      main: "none",
      spinners: ["sp-spin", "sp-spin"],
    });
    expect(errors).toEqual([]);
  });

  test("at 480 by 720 does not scroll; at 240 wide scrolls down only, every wallet ringed by keyboard", async ({
    page,
    context,
  }) => {
    const signing = await opened(page, context);
    await signing.setViewportSize({ width: 480, height: 720 });
    await toWalletList(page, context, signing);
    await signing.evaluate(name => {
      globalThis.dispatchEvent(
        new CustomEvent("eip6963:announceProvider", {
          detail: {
            info: { uuid: "second", name },
            provider: { request: () => Promise.resolve(null) },
          },
        }),
      );
    }, SECOND);
    await expect(signing.getByRole("button")).toHaveCount(2);
    expect(await sidewaysAndDown(signing)).toEqual({ sideways: 0, down: 0 });
    await signing.setViewportSize({ width: 240, height: 341 });
    expect((await sidewaysAndDown(signing)).sideways).toBe(0);
    for (const name of [WALLET, SECOND]) {
      const row = signing.getByRole("button", { name, exact: true });
      // oxlint-disable-next-line no-await-in-loop -- one key press at a time
      await signing.keyboard.press("Tab");
      // oxlint-disable-next-line no-await-in-loop -- one key press at a time
      await expect(row).toBeFocused();
      // oxlint-disable-next-line no-await-in-loop -- one key press at a time
      await expect(row).toBeInViewport();
      // oxlint-disable-next-line no-await-in-loop -- one key press at a time
      await expect(row).toHaveCSS("outline-width", "3px");
    }
  });

  test.describe("under reduced motion", () => {
    test.use({ contextOptions: { reducedMotion: "reduce" } });

    test("shows each state at once, its spinners turning", async ({
      page,
      context,
    }) => {
      const signing = await opened(page, context);
      expect(await motionOf(signing)).toEqual({
        main: "none",
        spinners: ["sp-spin"],
      });
      await toWalletList(page, context, signing);
      await signing.getByRole("button", { name: WALLET, exact: true }).click();
      await expect(signing.getByText(CONFIRM)).toBeVisible();
      expect(await motionOf(signing)).toEqual({
        main: "none",
        spinners: ["sp-spin", "sp-spin"],
      });
      // Only a spinner runs: no fade between states.
      expect(new Set(await runningOf(signing))).toEqual(new Set(["sp-spin"]));
    });
  });

  test.describe("without script", () => {
    test.use({ javaScriptEnabled: false });

    test("shows the header above the page", async ({ page, context }) => {
      await serveSigningPage(context);
      await page.goto(`${SIGNER_ORIGIN}/`);
      await expect(page.getByRole("banner")).toContainText("SuperEngine");
      await expect(page.getByRole("main")).toHaveText(
        "The signing page needs JavaScript to ask your wallet.",
      );
    });
  });
});
