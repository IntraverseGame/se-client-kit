// T-67, a book round under `player-seed` (RFC-009, W-84 to W-87) in the release
// bundle, against the fake Play API's engine (player-seed-engine.ts). No vector
// holds a receipt for a start under the draw registry's domain, so a book round
// is shown in two parts, each from vendored values (player-seed-round.ts):
// - `book-on-config`: a book game's Snapshots (`playback`, a `NewDrawRound`
//   record) over the config round's commitment and receipts, the draw
//   registry's domain pinned to that round's, played to its result: the
//   result is in the start's answer and the Snapshot (no move), the revealed
//   `s` passes W-87 (and a wrong one fails it); the next bet unlocks on the
//   start's answer, before the Snapshot read answers (W-86), for a game that
//   declares no `reveal` (game-without-reveal.ts; a `reveal` game is shown no
//   early result, W-101, T-71).
// - `book`: the book commitment (the draw registry's own domain, 0x2222...)
//   passes W-84, the start goes out (the same bytes at every resend, with no
//   receipt to stop them) until the deadline; the read after it shows the
//   round not over, so the page claims no refund and shows "Round over" with
//   the verify link (RFC-011 decision 21).

import { auditAccessibility } from "./harness/accessibility.ts";
import { gameWithoutReveal } from "./harness/game-without-reveal.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import { evidenceOf, startCalls } from "./harness/player-seed-ui.ts";
import { advanceUntil, shows } from "./harness/round-play.ts";
import {
  launch,
  launchAndStart,
  openReceipt,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const FAILED = "This round failed its check";
const LATE =
  "The start did not arrive in time; the round is cancelled and your stake is returned.";
const NOT_SHOWN = "Result not shown here — open the verify link to check it.";

test.describe("T-67: a book round, from its receipt to its result", () => {
  test.use({ seedCaseName: "book-on-config" });

  test("shows the result from the start's answer, with no move, and keeps `s`", async ({
    page,
    fakePlayApi,
    engine,
    round,
    secretScan,
  }) => {
    await launchAndStart(page, fakePlayApi, secretScan);
    await advanceUntil(page, shows(statusHeading(page), TEXT.won));
    // The result shows from the start's answer; `s` is kept once the read
    // reveals it (W-86), and the verify link appears with that read (W-39).
    await openReceipt(page);
    await advanceUntil(
      page,
      async () =>
        (await page.getByRole("link", { name: TEXT.verify }).count()) > 0,
    );
    expect(startCalls(fakePlayApi)).toHaveLength(1);
    expect(engine.starts()).toHaveLength(1);
    expect(servedFor(fakePlayApi, "continueRound")).toHaveLength(0);
    expect(await evidenceOf(page, round.roundId)).toMatchObject({
      kind: "book",
      secret: round.secret,
      receipt: { message: { result: 1 } },
    });
    await auditAccessibility(page);
    await secretScan.expectClean();
  });

  test("unlocks the next bet on the start's answer, before the Snapshot read answers", async ({
    context,
    page,
    fakePlayApi,
    round,
  }) => {
    await gameWithoutReveal(context);
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    // The shell's read after the start (W-86) gets no answer for now.
    const readsBefore = servedFor(fakePlayApi, "getSnapshot").length;
    fakePlayApi.answer("getSnapshot", { kind: "hang" });
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    // The result, from the answer, and the next bet enabled, while the read
    // is still unanswered: the page's clock has not moved.
    await expect(statusHeading(page)).toHaveText(TEXT.won);
    await expect(
      page.getByRole("button", { name: TEXT.play, exact: true }),
    ).toBeEnabled();
    // The balance keeps its latest figure, still, and is told as updating until
    // the read lands: no round is in play, so nothing beats.
    await expect(page.locator(".se-balance .se-beat")).toHaveCount(0);
    await expect(page.locator(".se-balance [data-updating]")).toHaveCount(1);
    // The fake records the read once it reached it: wait for that, not the UI.
    await expect
      .poll(() => servedFor(fakePlayApi, "getSnapshot").length)
      .toBe(readsBefore + 1);
    // The round id and the verify link wait for the read (W-39).
    await openReceipt(page);
    await expect(page.getByText(round.roundId)).toHaveCount(0);
    // The held read times out; the shell reads again, and it lands.
    await advanceUntil(
      page,
      async () =>
        (await page.getByRole("link", { name: TEXT.verify }).count()) > 0,
    );
    await expect(page.locator(".se-balance [data-updating]")).toHaveCount(0);
    await expect(statusHeading(page)).toHaveText(TEXT.won);
    expect(startCalls(fakePlayApi)).toHaveLength(1);
  });

  test("sends the next bet while the Snapshot read is still unanswered", async ({
    context,
    page,
    fakePlayApi,
  }) => {
    await gameWithoutReveal(context);
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    const readsBefore = servedFor(fakePlayApi, "getSnapshot").length;
    const betsBefore = servedFor(fakePlayApi, "startRound").length;
    fakePlayApi.answer("getSnapshot", { kind: "hang" });
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    // The reference game declares `overlap`: the next bet is "Play" (W-100).
    const again = page.getByRole("button", { name: TEXT.play, exact: true });
    await expect(again).toBeEnabled();
    await expect
      .poll(() => servedFor(fakePlayApi, "getSnapshot").length)
      .toBe(readsBefore + 1);
    // The vendored engine holds one round only: the next bet is left
    // unanswered, so the test sees it sent and nothing after.
    fakePlayApi.answer("startRound", { kind: "hang" });
    // Beside a round in flight "Play" drops a press within 80 ms of the last
    // bet (W-100): the page's clock moves by that, and no more.
    await page.clock.runFor(80);
    await again.click();
    await expect
      .poll(() => servedFor(fakePlayApi, "startRound").length)
      .toBe(betsBefore + 2);
    // The page's clock has moved by the throttle's 80 ms only: the shell's
    // read is still unanswered, and no other read was made.
    expect(servedFor(fakePlayApi, "getSnapshot")).toHaveLength(readsBefore + 1);
  });

  test("puts a wrong `s` in the failed state", async ({
    page,
    fakePlayApi,
    engine,
  }) => {
    engine.revealAs("wrong-secret");
    await launchAndStart(page, fakePlayApi);
    await advanceUntil(
      page,
      async () => (await page.getByText(FAILED).count()) > 0,
    );
    await expect(page.getByRole("button", { name: TEXT.placeBet })).toHaveCount(
      0,
    );
  });
});

test.describe("T-67: a book commitment under the draw registry's domain", () => {
  test.use({ seedCaseName: "book" });

  test("passes its check, is started, the unanswered start is resent to the deadline, and no refund is claimed", async ({
    page,
    fakePlayApi,
    round,
  }) => {
    await launchAndStart(page, fakePlayApi);
    // The read after the deadline shows the round not over, with no receipt:
    // decision 19's state, never W-86's refund line (RFC-011 decision 21).
    // The fake's deadline is near, so the starting state may already be gone.
    await advanceUntil(page, shows(statusHeading(page), TEXT.settled));
    await expect(page.getByText(NOT_SHOWN).first()).toBeVisible();
    await expect(page.getByText(LATE)).toHaveCount(0);
    const calls = startCalls(fakePlayApi);
    expect(calls.length).toBeGreaterThan(1);
    expect(new Set(calls.map(call => JSON.stringify(call.body))).size).toBe(1);
    expect(calls[0]?.body).toMatchObject({
      commitment: round.commitmentDigest,
      fresh: round.fresh,
      typed: "0x",
    });
    expect(await evidenceOf(page, round.roundId)).toMatchObject({
      kind: "book",
    });
    expect(await evidenceOf(page, round.roundId)).not.toHaveProperty("receipt");
    // The start is the same bytes at the last resend as at the first.
    expect(calls.at(-1)?.body).toEqual(calls[0]?.body);
  });
});
