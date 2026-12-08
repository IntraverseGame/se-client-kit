// The ends a round can be read in while its start is
// in flight, in the browser. The bet is made and the engine takes no start (no
// receipt comes), so the round is `starting` and polled (W-35); the poll then
// reads it:
// - `canceled`: "Round canceled", with the round id and the next bet beside it;
// - `canceled` with `closeReason: "expired"`: the same, and the time limit's
//   line (W-33);
// - `won`: its result, with the round id and the verify link.
// The Wrapper signs and sends no cancel of its own: the player-cancel the
// `block` rule set required is gone, so nothing is sent to `rounds:cancel`.
// Every state passes the accessibility audit. The Wrapper's timers run on the
// page's clock.

import { auditAccessibility } from "./harness/accessibility.ts";
import type { FakePlayApi } from "./harness/fake-play-types.ts";
import type { SeededEngine } from "./harness/player-seed-engine-types.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import type { SeedCase } from "./harness/player-seed-round.ts";
import { seededDocument } from "./harness/player-seed-ui.ts";
import { advanceUntil, shows } from "./harness/round-play.ts";
import {
  launchAndStart,
  openReceipt,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

/** The version of the reads below: above any the engine answers. */
const LATER = 50;

/**
 * Makes the poll after the bet read `document` (the launch read is the
 * engine's).
 */
const pollReads = (
  fake: FakePlayApi,
  engine: SeededEngine,
  document: Readonly<Record<string, unknown>>,
): void => {
  fake.answer("getSnapshot", engine.getSnapshot, {
    kind: "snapshot-document",
    document,
  });
  fake.answerEvery("getSnapshot", { kind: "snapshot-document", document });
};

/** A `canceled` Snapshot of the round, its start refused as late. */
const canceled = (
  round: SeedCase,
  edit?: (document: Record<string, unknown>) => void,
): Record<string, unknown> =>
  seededDocument(round, "canceled", LATER, document => {
    const start = document["start"] as { receipts: unknown[] };
    start.receipts =
      round.receipts.late === undefined ? [] : [round.receipts.late];
    edit?.(document);
  });

test.describe("a round read as ended while its start is in flight", () => {
  test("a canceled read: the round is canceled and the next bet is offered", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.noReceipt();
    pollReads(fakePlayApi, engine, canceled(round));
    await launchAndStart(page, fakePlayApi);
    await advanceUntil(page, shows(statusHeading(page), TEXT.canceled));
    await openReceipt(page);
    await expect(page.getByText(round.roundId)).toBeVisible();
    await expect(
      page.getByRole("button", { name: TEXT.playAgain }),
    ).toBeVisible();
    await expect(
      page.getByText("The time limit ended this round."),
    ).toHaveCount(0);
    expect(servedFor(fakePlayApi, "cancelRound")).toHaveLength(0);
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("a canceled read the time limit closed: the time limit's line is shown", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.noReceipt();
    pollReads(
      fakePlayApi,
      engine,
      canceled(round, document => {
        document["closeReason"] = "expired";
      }),
    );
    await launchAndStart(page, fakePlayApi);
    await advanceUntil(page, shows(statusHeading(page), TEXT.canceled));
    await expect(page.getByText(TEXT.expired)).toBeVisible();
    await openReceipt(page);
    await expect(page.getByText(round.roundId)).toBeVisible();
    expect(servedFor(fakePlayApi, "cancelRound")).toHaveLength(0);
    expect(await auditAccessibility(page)).toEqual([]);
  });

  test("a won read: the result, with its round id and verify link", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.noReceipt();
    pollReads(fakePlayApi, engine, seededDocument(round, "won", LATER));
    await launchAndStart(page, fakePlayApi);
    await advanceUntil(page, shows(statusHeading(page), TEXT.won));
    await openReceipt(page);
    await expect(page.getByText(round.roundId)).toBeVisible();
    await expect(page.getByRole("link", { name: TEXT.verify })).toBeVisible();
    await expect(
      page.getByRole("button", { name: TEXT.playAgain }),
    ).toBeVisible();
    expect(await auditAccessibility(page)).toEqual([]);
  });
});
