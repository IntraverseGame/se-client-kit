// VT-6 (specs/verify-page.md, W-39, W-98): from the Wrapper, after a round ends,
// the verify link opens `<verifyBaseUrl>/rounds/{roundId}` in a new context with
// the player's evidence in its fragment, and that page (the release bundle's,
// under `/verify/`, against the fake verify API)
// recomputes the round and checks it against that evidence (V-36): the verdict
// here is "signed actions not checked" (the canned body carries none), with the
// player-seed checks 12 to 16 matching. The configuration points `verifyBaseUrl`
// at the Wrapper's own origin plus `/verify`, as in preview (V-1), and
// `verifyApiBaseUrl` at the fake. After a book round ends (T-24's round) the
// link opens the same page, which the verify API answers (never V-10). The
// verify API body is the vendored `typed-0-bytes` round's (verify-player-seed-
// round.ts): the player-seed engine's config round is that round.

import { serveEnvironmentConfig } from "./harness/environment-config.ts";
import { createFakeVerifyApi } from "./harness/fake-verify-api.ts";
import { WRAPPER_ORIGIN } from "./harness/origins.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import { checkMove, toPlay } from "./harness/player-seed-ui.ts";
import { advanceUntil, callTails, shows } from "./harness/round-play.ts";
import {
  VERIFY_BASE_URL,
  serveVerifyPage,
  verifyPageBuilt,
  VERIFY_PAGE_NOT_BUILT,
} from "./harness/verify-page.ts";
import { playerSeedBody } from "./harness/verify-player-seed-round.ts";
import {
  launchAndStart,
  openReceipt,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

test.beforeAll(() => {
  if (!verifyPageBuilt()) throw new Error(VERIFY_PAGE_NOT_BUILT);
});

const verifyApiBaseUrl = `${WRAPPER_ORIGIN}/verify/v1`;

test.describe("VT-6: the Wrapper's verify link", () => {
  test("after a win, opens the verify page for the round in a new page, which recomputes it", async ({
    page,
    context,
    playApiBaseUrl,
    fakePlayApi,
    engine,
    round,
  }) => {
    // Registered after the round fixtures' configuration, so this one is served.
    await serveEnvironmentConfig(context, {
      ...seededConfig(playApiBaseUrl, round),
      verifyBaseUrl: VERIFY_BASE_URL,
      verifyApiBaseUrl,
    });
    await serveVerifyPage(context);
    const verifyApi = createFakeVerifyApi({ baseUrl: verifyApiBaseUrl });
    await verifyApi.install(context);
    verifyApi.answerEvery(round.roundId, {
      kind: "round",
      body: playerSeedBody(),
    } as never);

    await toPlay(page, fakePlayApi);
    checkMove(fakePlayApi, engine, round);
    await callTails(page);
    await expect(statusHeading(page)).toHaveText(TEXT.won);

    await openReceipt(page);
    const link = page.getByRole("link", { name: TEXT.verify });
    await expect(link).toHaveAttribute(
      "href",
      new RegExp(
        `^${VERIFY_BASE_URL}/rounds/${round.roundId}#se\\.evidence\\.v1\\.`,
        "u",
      ),
    );
    const opened = context.waitForEvent("page");
    await link.click();
    const verifyPage = await opened;

    await expect(verifyPage).toHaveURL(
      `${VERIFY_BASE_URL}/rounds/${round.roundId}`,
    );
    await expect(
      verifyPage.getByRole("heading", {
        level: 1,
        name: "This round's signed actions were not checked",
      }),
    ).toBeVisible();
    // The evidence in the link's fragment was read: its checks match.
    for (const check of ["12. Commitment", "13. Start", "15. Receipt"]) {
      // oxlint-disable-next-line no-await-in-loop -- each check is read in turn
      await expect(
        verifyPage.getByRole("heading", {
          level: 3,
          // The heading reads "<id>. <title>: <status>", ending on the verdict.
          name: new RegExp(`^${check.replace(".", "\\.")}: .*matches$`, "u"),
        }),
      ).toBeVisible();
    }
    // The Wrapper's page stays where it was, showing the result.
    await expect(statusHeading(page)).toHaveText(TEXT.won);
    expect(verifyApi.reads()).toEqual([
      { roundId: round.roundId, answered: "round" },
    ]);
    expect(verifyApi.unexpected()).toEqual([]);
  });

  test.describe("a book round", () => {
    test.use({ seedCaseName: "book-on-config" });

    test("after it ends, opens the verify page, which the verify API answers", async ({
      page,
      context,
      playApiBaseUrl,
      fakePlayApi,
      round,
    }) => {
      await serveEnvironmentConfig(context, {
        ...seededConfig(playApiBaseUrl, round),
        verifyBaseUrl: VERIFY_BASE_URL,
        verifyApiBaseUrl,
      });
      await serveVerifyPage(context);
      const verifyApi = createFakeVerifyApi({ baseUrl: verifyApiBaseUrl });
      await verifyApi.install(context);
      verifyApi.answerEvery(round.roundId, {
        kind: "round",
        body: playerSeedBody(),
      } as never);

      await launchAndStart(page, fakePlayApi);
      await advanceUntil(page, shows(statusHeading(page), TEXT.won));

      await openReceipt(page);
      const link = page.getByRole("link", { name: TEXT.verify });
      await expect(link).toHaveAttribute(
        "href",
        new RegExp(
          `^${VERIFY_BASE_URL}/rounds/${round.roundId}#se\\.evidence\\.v1\\.`,
          "u",
        ),
      );
      const opened = context.waitForEvent("page");
      await link.click();
      const verifyPage = await opened;

      await expect(verifyPage).toHaveURL(
        `${VERIFY_BASE_URL}/rounds/${round.roundId}`,
      );
      await expect(verifyPage.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(
        verifyPage.getByRole("heading", {
          level: 1,
          name: "The verification service could not answer",
        }),
      ).toHaveCount(0);
      expect(verifyApi.reads()).toEqual([
        { roundId: round.roundId, answered: "round" },
      ]);
      expect(verifyApi.unexpected()).toEqual([]);
    });
  });
});
