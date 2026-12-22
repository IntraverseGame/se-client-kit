// T-24 (W-50 to W-56, W-39, W-84 to W-88): a book round, in the Wrapper's
// release bundle against the fake Play API's player-seed engine, on the
// `book-on-config` round (player-seed-round.ts says why: a book game's
// Snapshots over the config round's commitment and receipts), played twice: once
// to `won`, once to `lost`. The session opens on the idle book Snapshot with its
// RTP line (`config.rtp`), the player starts a round, the bet is answered
// `starting` (the commitment, no result), the start's receipt closes the round
// to its ending in one step, with no status between but the bar's "Revealing"
// while the game reveals it (the reference game declares `reveal`, W-101).
// The reference game plays the draw back from its `playback` copy; the Wrapper
// shows the result, the
// payout as its `formatted` including zero (W-54), the round id, and the
// verify link (W-39); nothing is ever sent to `rounds:continue`,
// `rounds:cashOut`, or `rounds:cancel` (W-51); the result passes the
// accessibility audit. A bet answered 401 `SESSION_REVOKED` (the operator's
// wallet refused the session) ends the session with nothing more sent (W-42,
// W-44).

import type { Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import { gameWithController } from "./harness/game-with-controller.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import type { SeedCase } from "./harness/player-seed-round.ts";
import { snapshotAt } from "./harness/player-seed-snapshot.ts";
import { advanceUntil, shows, gameFrame } from "./harness/round-play.ts";
import { shownAmount } from "./harness/shown-amount.ts";
import {
  coverHeading,
  launch,
  openReceipt,
  resultPayout,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

type Json = Readonly<Record<string, unknown>>;

const isRecord = (value: unknown): value is Json =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const recordAt = (parent: Json, key: string): Json => {
  const value = parent[key];
  if (!isRecord(value)) throw new TypeError(`no ${key}`);
  return value;
};

/** "0.9600" as the Wrapper shows it (W-56): by string operations only. */
const rtpLine = (decimal: string): string => {
  const [whole = "", fraction = ""] = decimal.split(".");
  const percent = `${whole}${fraction.slice(0, 2)}`.replace(/^0+(?=\d)/u, "");
  return `Return to player: ${percent}.${fraction.slice(2)}%`;
};

/** What the test reads of the round's idle Snapshot and of one ending. */
/** The RTP line is small text in the bar's round line (W-56), not the menu's. */
const expectRtpInBar = async (page: Page, line: string): Promise<void> => {
  await expect(page.locator(".se-bar .se-rtp__text")).toHaveText(line);
  await expect(page.locator(".se-bar .se-rtp")).toBeVisible();
};

const rtpOf = (round: SeedCase): string => {
  const idle = snapshotAt(round, "idle", { version: 1 });
  const decimal = recordAt(recordAt(idle, "config"), "rtp")["decimal"];
  if (typeof decimal !== "string") throw new TypeError("no rtp decimal");
  return rtpLine(decimal);
};

const endingOf = (round: SeedCase, stage: "won" | "lost") => {
  const input = snapshotAt(round, stage, { version: 1 });
  const payout = recordAt(input, "payout");
  const draw = recordAt(recordAt(input, "config"), "draw");
  const events = draw["events"];
  if (!Array.isArray(events)) throw new TypeError("no events");
  return {
    stage,
    heading: stage === "won" ? TEXT.won : TEXT.lost,
    // A payout above 0 is led by "+" (W-31).
    payoutFormatted: `${BigInt(String(payout["value"])) > 0n ? "+" : ""}${shownAmount(payout)}`,
    drawIndex: Number(draw["index"]),
    eventTypes: events.map((event: unknown) =>
      isRecord(event)
        ? `${String(event["index"])}. ${String(event["type"])}`
        : "",
    ),
  };
};

/**
 * Records every text the status heading shows from now on, so the test can see
 * that nothing came between `starting` and the result.
 */
const recordHeadings = async (page: Page): Promise<void> => {
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seHeadings: string[] }).seHeadings = seen;
    const note = (): void => {
      const text = document.querySelector(".se-status h1")?.textContent ?? "";
      if (seen.at(-1) !== text) seen.push(text);
    };
    note();
    new MutationObserver(note).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
  });
};

const headingsSeen = (page: Page): Promise<readonly string[]> =>
  page.evaluate(
    () => (window as unknown as { seHeadings: string[] }).seHeadings,
  );

test.describe("T-24: a book round", () => {
  test.use({ seedCaseName: "book-on-config" });

  for (const stage of ["won", "lost"] as const) {
    test(`opens idle with its RTP, starts, and closes from starting to ${stage} in one step, played back by the game`, async ({
      page,
      fakePlayApi,
      engine,
      round,
    }) => {
      const ending = endingOf(round, stage);
      if (stage === "lost") engine.loseTheRound();

      await launch(page, fakePlayApi);
      await expect(statusHeading(page)).toHaveText(TEXT.idle);
      await expectRtpInBar(page, rtpOf(round));
      // The game frame shows at idle, inert (W-55, W-57, W-58).
      await expect(page.locator("iframe")).toBeVisible();
      await expect(page.locator("iframe")).toHaveAttribute("inert", "");

      // A book game with an RTP keeps one bar height in every state (W-57).
      const barHeight = async (): Promise<number> =>
        (await page.locator(".se-bar").boundingBox())?.height ?? 0;
      const idleBar = await barHeight();
      await recordHeadings(page);
      await page.getByRole("button", { name: TEXT.placeBet }).click();
      // The `starting` polls (W-35) run on the page's clock.
      await advanceUntil(page, shows(statusHeading(page), ending.heading));

      // Nothing but `starting` came between idle and the result (the receipt
      // may close the round before `starting` is ever drawn), and the bar's
      // "Revealing" while the game revealed it (W-101).
      expect(
        (await headingsSeen(page)).filter(shown => shown !== TEXT.starting),
      ).toEqual([TEXT.idle, TEXT.revealing, ending.heading]);
      // The result: the payout as its `formatted` in the pills' win field
      // (W-57), the round id, the verify link, and the next bet, and the RTP
      // line in the bar (W-54, W-39, W-56).
      await expect(resultPayout(page)).toHaveText(
        `${TEXT.win} ${ending.payoutFormatted}`,
      );
      await expectRtpInBar(page, rtpOf(round));
      expect(await barHeight()).toBe(idleBar);
      await openReceipt(page);
      await expect(page.getByText(round.roundId)).toBeVisible();
      await expect(page.getByRole("link", { name: TEXT.verify })).toBeVisible();
      // The reference game declares `overlap`: the next bet is "Play" (W-100).
      await expect(
        page.getByRole("button", { name: TEXT.play, exact: true }),
      ).toBeVisible();

      // The game plays the draw back from its `playback` copy (W-55).
      await expect(page.locator("iframe")).toBeVisible();
      const game = gameFrame(page);
      await expect(
        game.getByText(`Book ${String(ending.drawIndex)} was drawn.`),
      ).toBeVisible();
      await expect(game.locator(".rg-event-type")).toHaveText([
        ...ending.eventTypes,
      ]);

      // One bet, and nothing a book round never sends (W-51).
      expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
      expect(servedFor(fakePlayApi, "continueRound")).toEqual([]);
      expect(servedFor(fakePlayApi, "cashOutRound")).toEqual([]);
      expect(servedFor(fakePlayApi, "cancelRound")).toEqual([]);
      expect(await auditAccessibility(page)).toEqual([]);
    });
  }

  test("in a controller the game names, the result keeps its payout beside its heading, the glyph centred on its line", async ({
    page,
    context,
    fakePlayApi,
    round,
  }) => {
    const ending = endingOf(round, "won");
    // The split controller draws the result's glyph (the vertical one keeps
    // a win's without its tick).
    await gameWithController(context, "split");
    await page.setViewportSize({ width: 1280, height: 720 });
    await launch(page, fakePlayApi);
    await expect(page.locator('.se-main[data-controller="split"]')).toHaveCount(
      1,
    );
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    // The split controller's disc says "Play" for a book round (W-104).
    await page.getByRole("button", { name: TEXT.play, exact: true }).click();
    await advanceUntil(page, shows(statusHeading(page), ending.heading));
    // The payout is the status line's, not a win field (W-57, W-104).
    await expect(page.locator(".se-status .se-amount")).toHaveText(
      `${TEXT.payout} ${ending.payoutFormatted}`,
    );
    await expect(page.locator(".se-win")).toHaveCount(0);
    // The result glyph is centred on its amount's line, not set on a baseline
    // (a glyph has none): within 1.5 pixels of the digits' centre, once the
    // amount's 320 ms rise-in has run.
    const centreOf = async (selector: string): Promise<number> => {
      const box = await page.locator(selector).boundingBox();
      return (box?.y ?? 0) + (box?.height ?? 0) / 2;
    };
    await expect
      .poll(async () =>
        Math.abs(
          (await centreOf(".se-status .se-icon")) -
            (await centreOf(".se-status .se-amount")),
        ),
      )
      .toBeLessThan(1.5);
  });

  test("a bet answered SESSION_REVOKED ends the session, and nothing more is sent", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answer("startRound", {
      kind: "own-problem",
      code: "SESSION_REVOKED",
      status: 401,
    });
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await expect(coverHeading(page)).toHaveText(TEXT.sessionEnded);
    // The bet was the session's last call: no refresh, read, or resend.
    await page.clock.runFor(60_000);
    expect(fakePlayApi.served.at(-1)?.operationId).toBe("startRound");
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
    expect(await auditAccessibility(page)).toEqual([]);
  });
});
