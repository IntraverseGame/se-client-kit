// T-96's browser row, check then consume (W-105 step 5, W-106) in the real
// Wrapper, its own `createDomActivation`, KitReviewer's finding 6:
// - one start per real press in the game's frame: a hostile test game
//   (harness/hud-play.ts) starts again from each press of its Bet 600 ms
//   after its first start is answered (while the first is in flight the frame
//   is inert, `not_now`; within 500 ms of it, `too_soon`: W-105's order). Five
//   presses 1.2 s apart give five starts, each passing every check and
//   reaching the Play API (answered "insufficient funds", so `failed`), and
//   five second starts answered `no_activation`. The consumer that cleared
//   each activation, read right after its call, is the one the build has
//   (detected, harness/consumer-probe.ts: the payment in Chromium, the share
//   in macOS WebKit; harness/hud-consumers.ts); a build with neither is never
//   granted (t96-grant.spec.ts);
// - the same with a stake above the balance: each first start is consumed,
//   then answered `insufficient` (W-105 step 6 comes after the consumption, so
//   a script with no press never learns the balance), and each second start
//   `no_activation`; no round is started;
// - an engine whose consumer consumes nothing (a stand-in, so the path runs in
//   all three projects): the reference game's first start fails the
//   self-check and the grant is withdrawn (D6): the start gets no answer,
//   the frame reloads, its second `hello` is answered `granted: false`, the
//   bar plays the game, and no bet is placed.
// The presses are raw mouse input at coordinates read before the first one
// (hud-play.ts says why).

import type { Page } from "@playwright/test";

import {
  noGrant,
  silentConsumer,
  type SilentConsumer,
} from "./harness/consumer-probe.ts";
import {
  consumeNothing,
  consumerCalls,
  watchConsumers,
} from "./harness/hud-consumers.ts";
import {
  answers,
  fromGame,
  centreOf,
  gameFrameOf,
  GRANTED_GAME,
  type HudGame,
  ofType,
  recordMessages,
  serveHudGame,
  toGame,
} from "./harness/hud-play.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { amountOf } from "./harness/player-seed-snapshot.ts";
import { gameFrame } from "./harness/round-play.ts";
import { launch, servedFor, TEXT } from "./harness/wrapper-page.ts";

const SCHEMA = "se.controller/1";
const PRESSES = 5;

/** The answers expected to starts 1 to `count`, by id. */
const expected = (
  count: number,
  answer: (at: number) => string,
): Readonly<Record<string, string>> =>
  Object.fromEntries(
    Array.from({ length: count }, (_, at) => [
      `start-${String(at + 1)}`,
      answer(at),
    ]),
  );

/** Launches the granted test game and presses its Bet `PRESSES` times. */
const pressFive = async (
  page: Page,
  game: HudGame,
  launchIt: () => Promise<void>,
  apartMs: number,
): Promise<void> => {
  await serveHudGame(page.context(), game);
  await launchIt();
  await expect(page.locator("main[data-hud]")).toHaveCount(1);
  const frame = await page.locator("iframe").boundingBox();
  const bet = await centreOf(await gameFrameOf(page), "#bet");
  const x = (frame?.x ?? 0) + bet.x;
  const y = (frame?.y ?? 0) + bet.y;
  for (let press = 0; press < PRESSES; press += 1) {
    // oxlint-disable-next-line no-await-in-loop -- real presses, in order
    await page.mouse.click(x, y);
    // oxlint-disable-next-line no-await-in-loop -- real presses, apart
    await page.waitForTimeout(apartMs);
  }
};

/** Each press cleared by the build's consumer, read right after it. */
const expectConsumed = async (
  page: Page,
  consumer: SilentConsumer,
): Promise<void> => {
  const cleared = (await consumerCalls(page)).filter(call =>
    call.endsWith("false"),
  );
  expect(cleared).toEqual(
    Array.from({ length: PRESSES }, () => `${consumer} false`),
  );
};

test.beforeEach(async ({ context, fakePlayApi }) => {
  await recordMessages(context);
  fakePlayApi.redeemGranting(true);
  fakePlayApi.answerEvery("startRound", {
    kind: "problem",
    vector: "problem-insufficient-funds",
  });
});

test.describe("T-96: check then consume", () => {
  test("five presses give five starts; a second start from the same press gets no_activation", async ({
    context,
    page,
    fakePlayApi,
    browser,
    browserName,
  }) => {
    const consumer = await silentConsumer(browser);
    test.skip(consumer === null, noGrant(browserName));
    if (consumer === null) return;
    await watchConsumers(context);
    await pressFive(
      page,
      { ...GRANTED_GAME, again: true },
      () => launch(page, fakePlayApi),
      1200,
    );
    await expect
      .poll(async () => answers(await toGame(page)))
      .toEqual(
        expected(PRESSES * 2, at =>
          at % 2 === 0 ? "failed" : "no_activation",
        ),
      );
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(PRESSES);
    await expectConsumed(page, consumer);
  });

  test("above the balance: each press is consumed, then insufficient; its second start no_activation", async ({
    context,
    page,
    fakePlayApi,
    engine,
    round,
    browser,
    browserName,
  }) => {
    const consumer = await silentConsumer(browser);
    test.skip(consumer === null, noGrant(browserName));
    if (consumer === null) return;
    // A balance below every stake on the ladder.
    engine.shapeSnapshots(document => {
      const bet = document["bet"] as Record<string, unknown>;
      bet["balance"] = amountOf("10000000", round.currency);
    });
    await watchConsumers(context);
    await pressFive(
      page,
      { ...GRANTED_GAME, again: true },
      () => launch(page, fakePlayApi),
      1200,
    );
    await expect
      .poll(async () => answers(await toGame(page)))
      .toEqual(
        expected(PRESSES * 2, at =>
          at % 2 === 0 ? "insufficient" : "no_activation",
        ),
      );
    await expectConsumed(page, consumer);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);
  });

  test("a consumer that consumes nothing: the first start withdraws the grant, the frame reloads ungranted under the bar, and no bet is placed", async ({
    context,
    page,
    fakePlayApi,
  }) => {
    await consumeNothing(context);
    await launch(page, fakePlayApi);
    await expect(page.locator("main[data-hud]")).toHaveCount(1);
    const bet = gameFrame(page).getByRole("button", {
      name: "Bet",
      exact: true,
    });
    await bet.click();

    // The withdrawal (D6): the start gets no answer, the frame reloads, and
    // its second `hello` is answered with no grant.
    await expect
      .poll(async () => (await fromGame(page)).map(message => message.type))
      .toEqual(["hello", "controlsAck", "start", "hello"]);
    await expect(
      page.getByRole("button", { name: TEXT.placeBet }),
    ).toBeVisible();
    await expect(page.locator("main[data-hud]")).toHaveCount(0);
    await expect(bet).toBeHidden();
    const sent = await toGame(page);
    expect(answers(sent)).toEqual({});
    expect(ofType(sent, "controls")).toEqual([
      {
        schema: SCHEMA,
        type: "controls",
        granted: false,
        sdk: { status: "ok" },
      },
    ]);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(0);
  });
});
