// T-71's demo row (W-102, ADR-076, ADR-021): a demo session's bar tells play
// money in words; a demo round signed by the demo key under the demo domain is
// accepted when the configuration pins that key as `demoSigner`; the same round
// with `mode` absent is held to the real signer and registry domain, and
// refused; and INSUFFICIENT_FUNDS says "Lower your bet." with no deposit
// control, the lobby kept. The round is the vendored config round re-signed
// under the demo domain (harness/demo-round.json, held to it by the shell's
// demo-round-fixture.test.ts).

import { environmentConfig } from "./harness/environment-config.ts";
import { test as plain } from "./harness/fixtures.ts";
import {
  embedWrapper,
  OPERATOR_LINKS,
  serveListing,
} from "./harness/operator-page.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { toPlay } from "./harness/player-seed-ui.ts";
import { snapshotV2Input } from "./harness/vectors.ts";
import {
  coverHeading,
  launch,
  statusHeading,
  TEXT,
  WRAPPER_PAGE,
} from "./harness/wrapper-page.ts";

const FAILED = "This round failed its check";
const BADGE = "Demo · play money";

test.describe("T-71: a demo round on the player-seed engine", () => {
  test.use({ seedCaseName: "demo" });

  test("shows the badge, and the round is accepted under the demo signer", async ({
    page,
    fakePlayApi,
  }) => {
    await toPlay(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.active);
    await expect(page.locator(".se-balance")).toContainText(BADGE);
  });

  test("the same round with mode absent is refused: the real signer and domain are pinned", async ({
    page,
    fakePlayApi,
    engine,
  }) => {
    engine.shapeSnapshots(document => {
      delete (document["context"] as Record<string, unknown>)["mode"];
    });
    await launch(page, fakePlayApi);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await expect(coverHeading(page)).toHaveText(FAILED, {
      timeout: 15_000,
    });
    await expect(page.locator(".se-demo-badge")).toHaveCount(0);
  });
});

plain.describe("T-71: INSUFFICIENT_FUNDS in demo (W-42, W-102)", () => {
  plain(
    "says lower your bet, offers no deposit, and keeps the lobby",
    async ({ page, context, fakePlayApi, playApiBaseUrl, randomDraws }) => {
      void randomDraws;
      await serveListing(context, environmentConfig(playApiBaseUrl));
      const input = snapshotV2Input("config-lifecycle-idle");
      fakePlayApi.answerEvery("getSnapshot", {
        kind: "snapshot-document",
        document: {
          ...input,
          context: {
            ...(input["context"] as object),
            mode: "demo",
            links: OPERATOR_LINKS,
          },
        },
      });
      fakePlayApi.answerEvery("startRound", {
        kind: "problem",
        vector: "problem-insufficient-funds",
      });
      const frame = await embedWrapper(
        page,
        fakePlayApi.launchUrl(WRAPPER_PAGE),
      );
      await expect(frame.locator(".se-status h1")).toHaveText(TEXT.idle);
      await expect(frame.locator(".se-balance")).toContainText(BADGE);
      await frame.getByRole("button", { name: TEXT.placeBet }).click();
      const alert = frame.locator(".se-alert");
      await expect(alert).toContainText("Balance too low", { timeout: 15_000 });
      await expect(alert).toContainText("Lower your bet.");
      await expect(alert).not.toContainText("Add funds");
      // The idle view stays; the menu holds the lobby and no deposit.
      await expect(frame.locator(".se-status h1")).toHaveText(TEXT.idle);
      await frame.getByRole("button", { name: TEXT.menu }).click();
      await expect(
        frame.getByRole("link", { name: /Back to the lobby/u }),
      ).toBeVisible();
      await expect(
        frame.getByRole("link", { name: /Make a deposit/u }),
      ).toHaveCount(0);
    },
  );
});
