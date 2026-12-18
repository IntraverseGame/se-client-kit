// T-96's browser row, steps autoplay (RFC-010 section D, W-61, ADR-027), from
// the bar of the real Wrapper over the reference game, against the fake Play
// API's player-seed engine, with the operator's `stepsAutoplay: true` (off by
// default), on a Cash or Crash `[3,3,4]` round
// (player-seed-steps.ts) whose Snapshots state the operator's policy. The
// player opens Autoplay, picks the strategy "Always option 3" with "Cash out
// After step 1", ticks "Stop on any win", and picks the policy's first count.
// The run's first round starts at once; the shell signs the strategy's move
// (its typed data names "pick row 0 tile 2": option index 2 at step 0) and
// then the cash-out, each checked by the fake as a signed action of the round
// (`actionCheck`: the round id, typed data, a 65-byte signature, an
// idempotency key); the cash-out pays more than
// the stake, so the run stops after that round: no second start, even once
// the policy's interval has passed.

import { statingPolicy, vectorPolicy } from "./harness/autoplay-policy.ts";
import { serveEnvironmentConfig } from "./harness/environment-config.ts";
import type { Answer } from "./harness/fake-play-wire.ts";
import { expect, seededConfig, test } from "./harness/player-seed-play.ts";
import {
  FIRST_PICK,
  stakeShare,
  stepsShape,
} from "./harness/player-seed-steps.ts";
import { actionCheck, seededDocument } from "./harness/player-seed-ui.ts";
import { advanceUntil, shows } from "./harness/round-play.ts";
import {
  launch,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const POLICY = { ...vectorPolicy(), requireLossLimit: false };
const COUNT = `${String(POLICY.counts[0] ?? 0)} rounds`;
/** The cash-out's quote and payout, in thousandths of the stake: a win. */
const QUOTE = 1455;

/**
 * Whether a signed move's typed data (its encoded bytes, base64) names `move`,
 * the action's own words, such as "pick row 0 tile 2".
 */
const names = (body: unknown, move: string): boolean => {
  const typedData =
    typeof body === "object" && body !== null && "typedData" in body
      ? body.typedData
      : undefined;
  return (
    typeof typedData === "string" &&
    Buffer.from(typedData, "base64").toString("latin1").includes(move)
  );
};

test.describe("T-96: steps autoplay from the bar", () => {
  test("a fixed option and a cash-out step: the run signs the move and the cash-out, and stops on the win", async ({
    context,
    playApiBaseUrl,
    page,
    fakePlayApi,
    engine,
    round,
  }) => {
    // Steps autoplay is the operator's to turn on (off by default).
    await serveEnvironmentConfig(context, {
      ...seededConfig(playApiBaseUrl, round),
      stepsAutoplay: true,
    });
    const shape = statingPolicy(POLICY);
    engine.shapeSnapshots((document, stage) => {
      stepsShape(round, { picks: [] })(document, stage);
      shape(document);
    });
    const check = actionCheck(round);
    // The strategy's move: option index 2 at step 0; it survives.
    const move: Answer<"continueRound"> = {
      kind: "computed",
      expect: body =>
        check(body) ??
        (names(body, "pick row 0 tile 2") ? undefined : "not option index 2"),
      answer: () => ({
        kind: "snapshot-document",
        document: seededDocument(
          round,
          "active",
          engine.version() + 1,
          document => {
            stepsShape(round, { picks: [FIRST_PICK], quote: QUOTE })(
              document,
              "active",
            );
            shape(document);
          },
        ),
      }),
    };
    const cashOut: Answer<"cashOutRound"> = {
      kind: "computed",
      expect: check,
      answer: () => ({
        kind: "snapshot-document",
        document: seededDocument(
          round,
          "won",
          engine.version() + 2,
          document => {
            stepsShape(round, { picks: [FIRST_PICK], revealAll: true })(
              document,
              "won",
            );
            shape(document);
            document["payout"] = stakeShare(round, QUOTE);
          },
        ),
      }),
    };
    fakePlayApi.answer("continueRound", move);
    fakePlayApi.answer("cashOutRound", cashOut);

    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await page.getByRole("button", { name: "Autoplay", exact: true }).click();
    await page
      .getByLabel("Each step")
      .selectOption({ label: "Always option 3" });
    await page.getByLabel("Cash out").selectOption({ label: "After step 1" });
    await page.getByRole("checkbox", { name: "Stop on any win" }).check();
    await page.getByRole("button", { name: COUNT }).click();

    await advanceUntil(page, shows(statusHeading(page), TEXT.won));
    expect(servedFor(fakePlayApi, "continueRound")).toHaveLength(1);
    expect(servedFor(fakePlayApi, "cashOutRound")).toHaveLength(1);
    // Stopped on the win: nothing more starts, even past the interval.
    await page.clock.runFor(POLICY.minIntervalMs * 2);
    await expect(page.locator(".se-autoplay--running")).toHaveCount(0);
    expect(servedFor(fakePlayApi, "startRound")).toHaveLength(1);
  });
});
