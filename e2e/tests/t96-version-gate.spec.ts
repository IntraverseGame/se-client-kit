// T-96's browser row, the SDK version gate (W-110, ADR-026), in the real
// Wrapper against the fake Play API's player-seed engine: a `gameSdk` floor
// above the game's SDK version blocks it. The test game (harness/hud-play.ts)
// says its `hello`, naming the SDK at 1.0.0, only after the player started a
// round from the bar. The Wrapper answers `controls` with `granted: false` and
// `sdk: { status: "blocked" }`, sends nothing more, and ignores every later
// message from the frame; its cover "This game needs an update." stands over
// the inert frame. The round is open at step 0, where the Snapshot contract
// allows no cash-out (`cashOutValue` never at step 0), so the cover says the
// round ends by its rules and the menu offers no "Cash out". A round past
// step 0 needs a pick, which no game makes before its `hello`: the cover's
// cash-out case is the Wrapper's unit tests'.

import { serveEnvironmentConfig } from "./harness/environment-config.ts";
import {
  GRANTED_GAME,
  recordMessages,
  serveHudGame,
  toGame,
} from "./harness/hud-play.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { stepsShape } from "./harness/player-seed-steps.ts";
import { advanceUntil } from "./harness/round-play.ts";
import {
  coverHeading,
  isPlayable,
  launch,
  servedFor,
  TEXT,
} from "./harness/wrapper-page.ts";

const SCHEMA = "se.controller/1";
const SDK_NAME = "@intraverse/se-client-game-sdk-ts";

test.describe("T-96: the SDK version gate", () => {
  test("the SDK version gate: a blocked SDK gets the update cover over its open round, and nothing more", async ({
    context,
    page,
    fakePlayApi,
    engine,
    round,
    playApiBaseUrl,
  }) => {
    await recordMessages(context);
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
    // The game is slow to say hello: the player bets from the bar meanwhile.
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await advanceUntil(page, () => isPlayable(page));
    cue.value = "hello";

    await expect(coverHeading(page)).toHaveText("This game needs an update.");
    const cover = page.locator('.se-overlay[data-form="cover"]');
    await expect(cover).toContainText(
      "Its provider has to update it before it can be played here.",
    );
    await expect(cover).toContainText(
      "Your round is still open. It ends by its rules, and its result reaches your balance.",
    );
    await expect(page.locator("iframe[inert]")).toHaveCount(1);
    // Later messages from the frame are ignored: its starts get no answer.
    cue.value = "start";
    await page.waitForTimeout(300);
    cue.value = "idle";
    expect(await toGame(page)).toEqual([
      {
        schema: SCHEMA,
        type: "controls",
        granted: false,
        sdk: { status: "blocked" },
      },
    ]);
    await page.getByRole("button", { name: TEXT.menu }).click();
    await expect(page.locator(".se-menu")).not.toContainText(TEXT.cashOut);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
  });
});
