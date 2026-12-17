// T-96's browser row, the grant (W-104, W-107, W-108, W-110), in the real
// Wrapper against the fake Play API's player-seed engine:
// - granted: the reference game asks in its `hello`, naming its SDK; the
//   Wrapper answers `controls` with exactly `granted`, `toasts`, `mode`,
//   `unit`, `decimals`, and `sdk: { status: "ok" }`; once the game's SDK
//   acknowledges, the bar is hidden, the armed-stake chip shows the stake, and
//   the game is sent `money`, `autoplayPolicy`, `snapshot`, `layout` with
//   the Wrapper's band height (`insetBottom` above 0, S7), and `rounds`, never
//   `settings` or `sound`, and never a balance; the player's press on the
//   game's own Bet starts a round at the armed stake. A build with no silent
//   consumer (detected: Firefox, Linux WebKit) gets `granted: false`, the bar
//   plays, and no bet is placed (W-104);
// - in two phases (the test game, harness/hud-play.ts): until its
//   `controlsAck` the bar stays and a `start` is answered `not_granted`; the
//   ack hides the bar and `money` comes first; with no ack within 5 s on the
//   page's clock the game plays ungranted, and a late ack withdraws the grant
//   (D6): nothing is sent back, the frame reloads, and its second `hello` is
//   answered `granted: false`;
// - a redeem answer without `controls`: `granted: false`, the game draws no
//   HUD. The SDK version gate is t96-version-gate.spec.ts's.

import { noGrant, silentConsumer } from "./harness/consumer-probe.ts";
import {
  answers,
  fromGame,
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
const HUD = "main[data-hud]";

test.beforeEach(async ({ context }) => {
  await recordMessages(context);
});

test.describe("T-96: the grant", () => {
  test("the reference game is granted, sent its money and no balance, and bets from its own HUD", async ({
    page,
    fakePlayApi,
    browser,
    browserName,
  }) => {
    fakePlayApi.redeemGranting(true);
    await launch(page, fakePlayApi);
    const bet = gameFrame(page).getByRole("button", {
      name: "Bet",
      exact: true,
    });
    if ((await silentConsumer(browser)) === null) {
      // The fallback, asserted: no grant, the bar plays the game, no bet.
      test.info().annotations.push({
        type: "fallback",
        description: noGrant(browserName),
      });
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
      expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);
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
    // The band the Wrapper keeps for the chip, menu, and receipt (S7).
    const [layout] = ofType(sent, "layout");
    expect(Object.keys(layout ?? {}).toSorted()).toEqual([
      "insetBottom",
      "schema",
      "type",
    ]);
    expect(layout?.["insetBottom"]).toBeGreaterThan(0);
    expect(Number.isInteger(layout?.["insetBottom"])).toBe(true);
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
    test.beforeEach(async ({ browser, browserName }) => {
      test.skip((await silentConsumer(browser)) === null, noGrant(browserName));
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

    test("with no ack within 5 s the game plays ungranted, and a late ack withdraws the grant: the frame reloads ungranted", async ({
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
      await expect(
        page.getByRole("button", { name: TEXT.placeBet }),
      ).toBeVisible();
      // A late ack (D6): nothing is sent back; the frame reloads, and its
      // second `hello` is answered with no grant. Later acks change nothing.
      cue.value = "ack";
      await expect
        .poll(async () => ofType(await fromGame(page), "hello").length)
        .toBe(2);
      await page.waitForTimeout(300);
      cue.value = "idle";
      const sent = await toGame(page);
      expect(ofType(sent, "controls")).toEqual([
        {
          schema: SCHEMA,
          type: "controls",
          granted: false,
          sdk: { status: "ok" },
        },
      ]);
      expect(ofType(sent, "money")).toEqual([]);
      await expect(
        page.getByRole("button", { name: TEXT.placeBet }),
      ).toBeVisible();
      await expect(page.locator(HUD)).toHaveCount(0);
    });
  });
});
