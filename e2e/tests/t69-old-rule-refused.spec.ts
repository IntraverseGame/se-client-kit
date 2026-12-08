// T-69's refusal of the old rule set (W-82), in the release bundle: a bet the
// Play API answers with an `se.snapshot/1` Snapshot is refused with "This game
// is not available right now."; the seed is dropped and nothing is signed or
// sent.

import { expect, test } from "./harness/player-seed-play.ts";
import { startCalls } from "./harness/player-seed-ui.ts";
import { snapshotV1Document } from "./harness/vectors.ts";
import {
  launchAndStart,
  servedFor,
  statusHeading,
} from "./harness/wrapper-page.ts";

test.describe("T-69: a bet answered under se.snapshot/1", () => {
  test("is refused, and nothing is signed or sent", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answer("startRound", {
      kind: "snapshot-document",
      document: snapshotV1Document("coinflip-starting"),
    });
    await launchAndStart(page, fakePlayApi);
    await expect(page.getByRole("alert")).toContainText(
      "This game is not available right now.",
    );
    await expect(statusHeading(page)).not.toHaveText(/in play/iu);
    expect(startCalls(fakePlayApi)).toHaveLength(0);
    expect(servedFor(fakePlayApi, "continueRound")).toHaveLength(0);
  });
});
