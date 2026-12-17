// T-96's browser row, the grant (W-104, W-107, W-108, W-110), in the real
// Wrapper against the fake Play API's player-seed engine:
// - granted: the reference game asks in its `hello`, naming its SDK; the
//   Wrapper answers `controls` with exactly `granted`, `toasts`, `mode`,
//   `unit`, `decimals`, and `sdk: { status: "ok" }`; once the game's SDK
//   acknowledges, the bar is hidden, the armed-stake chip shows the stake, and
//   the game is sent `money`, `autoplayPolicy`, `snapshot`, `layout` with
//   `insetBottom: 0`, and `rounds`, never `settings` or `sound`, and never a
//   balance; the player's press on the game's own Bet starts a round at the
//   armed stake. Firefox has no silent consumer: `granted: false` (W-104);
// - in two phases (the test game, harness/hud-play.ts): until its
//   `controlsAck` the bar stays and a `start` is answered `not_granted`; the
//   ack hides the bar and `money` comes first; with no ack within 5 s on the
//   page's clock the game plays ungranted, and a late ack is answered
//   `granted: false` once;
// - a redeem answer without `controls`: `granted: false`, the game draws no
//   HUD. The SDK version gate is t96-version-gate.spec.ts's.

import {
  answers,
  GRANTED_GAME,
  keysOf,
  ofType,
  recordMessages,
  serveHudGame,
  toGame,
} from "./harness/hud-play.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { gameFrame } from "./harness/round-play.ts";
import { launch, servedFor, TEXT } from "./harness/wrapper-page.ts";

const SCHEMA = "se.controller/1";
const NO_GRANT = "Firefox has no silent consumer: never granted (W-104)";
const HUD = "main[data-hud]";

test.beforeEach(async ({ context }) => {
  await recordMessages(context);
});

test.describe("T-96: the grant", () => {
  test("the reference game is granted, sent its money and no balance, and bets from its own HUD", async ({
    page,
    fakePlayApi,
    browserName,
  }) => {
    fakePlayApi.redeemGranting(true);
    await launch(page, fakePlayApi);
    const bet = gameFrame(page).getByRole("button", {
      name: "Bet",
      exact: true,
    });
    if (browserName === "firefox") {
      await expect
        .poll(async () => ofType(await toGame(page), "controls"))
        .toEqual([
          {
            schema: SCHEMA,
            type: "controls",
            granted: false,
            sdk: { status: "ok" },
          },
        ]);
      await expect(
        page.getByRole("button", { name: TEXT.placeBet }),
      ).toBeVisible();
      await expect(bet).toBeHidden();
      await expect(page.locator(HUD)).toHaveCount(0);
      return;
    }
    await expect(page.locator(HUD)).toHaveCount(1);
    await expect(
      page.getByRole("button", { name: TEXT.placeBet }),
    ).toBeHidden();
    await expect(bet).toBeVisible();
    const sent = await toGame(page);
    expect(sent[0]).toEqual({
      schema: SCHEMA,
      type: "controls",
      granted: true,
      toasts: "wrapper",
      mode: "real",
      unit: "USD",
      decimals: 6,
      sdk: { status: "ok" },
    });
    expect(sent.slice(0, 6).map(message => message.type)).toEqual([
      "controls",
      "money",
      "autoplayPolicy",
      "snapshot",
      "layout",
      "rounds",
    ]);
    expect(ofType(sent, "layout")).toEqual([
      { schema: SCHEMA, type: "layout", insetBottom: 0 },
    ]);
    const [money] = ofType(sent, "money");
    const armed = (money?.["armed"] ?? {}) as {
      value?: string;
      formatted?: string;
    };
    await expect(page.locator(".se-stake-chip")).toContainText(
      armed.formatted ?? "none",
    );

    await bet.click();
    await expect
      .poll(async () => Object.values(answers(await toGame(page))))
      .toEqual(["ok"]);
    const [start] = servedFor(fakePlayApi, "startRound");
    expect(start?.body).toMatchObject({ bet: { value: armed.value } });
    const all = await toGame(page);
    expect(all.map(message => message.type)).not.toContain("settings");
    expect(all.map(message => message.type)).not.toContain("sound");
    expect(keysOf(all)).not.toContain("balance");
  });

  test("a redeem answer without the grant: granted false, and the bar plays the game", async ({
    page,
    fakePlayApi,
  }) => {
    await launch(page, fakePlayApi);
    await expect(
      page.getByRole("button", { name: TEXT.placeBet }),
    ).toBeVisible();
    await expect
      .poll(async () => ofType(await toGame(page), "controls"))
      .toEqual([
        {
          schema: SCHEMA,
          type: "controls",
          granted: false,
          sdk: { status: "ok" },
        },
      ]);
    await expect(
      gameFrame(page).getByRole("button", { name: "Bet", exact: true }),
    ).toBeHidden();
    await expect(page.locator(HUD)).toHaveCount(0);
  });

  test.describe("in two phases", () => {
    test.beforeEach(({ browserName }) => {
      test.skip(browserName === "firefox", NO_GRANT);
    });

    test("the bar stays until the game's controlsAck; a start before it is not granted", async ({
      context,
      page,
      fakePlayApi,
    }) => {
      const cue = await serveHudGame(context, {
        ...GRANTED_GAME,
        ack: "cue",
        cue: true,
      });
      fakePlayApi.redeemGranting(true);
      await launch(page, fakePlayApi);
      await expect
        .poll(async () => (await toGame(page)).map(message => message.type))
        .toEqual(["controls"]);
      // Granted, not yet in effect: a start is refused by its envelope alone.
      cue.value = "start";
      await expect
        .poll(async () => answers(await toGame(page))["start-1"])
        .toBe("not_granted");
      cue.value = "idle";
      // A poll of the cue may still be on its way.
      await page.waitForTimeout(200);
      await expect(
        page.getByRole("button", { name: TEXT.placeBet }),
      ).toBeVisible();
      await expect(page.locator(HUD)).toHaveCount(0);
      expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);
      const refused = (await toGame(page)).length;

      cue.value = "ack";
      await expect(page.locator(HUD)).toHaveCount(1);
      cue.value = "idle";
      await expect(
        page.getByRole("button", { name: TEXT.placeBet }),
      ).toBeHidden();
      const sent = await toGame(page);
      // Before the ack, nothing but the answers to its starts.
      expect(
        sent.slice(1, refused).every(message => message.type === "reject"),
      ).toBe(true);
      expect(sent[refused]?.type).toBe("money");
    });

    test("with no ack within 5 s the game plays ungranted, and a late ack is answered granted false once", async ({
      context,
      page,
      fakePlayApi,
    }) => {
      const cue = await serveHudGame(context, {
        ...GRANTED_GAME,
        ack: "cue",
        cue: true,
      });
      fakePlayApi.redeemGranting(true);
      await launch(page, fakePlayApi);
      await expect
        .poll(async () => (await toGame(page)).map(message => message.type))
        .toEqual(["controls"]);
      await page.clock.runFor(5000);
      await expect
        .poll(async () => ofType(await toGame(page), "snapshot").length)
        .toBeGreaterThan(0);
      // Acks every 50 ms: the first is answered, every later one ignored.
      cue.value = "ack";
      await expect
        .poll(async () => ofType(await toGame(page), "controls").length)
        .toBe(2);
      await page.waitForTimeout(300);
      cue.value = "idle";
      const controls = ofType(await toGame(page), "controls");
      expect(controls[1]).toEqual({
        schema: SCHEMA,
        type: "controls",
        granted: false,
        sdk: { status: "ok" },
      });
      expect(controls).toHaveLength(2);
      expect(ofType(await toGame(page), "money")).toEqual([]);
      await expect(
        page.getByRole("button", { name: TEXT.placeBet }),
      ).toBeVisible();
      await expect(page.locator(HUD)).toHaveCount(0);
    });
  });
});
