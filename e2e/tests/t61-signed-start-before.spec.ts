// RFC-009 amends T-61: the rounds here are the `block` case (the old
// rule set, answered by the vendored v1 vectors) and run as they did; the
// `player-seed` cases are T-67 to T-69 (t67-*, t68-*, t69-*) and VT-25.
//
// T-61, what the signed start leaves as it was (RFC-008, W-75, W-81): with the
// signed-start configuration (a `drawRegistryDomain` pinned), a book round
// whose Snapshots carry no `start` plays as T-24's does, and a config round as
// T-10's does: nothing is signed or sent to `rounds:submitStart`, and the
// round's details have no "Signed start" section.

import {
  roundEnvironmentConfig,
  serveEnvironmentConfig,
} from "./harness/environment-config.ts";
import {
  advanceUntil,
  callTails,
  shows,
  snapshotAnswer,
  test as roundTest,
  toReady,
} from "./harness/round-play.ts";
import { ROUND_PINS } from "./harness/round-vector.ts";
import { expect, test } from "./harness/signed-start-play.ts";
import { START_ROUND } from "./harness/signed-start-round.ts";
import {
  launch,
  openReceipt,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const START_TITLE = "Signed start";

test("T-61: a book round with no start plays as before under the signed-start configuration", async ({
  page,
  fakePlayApi,
}) => {
  // The vendored book round of T-24, in place of the engine's answers.
  fakePlayApi.answer("getSnapshot", snapshotAnswer("book-lifecycle-idle"));
  fakePlayApi.answer(
    "startRound",
    snapshotAnswer("book-lifecycle-starting-funded"),
  );
  fakePlayApi.answer(
    "getSnapshot",
    snapshotAnswer("book-lifecycle-starting-bound"),
  );
  fakePlayApi.answerEvery("getSnapshot", snapshotAnswer("book-lifecycle-won"));
  await launch(page, fakePlayApi);
  await expect(statusHeading(page)).toHaveText(TEXT.idle);
  await page.getByRole("button", { name: TEXT.placeBet }).click();
  await advanceUntil(page, shows(statusHeading(page), TEXT.won));
  expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
  expect(servedFor(fakePlayApi, "submitStart")).toEqual([]);
  await openReceipt(page);
  await expect(page.getByText(START_TITLE)).toHaveCount(0);
});

roundTest(
  "T-61: a config round plays as before with a drawRegistryDomain pinned",
  async ({ page, context, fakePlayApi, playApiBaseUrl }) => {
    await serveEnvironmentConfig(context, {
      ...roundEnvironmentConfig(playApiBaseUrl, ROUND_PINS),
      drawRegistryDomain: { ...START_ROUND.drawRegistryDomain },
    });
    await toReady(page, fakePlayApi);
    fakePlayApi.answer("continueRound", snapshotAnswer("coinflip-won-payout"));
    await callTails(page);
    await expect(statusHeading(page)).toHaveText(TEXT.won);
    expect(servedFor(fakePlayApi, "submitStart")).toEqual([]);
    await openReceipt(page);
    await expect(page.getByText(START_TITLE)).toHaveCount(0);
  },
);
