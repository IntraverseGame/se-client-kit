// T-15 (AC5, W-43): the network is cut while the round is `starting` and while
// it is `resolving`; the connection-problem state appears (with the offline
// notice when the browser reports it), the round is not lost, and after the
// connection returns the Snapshot is read first and the round goes on. The cut
// during a signed action, in a round whose commitment passed, is
// t15-signed-action.

import { expect, test } from "./harness/player-seed-play.ts";
import { seededDocument, toPlay } from "./harness/player-seed-ui.ts";
import { advanceUntil, callTails, shows } from "./harness/round-play.ts";
import {
  alertPanel,
  launchAndStart,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

test.describe("T-15: offline", () => {
  test("during starting: the connection problem shows and the round is kept", async ({
    page,
    fakePlayApi,
    engine,
    network,
  }) => {
    // No receipt comes: the start is resent to the deadline, and the read after
    // it shows the round not over, so the page shows "Round over" and claims no
    // refund (RFC-011 decision 21).
    engine.noReceipt();
    await launchAndStart(page, fakePlayApi);
    await advanceUntil(page, shows(statusHeading(page), TEXT.settled));
    await network.goOffline();
    await expect(alertPanel(page)).toContainText(TEXT.connection);
    await expect(alertPanel(page)).toContainText(TEXT.offline);
    await expect(statusHeading(page)).toHaveText(TEXT.settled);
    const reads = servedFor(fakePlayApi, "getSnapshot").length;
    await network.goOnline();
    await expect(alertPanel(page)).not.toContainText(TEXT.connection);
    expect(servedFor(fakePlayApi, "getSnapshot").length).toBeGreaterThan(reads);
    await expect(statusHeading(page)).toHaveText(TEXT.settled);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
  });

  test("during resolving: the Play API is lost and comes back", async ({
    page,
    fakePlayApi,
    engine,
    round,
    network,
  }) => {
    await toPlay(page, fakePlayApi);
    // The move is answered `resolving`, and so is every read after it.
    const resolving = seededDocument(round, "resolving", engine.version() + 1);
    fakePlayApi.answer("continueRound", {
      kind: "snapshot-document",
      document: resolving,
    });
    fakePlayApi.answerEvery("getSnapshot", {
      kind: "snapshot-document",
      document: resolving,
    });
    await callTails(page);
    await expect(statusHeading(page)).toHaveText(TEXT.resolving);
    network.cutPlayApi();
    await expect(alertPanel(page)).toContainText(TEXT.connection);
    await expect(statusHeading(page)).toHaveText(TEXT.resolving);
    network.restorePlayApi();
    await expect(alertPanel(page)).not.toContainText(TEXT.connection);
    await expect(statusHeading(page)).toHaveText(TEXT.resolving);
  });
});
