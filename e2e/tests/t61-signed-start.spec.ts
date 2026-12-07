// RFC-009 amends T-61: the rounds here are the `block` case (the old
// rule set, answered by the vendored v1 vectors) and run as they did; the
// `player-seed` cases are T-67 to T-69 (t67-*, t68-*, t69-*) and VT-25.
//
// T-61 (RFC-008, W-75 to W-81): a signed-start book round in the Wrapper's
// release bundle, against the fake Play API's engine (fake-play-start.ts) and
// the fake Solana RPC, on the vendored `player-start/v1` round
// (signed-start-round.ts, which says what that proves and what it cannot: the
// signature is not recovered here, and only the vector's own start gets the
// vector's receipt). The session opens idle, the player bets, the start
// answers `starting` with `start`, the shell signs one `PlayerStart` and
// submits it, and the round ends. The round's details show the client seed,
// the slot and its source, the receipt, and the result.

import { auditAccessibility } from "./harness/accessibility.ts";
import { advanceUntil, shows } from "./harness/round-play.ts";
import { needlesOf, contains } from "./harness/secret-needles.ts";
import { expect, KIT_SLOT, test } from "./harness/signed-start-play.ts";
import {
  START_ROUND,
  BLOCK_DRAWS,
  VECTOR_START,
} from "./harness/signed-start-round.ts";
import {
  launch,
  openReceipt,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const START = {
  title: "Signed start",
  seed: "Client seed",
  generated: "generated",
  yours: "yours",
  slot: "Slot",
  fallback: "the engine's fallback",
  device: "from your device",
  receipt: "Engine's receipt of your start",
  checked: "checked",
  none: "not received",
} as const;

/**
 * The result's heading: the vector's payout is one base unit below its stake,
 * so the round is `won` with less than the bet back (W-54's wording).
 */
const RESULT = "Part of your bet returned";

/** Every `rounds:submitStart` body the page sent, as the fake decoded it. */
const startBodies = (
  fake: Parameters<typeof servedFor>[0],
): readonly Record<string, unknown>[] =>
  servedFor(fake, "submitStart").map(
    call => call.body as Record<string, unknown>,
  );

const playerStartOf = (body: Record<string, unknown> | undefined) =>
  body?.["playerStart"] as Record<string, unknown> | undefined;

test.describe("T-61: a signed-start book round", () => {
  test.describe("with a generated seed", () => {
    test.use({ nextDraw: BLOCK_DRAWS });

    test("signs the engine's fallback slot, binds the seed, and shows the details with the receipt checked", async ({
      page,
      fakePlayApi,
      startEngine,
      secretScan,
      randomDraws,
    }) => {
      await launch(page, fakePlayApi, secretScan);
      await expect(statusHeading(page)).toHaveText(TEXT.idle);
      await page.getByRole("button", { name: TEXT.placeBet }).click();
      await advanceUntil(page, shows(statusHeading(page), RESULT));

      // One start, the vector's ten fields byte for byte (W-79, W-80).
      const [body, ...more] = startBodies(fakePlayApi);
      expect(more).toEqual([]);
      expect(body?.["roundId"]).toBe(START_ROUND.roundId);
      expect(playerStartOf(body)).toEqual({ ...VECTOR_START });
      expect(String(body?.["signature"])).toMatch(/^0x[0-9a-f]{130}$/u);
      expect(startEngine.state()).toBe("bound");
      // The draw is bound from the generated seed: the book-seed vector's.
      expect(startEngine.drawSeed()).toBe(START_ROUND.seed);

      await openReceipt(page);
      await expect(page.getByText(START.title)).toBeVisible();
      await expect(
        page.getByText(
          `${START.seed}: ${VECTOR_START.clientSeed} (${START.generated})`,
        ),
      ).toBeVisible();
      await expect(
        page.getByText(
          `${START.slot}: ${VECTOR_START.slot} (${START.fallback})`,
        ),
      ).toBeVisible();
      await expect(
        page.getByText(`${START.receipt}: ${START.checked}`),
      ).toBeVisible();
      await expect(page.getByText(START_ROUND.roundId)).toBeVisible();
      expect(await auditAccessibility(page)).toEqual([]);

      // No secret anywhere the scan reads, nor in a body the page sent.
      await randomDraws.settled();
      const secrets = [
        ...fakePlayApi.secrets().map(secret => secret.value),
        ...randomDraws
          .draws()
          .filter(draw => draw.length === 32 && !randomDraws.isPublic(draw)),
      ];
      // The redeem's body is the launch code's one allowed place (W-1).
      const bodies = JSON.stringify(
        fakePlayApi.served
          .filter(call => call.operationId !== "redeemLaunchCode")
          .map(call => call.body),
      );
      for (const secret of secrets) {
        for (const needle of needlesOf(secret)) {
          expect(contains(bodies, needle)).toBe(false);
        }
      }
      await secretScan.expectClean();
    });
  });

  test.describe("with the kit's own slot read", () => {
    test.use({ slotRead: ["agree", "agree"] });

    test("a kit sample signs slotSource 1, from your device, with no receipt", async ({
      page,
      fakePlayApi,
      startEngine,
    }) => {
      await launch(page, fakePlayApi);
      await page.getByRole("button", { name: TEXT.placeBet }).click();
      await advanceUntil(page, shows(statusHeading(page), RESULT));
      const [body] = startBodies(fakePlayApi);
      expect(playerStartOf(body)).toMatchObject({
        slot: KIT_SLOT.slot,
        blockhash: KIT_SLOT.blockhash,
        slotSource: 1,
      });
      expect(startEngine.state()).toBe("bound");
      await openReceipt(page);
      await expect(
        page.getByText(`${START.slot}: ${KIT_SLOT.slot} (${START.device})`),
      ).toBeVisible();
      await expect(
        page.getByText(`${START.receipt}: ${START.none}`),
      ).toBeVisible();
    });
  });
});
