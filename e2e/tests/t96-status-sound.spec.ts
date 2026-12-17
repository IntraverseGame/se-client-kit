// T-96's browser row, what the game is told of statuses and sound (W-107,
// W-108, W-57, RFC-012), in the real Wrapper:
// - a granted test game that draws the Wrapper's toasts itself (`toasts:
//   "game"`, harness/hud-play.ts) is sent `status` from the closed list only:
//   `none` at once; a bet the player starts in the game while the page is
//   offline shows the connection problem and the offline notice in the
//   Wrapper, and the game is never sent `offline` or `unconfirmed`;
// - an ungranted `sound` game connected through the game SDK with its Web
//   Audio context as the `audio` option (pages/sound-game.html): the
//   Wrapper's menu shows the Sound switch, sends `sound` with `on: true`, and
//   when the SDK reports the context still suspended (`sound { blocked:
//   true }`) the menu says sound is blocked; the switch's next `sound` clears
//   the notice, and switching it on again sends `on: true`.
//   Measured headless, all three engines: with no press in the game's frame
//   and no Playwright read before it, the context stays suspended at load, so
//   the first report can be trusted in each (in Firefox, a read's user
//   gesture in the Wrapper let it run). Once the switch was pressed off and
//   on, the context ran in all three, which a press in the Wrapper (with
//   `allow="autoplay"`) or Playwright's own user gesture may explain: not
//   pinned. Whether a press in
//   the frame lets it run is not measured (the frame of an ungranted game takes
//   no input at `idle`, W-58).

import { noGrant, silentConsumer } from "./harness/consumer-probe.ts";
import {
  fromGame,
  GRANTED_GAME,
  ofType,
  recordMessages,
  serveHudGame,
  serveSoundGame,
  toGame,
} from "./harness/hud-play.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { advanceUntil, gameFrame, shows } from "./harness/round-play.ts";
import { alertPanel, launch, TEXT } from "./harness/wrapper-page.ts";

const SCHEMA = "se.controller/1";
const BLOCKED = "Sound is blocked in this browser. Tap the game to hear it.";
const STATUSES = ["none", "preparing", "settling", "autoplay"];

test.beforeEach(async ({ context }) => {
  await recordMessages(context);
});

test.describe("T-96: statuses and sound", () => {
  test("a game drawing the toasts is sent statuses from the closed list, never offline", async ({
    context,
    page,
    fakePlayApi,
    network,
    browser,
    browserName,
  }) => {
    test.skip((await silentConsumer(browser)) === null, noGrant(browserName));
    await serveHudGame(context, {
      ...GRANTED_GAME,
      controls: { toasts: "game" },
    });
    fakePlayApi.redeemGranting(true);
    await launch(page, fakePlayApi);
    await expect(page.locator("main[data-hud]")).toHaveCount(1);
    await expect
      .poll(async () => ofType(await toGame(page), "status"))
      .toEqual([{ schema: SCHEMA, type: "status", status: "none" }]);

    await network.goOffline();
    await gameFrame(page).getByRole("button", { name: "Bet" }).click();
    // The bet's resends run on the page's clock until the call gives up.
    await advanceUntil(page, shows(alertPanel(page), TEXT.offline));
    await expect(alertPanel(page)).toContainText(TEXT.connection);
    await network.goOnline();
    await expect(alertPanel(page)).not.toContainText(TEXT.offline);
    const statuses = ofType(await toGame(page), "status").map(
      message => message["status"],
    );
    for (const status of statuses) expect(STATUSES).toContain(status);
  });

  test("the Sound switch, and the SDK's report that the audio stayed blocked", async ({
    context,
    page,
    fakePlayApi,
  }) => {
    await serveSoundGame(context);
    await launch(page, fakePlayApi);
    // No read until the SDK's check (500 ms) is done: Playwright's reads carry
    // a user gesture, which let Firefox run the frame's audio (measured).
    await page.waitForTimeout(1500);
    expect(ofType(await fromGame(page), "sound")).toEqual([
      { schema: SCHEMA, type: "sound", blocked: true },
    ]);
    expect(ofType(await toGame(page), "sound")).toEqual([
      { schema: SCHEMA, type: "sound", on: true },
    ]);

    await page.getByRole("button", { name: TEXT.menu }).click();
    const menu = page.locator(".se-menu");
    const sound = page.getByRole("switch", { name: "Sound" });
    await expect(sound).toHaveAttribute("aria-checked", "true");
    await expect(menu).toContainText(BLOCKED);

    // Off: the next `sound` clears the notice.
    await sound.click();
    await expect(sound).toHaveAttribute("aria-checked", "false");
    await expect(menu).not.toContainText(BLOCKED);
    await expect
      .poll(async () => ofType(await toGame(page), "sound").at(-1))
      .toEqual({ schema: SCHEMA, type: "sound", on: false });

    // On again. Whether the game's audio now runs is the engine's: headless,
    // after presses in the Wrapper, it ran in all three, so it is not pinned.
    await sound.click();
    await expect(sound).toHaveAttribute("aria-checked", "true");
    await expect
      .poll(async () => ofType(await toGame(page), "sound").at(-1))
      .toEqual({ schema: SCHEMA, type: "sound", on: true });
  });
});
