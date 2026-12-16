// T-94 (W-103), a close with a round in flight: the Wrapper closes anyway, with
// no confirmation, and sends nothing for the round (no cancel, no move, no
// cash-out): the round settles on the backend, and the next launch of the
// player shows it as `previousRound`. The fake writes the redeem's
// `previousRound` itself (T-56c), so this proves the Wrapper's side only.

import { auditAccessibility } from "./harness/accessibility.ts";
import type { PreviousRoundAnswer } from "./harness/fake-play-types.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { toPlay } from "./harness/player-seed-ui.ts";
import {
  coverHeading,
  launch,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const ROUND_ID = "01927c5e-3a4b-7c8d-9e0f-1a2b3c4d5e6f";
const ROUND_CALLS = ["continueRound", "cashOutRound", "cancelRound"] as const;

test.describe("T-94: a close with a round in flight (W-103)", () => {
  test("is sent once, touches no round, and the next launch shows the round as the earlier one", async ({
    page,
    fakePlayApi,
  }) => {
    await toPlay(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.active);
    const before = fakePlayApi.served.length;

    await page.evaluate(() => {
      globalThis.dispatchEvent(new PageTransitionEvent("pagehide"));
    });
    await expect
      .poll(() => servedFor(fakePlayApi, "closeSession"))
      .toHaveLength(1);
    await expect(coverHeading(page)).toHaveText(TEXT.sessionEnded);
    const after = fakePlayApi.served
      .slice(before)
      .map(call => call.operationId);
    expect(after).toEqual(["closeSession"]);
    for (const id of ROUND_CALLS) {
      expect(servedFor(fakePlayApi, id)).toEqual([]);
    }

    // The operator launches again; the backend names the round it left.
    fakePlayApi.answerEvery("getSnapshot", {
      kind: "snapshot",
      vector: "coinflip-idle",
    });
    fakePlayApi.redeemAgain();
    const earlier: PreviousRoundAnswer = {
      roundId: ROUND_ID,
      status: "active",
      verifyPath: `/verify/v1/rounds/${ROUND_ID}`,
    };
    fakePlayApi.redeemNaming(earlier);
    await page.goto("about:blank");
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await expect(page.locator(".se-round .se-round-id")).toHaveAttribute(
      "title",
      ROUND_ID,
    );
    expect(await auditAccessibility(page)).toEqual([]);
  });
});
