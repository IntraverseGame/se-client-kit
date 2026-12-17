// T-96's browser row, the Wrapper's own touch presses while a game is granted
// (W-106, decision 122, S8): on touch the Wrapper consumes its own press at
// `click`, so the press still carries the activation its own handlers need.
// In a touch context, with the reference game granted and a book round over,
// a tap on "Copy round ID" in the band's receipt reaches `navigator.clipboard.writeText` with the round's
// id and the activation live, and a tap on the consent dialog's "Open the
// signing window" reaches `window.open` with the signing page's address and
// the activation live (at idle: a book game offers no wallet link; and as on a
// touch laptop, the only touch device W-64 offers it on, since a Playwright
// touch context reports no fine pointer and no hover). Neither is the
// platform's: init scripts in the
// Wrapper's page record each call (the text or the address, and
// `navigator.userActivation.isActive` at the call) and answer as a success
// (the clipboard) or a blocked window (`null`), so no window opens and the
// system clipboard is untouched. Each measured tap comes more than the
// activation window (about 5 s) after the last Playwright call, whose own user
// gesture would otherwise still be live. Every touch engine with a silent
// consumer (consumer-probe.ts); the macOS WebKit job is the one S8 names.

import type { Locator, Page } from "@playwright/test";

import { noGrant, silentConsumer } from "./harness/consumer-probe.ts";
import { serveEnvironmentConfig } from "./harness/environment-config.ts";
import { SIGNER_ORIGIN } from "./harness/origins.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { freshBytes, seedCase } from "./harness/player-seed-round.ts";
import { advanceUntil, gameFrame } from "./harness/round-play.ts";
import { launch, TEXT } from "./harness/wrapper-page.ts";

/** Past the engines' activation window: no earlier gesture is still live. */
const PAST_ACTIVATION_MS = 5500;

type Call = { readonly what: string; readonly active: boolean };

/** A real tap at the centre of `target`, once no earlier gesture is live. */
const tapLater = async (page: Page, target: Locator): Promise<void> => {
  const box = await target.boundingBox();
  if (box === null) throw new Error("the target has no box");
  await page.waitForTimeout(PAST_ACTIVATION_MS);
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
};

/** Records each clipboard write and window opening in the Wrapper's page. */
const recordCalls = async (
  page: Page,
): Promise<() => Promise<readonly Call[]>> => {
  await page.addInitScript(() => {
    if (window.parent !== window) return;
    const calls: Call[] = [];
    Object.defineProperty(globalThis, "seT96Calls", { value: calls });
    const record = (what: string): void => {
      calls.push({ what, active: navigator.userActivation.isActive });
    };
    navigator.clipboard.writeText = text => {
      record(`copy ${text}`);
      return Promise.resolve();
    };
    globalThis.open = url => {
      record(`open ${String(url)}`);
      return null;
    };
  });
  return () =>
    page.evaluate(
      () => (globalThis as { seT96Calls?: Call[] }).seT96Calls ?? [],
    );
};

test.use({ hasTouch: true });

test.beforeEach(
  async ({
    context,
    playApiBaseUrl,
    round,
    fakePlayApi,
    browser,
    browserName,
  }) => {
    test.skip((await silentConsumer(browser)) === null, noGrant(browserName));
    await serveEnvironmentConfig(context, {
      ...seededConfig(playApiBaseUrl, round),
      signingPageOrigin: SIGNER_ORIGIN,
      acceptPendingNotices: true,
    });
    fakePlayApi.redeemGranting(true);
  },
);

test.describe("a book round over", () => {
  // The Bet's round ends by itself, so its receipt comes.
  test.use({
    seedCaseName: "book-on-config",
    freshDraws: { draws: [freshBytes(seedCase("book-on-config"))] },
  });

  test("a tap on Copy round ID copies the id with the activation live", async ({
    page,
    fakePlayApi,
    round,
  }) => {
    const calls = await recordCalls(page);
    await launch(page, fakePlayApi);
    await expect(page.locator("main[data-hud]")).toHaveCount(1);
    await gameFrame(page)
      .getByRole("button", { name: "Bet", exact: true })
      .tap();
    // The band's receipt chip opens the checks, with "Copy round ID".
    const receipt = page.getByRole("button", { name: /copy the round ID/u });
    await advanceUntil(page, () => receipt.isVisible());
    await receipt.tap();
    const copy = page.getByRole("button", {
      name: "Copy round ID",
      exact: true,
    });
    await expect(copy).toBeVisible();
    await tapLater(page, copy);
    expect(await calls()).toEqual([
      { what: `copy ${round.roundId}`, active: true },
    ]);
  });
});

test("at idle, a tap on Open the signing window opens it with the activation live", async ({
  page,
  fakePlayApi,
}) => {
  const calls = await recordCalls(page);
  // A touch laptop: W-64 offers the link only with a fine pointer that
  // hovers, which a Playwright touch context reports false; the two queries
  // answer as on such a device (a query matching everything, `all`).
  await page.addInitScript(() => {
    if (window.parent !== window) return;
    const real = window.matchMedia.bind(window);
    const desktop = new Set(["(pointer: fine)", "(hover: hover)"]);
    window.matchMedia = query => real(desktop.has(query) ? "all" : query);
  });
  await launch(page, fakePlayApi);
  await expect(page.locator("main[data-hud]")).toHaveCount(1);
  await page.getByRole("button", { name: TEXT.menu }).tap();
  await page.getByRole("button", { name: "Link a wallet" }).tap();
  const open = page.getByRole("button", { name: "Open the signing window" });
  await expect(open).toBeVisible();
  await tapLater(page, open);
  await expect
    .poll(calls)
    .toEqual([{ what: `open ${SIGNER_ORIGIN}/`, active: true }]);
});
