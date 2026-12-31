// T-67's failures under `player-seed` (RFC-009, W-84 to W-88), in the release
// bundle, against the fake Play API's engine (player-seed-engine.ts): a bet
// with no answer (the round made, and not made), a start resent after a dropped
// answer, a late refusal, a bad commitment, a wrong reveal (the secret and the
// seed hash), and a reload mid-round (the session ends, the evidence stays,
// W-85). A failed round signs and sends nothing more and takes no more bets.

import { auditAccessibility } from "./harness/accessibility.ts";
import { expect, test } from "./harness/player-seed-play.ts";
import {
  evidenceOf,
  startCalls,
  storageKeys,
  toPlay,
} from "./harness/player-seed-ui.ts";
import { advanceUntil, callTails, shows } from "./harness/round-play.ts";
import {
  coverHeading,
  launchAndStart,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const FAILED = "This round failed its check";
const LATE =
  "The start did not arrive in time; the round is cancelled and your stake is returned.";

test.describe("T-67: a bet with no answer", () => {
  test("is polled and continues from the check when the round was made", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.loseBetAnswer(true);
    await toPlay(page, fakePlayApi);
    // The repeats carry one idempotency key and the seed hash of the one seed.
    const keys = engine.bets().map(body => JSON.stringify(body));
    expect(new Set(keys).size).toBe(1);
    expect(startCalls(fakePlayApi)).toHaveLength(1);
    expect(await storageKeys(page)).toContain(
      `se.evidence.v1.${round.roundId}`,
    );
  });

  test("and no round made drops the seed and sends no start", async ({
    page,
    fakePlayApi,
    engine,
  }) => {
    engine.loseBetAnswer(false);
    await launchAndStart(page, fakePlayApi);
    await advanceUntil(
      page,
      async () => (await page.getByText(TEXT.connection).count()) > 0,
    );
    expect(startCalls(fakePlayApi)).toHaveLength(0);
    // The seed is dropped: no record is kept for a round that was not made.
    expect(
      (await storageKeys(page)).filter(key =>
        key.startsWith("se.evidence.v1."),
      ),
    ).toEqual([]);
  });
});

test.describe("T-67: a start whose answer is lost", () => {
  for (const how of ["network-failure", "unavailable"] as const) {
    test(`is resent as the same bytes until answered (${how}, taken)`, async ({
      page,
      fakePlayApi,
      engine,
    }) => {
      engine.loseStartAnswers(2, how, true);
      await toPlay(page, fakePlayApi);
      const calls = startCalls(fakePlayApi);
      expect(calls.length).toBeGreaterThanOrEqual(3);
      expect(new Set(calls.map(call => JSON.stringify(call.body))).size).toBe(
        1,
      );
      expect(engine.starts()).toHaveLength(1);
      for (const call of calls) {
        expect(call).toMatchObject({
          hasAuthorization: false,
          hasCookie: false,
        });
      }
    });
  }

  test("is resent when the engine had not taken it", async ({
    page,
    fakePlayApi,
    engine,
  }) => {
    engine.loseStartAnswers(2, "unavailable", false);
    await toPlay(page, fakePlayApi);
    expect(startCalls(fakePlayApi).length).toBeGreaterThanOrEqual(3);
    expect(engine.starts()).toHaveLength(1);
  });
});

test.describe("T-67: a start the engine refuses", () => {
  test("late: cancels the round, says why, and offers the next bet", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.receipt("late");
    await launchAndStart(page, fakePlayApi);
    await advanceUntil(page, shows(statusHeading(page), TEXT.canceled));
    await expect(page.getByText(LATE)).toBeVisible();
    await expect(
      page.getByRole("button", { name: TEXT.playAgain }),
    ).toBeVisible();
    expect(servedFor(fakePlayApi, "continueRound")).toHaveLength(0);
    expect(await evidenceOf(page, round.roundId)).toMatchObject({
      receipt: { message: { result: 2 } },
    });
    await auditAccessibility(page);
  });

  test("a receipt for another seed fails the round", async ({
    page,
    fakePlayApi,
    engine,
  }) => {
    engine.receipt("seed-mismatch");
    await launchAndStart(page, fakePlayApi);
    await advanceUntil(
      page,
      async () => (await page.getByText(FAILED).count()) > 0,
    );
    expect(servedFor(fakePlayApi, "continueRound")).toHaveLength(0);
  });
});

test.describe("T-67: a commitment that fails its check", () => {
  const tampered: readonly (readonly [string, Record<string, unknown>])[] = [
    ["a stake that is not the bet's", { stake: "25000001" }],
    [
      "a seed hash that was not sent",
      { playerSeedHash: `0x${"ab".repeat(32)}` },
    ],
    ["a signer that is not the pinned one", { signer: `0x${"cd".repeat(20)}` }],
    ["a key that is not the session's", { actionKey: `0x${"ef".repeat(20)}` }],
  ];

  for (const [name, change] of tampered) {
    test(`signs and sends nothing for ${name}`, async ({
      page,
      fakePlayApi,
      engine,
      round,
    }) => {
      engine.commitmentAs({ ...round.commitment, ...change });
      await launchAndStart(page, fakePlayApi);
      await expect(page.getByText(FAILED, { exact: true }).first())
        .toBeVisible({ timeout: 20_000 })
        .catch(async () => {
          await advanceUntil(
            page,
            async () => (await page.getByText(FAILED).count()) > 0,
          );
        });
      expect(startCalls(fakePlayApi)).toHaveLength(0);
      expect(engine.bets()).toHaveLength(1);
      expect(await evidenceOf(page, round.roundId)).not.toHaveProperty("start");
      await auditAccessibility(page);
    });
  }
});

test.describe("T-67: a wrong reveal", () => {
  test("puts the round in the failed state (wrong-secret), and takes no more bets", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.revealAs("wrong-secret");
    await toPlay(page, fakePlayApi);
    await callTails(page);
    await advanceUntil(
      page,
      async () => (await page.getByText(FAILED).count()) > 0,
    );
    expect(
      await page.getByRole("button", { name: TEXT.placeBet }).count(),
    ).toBe(0);
    expect(engine.bets()).toHaveLength(1);
    expect(await storageKeys(page)).toContain(
      `se.evidence.v1.${round.roundId}`,
    );
    await auditAccessibility(page);
  });

  // The board opens on the start answer's `seedHash`, so a Snapshot with
  // another fails the round at the first read, before any move.
  test("puts the round in the failed state (wrong-seed-hash) before a move, and takes no more bets", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    engine.revealAs("wrong-seed-hash");
    await launchAndStart(page, fakePlayApi);
    await advanceUntil(
      page,
      async () => (await page.getByText(FAILED).count()) > 0,
    );
    expect(
      await page.getByRole("button", { name: TEXT.placeBet }).count(),
    ).toBe(0);
    expect(engine.bets()).toHaveLength(1);
    expect(servedFor(fakePlayApi, "continueRound")).toEqual([]);
    expect(await storageKeys(page)).toContain(
      `se.evidence.v1.${round.roundId}`,
    );
    await auditAccessibility(page);
  });
});

test.describe("T-67: a reload mid-round", () => {
  test("ends the session, keeps the evidence, and sends no second start", async ({
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    await toPlay(page, fakePlayApi);
    const before = await evidenceOf(page, round.roundId);
    await page.reload();
    await expect(coverHeading(page)).toHaveText(TEXT.sessionEnded);
    expect(await evidenceOf(page, round.roundId)).toEqual(before);
    expect(servedFor(fakePlayApi, "redeemLaunchCode")).toHaveLength(1);
    expect(engine.starts()).toHaveLength(1);
    expect(engine.bets()).toHaveLength(1);
  });
});
