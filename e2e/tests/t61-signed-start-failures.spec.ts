// RFC-009 amends T-61: the rounds here are the `block` case (the old
// rule set, answered by the vendored v1 vectors) and run as they did; the
// `player-seed` cases are T-67 to T-69 (t67-*, t68-*, t69-*) and VT-25.
//
// T-61's failures (RFC-008, W-78 to W-81) in the Wrapper's release bundle:
// the slot read the kit cannot use falls back to the engine's slot; no usable
// slot at all, or an issuance the pinned runtime signer did not sign, signs
// nothing and shows the failure words; a start the engine refuses
// (`SIGNED_START_FAILED`) shows W-42's generic alert with W-81's refusal line
// (its code and the engine's detail), is sent once and never retried, and the
// round is read after it; a start the engine took as late (a retryable 503
// `PREPARATION_TIMEOUT` with the detail `START_TIMEOUT`, #337) is repeated as
// any 503 (the transport's repeats, then the shell's one resend), always the
// identical bytes, and then shows W-81's late-start line, not the generic one;
// and when the engine accepted the
// start but its answer was lost (a failed connection, or a retryable 503), the
// shell resends the identical bytes and the engine's idempotent path answers
// the round, bound once (signed-start-play.ts, fake-play-start.ts).

import { auditAccessibility } from "./harness/accessibility.ts";
import type { SolanaBehavior } from "./harness/fake-solana-rpc.ts";
import { advanceUntil, shows } from "./harness/round-play.ts";
import { expect, test } from "./harness/signed-start-play.ts";
import {
  START_ROUND,
  BLOCK_DRAWS,
  VECTOR_START,
} from "./harness/signed-start-round.ts";
import {
  alertPanel,
  launch,
  openReceipt,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

const RESULT = "Part of your bet returned";
const RECEIPT_CHECKED = "Engine's receipt of your start: checked";
const NOT_CHECKED = "This round's signed start could not be checked.";

/** Every `rounds:submitStart` body the page sent, as JSON text. */
const startTexts = (fake: Parameters<typeof servedFor>[0]): readonly string[] =>
  servedFor(fake, "submitStart").map(call => JSON.stringify(call.body));

const playToResult = async (
  page: Parameters<typeof launch>[0],
  fake: Parameters<typeof launch>[1],
): Promise<void> => {
  await launch(page, fake);
  await expect(statusHeading(page)).toHaveText(TEXT.idle);
  await page.getByRole("button", { name: TEXT.placeBet }).click();
  await advanceUntil(page, shows(statusHeading(page), RESULT));
};

// W-78: a kit read the shell cannot use is no sample, and the start signs the
// engine's fallback (`slotSource` 2), never a stale or disputed slot.
const UNUSABLE: readonly (readonly [
  string,
  readonly [SolanaBehavior, SolanaBehavior],
])[] = [
  ["the endpoints disagree on the head's blockhash", ["agree", "other-hash"]],
  ["one head is more than five slots on (stale sample)", ["agree", "ahead"]],
  ["the head's slot was skipped", ["skip", "skip"]],
  [
    "one endpoint answers no block (below the quorum of 2)",
    ["agree", "pruned"],
  ],
];

for (const [name, slotRead] of UNUSABLE) {
  test.describe(`T-61: ${name}`, () => {
    test.use({ slotRead, nextDraw: BLOCK_DRAWS });

    test("signs the engine's fallback slot", async ({
      page,
      fakePlayApi,
      fakeSolanaRpc,
      startEngine,
    }) => {
      await playToResult(page, fakePlayApi);
      const [text, ...more] = startTexts(fakePlayApi);
      expect(more).toEqual([]);
      expect(JSON.parse(text ?? "{}").playerStart).toEqual({ ...VECTOR_START });
      expect(startEngine.state()).toBe("bound");
      // The kit did read the head's block before it fell back.
      expect(
        fakeSolanaRpc.calls().some(call => call.method === "getBlock"),
      ).toBe(true);
      await openReceipt(page);
      await expect(page.getByText(RECEIPT_CHECKED)).toBeVisible();
    });
  });
}

test.describe("T-61: no usable slot", () => {
  // No kit sample, and a fallback slot outside `uint64` (the schema allows 20
  // digits): neither is usable (W-78).
  test.use({
    fallback: {
      slot: "99999999999999999999",
      blockhash: VECTOR_START.blockhash,
    },
  });

  test("signs nothing and shows that the chain could not be verified", async ({
    page,
    fakePlayApi,
    startEngine,
  }) => {
    await launch(page, fakePlayApi);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await advanceUntil(page, shows(page.locator("body"), TEXT.chainUnverified));
    await page.clock.runFor(10_000);
    expect(servedFor(fakePlayApi, "submitStart")).toEqual([]);
    expect(startEngine.state()).toBe("awaiting");
  });
});

test.describe("T-61: an issuance the pinned runtime signer did not sign", () => {
  test.use({ runtimeSigner: `0x${"4f".repeat(20)}` });

  test("signs nothing and says the signed start could not be checked", async ({
    page,
    fakePlayApi,
  }) => {
    await launch(page, fakePlayApi);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await advanceUntil(
      page,
      shows(page.locator("body"), TEXT.verificationFailed),
    );
    await openReceipt(page);
    await expect(page.getByText(NOT_CHECKED)).toBeVisible();
    await page.clock.runFor(10_000);
    expect(servedFor(fakePlayApi, "submitStart")).toEqual([]);
  });
});

test.describe("T-61: the engine refuses the start", () => {
  // The read after a void answers idle (the schema's rule for a book round
  // voided before its draw), so the refusal line (W-81) is in the alert.
  test("shows the alert with the refusal line, sends the start once, never retries it, and reads the round", async ({
    page,
    fakePlayApi,
    startEngine,
  }) => {
    startEngine.refuseNext("SLOT_TOO_OLD");
    await launch(page, fakePlayApi);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await advanceUntil(page, () => alertPanel(page).isVisible());
    await expect(alertPanel(page)).toContainText(TEXT.error);
    await expect(alertPanel(page)).toContainText(
      "The engine refused this start: SIGNED_START_FAILED SLOT_TOO_OLD",
    );
    await expect(alertPanel(page).locator("code")).toHaveText(
      "SIGNED_START_FAILED SLOT_TOO_OLD",
    );
    await expect(alertPanel(page)).toContainText(
      "req_fake_signed_start_failed",
    );
    await page.clock.runFor(10_000);
    expect(startTexts(fakePlayApi)).toHaveLength(1);
    expect(startEngine.state()).toBe("void");
    // The round was read after the refusal (W-81), and it is over.
    const calls = fakePlayApi.served.map(call => call.operationId);
    expect(calls.slice(calls.indexOf("submitStart"))).toEqual([
      "submitStart",
      "getSnapshot",
    ]);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
  });

  // The alert line is one row; the rest scrolls inside its box, a scroll
  // region with its own tab stop (W-57), so the line is reached there.
  test("at 320 CSS pixels the refusal line is reached in the alert's scroll box, and the audit is clean", async ({
    page,
    fakePlayApi,
    startEngine,
  }) => {
    await page.setViewportSize({ width: 320, height: 480 });
    startEngine.refuseNext("SLOT_TOO_OLD");
    await launch(page, fakePlayApi);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await advanceUntil(page, () => alertPanel(page).isVisible());
    const code = alertPanel(page).locator("code");
    await expect(code).toBeVisible();
    await expect(alertPanel(page)).toHaveAttribute("tabindex", "0");
    // Scrolled within the alert's own box, as its keyboard scroll does.
    const inBox = await alertPanel(page).evaluate(alert => {
      const shown = alert.querySelector("code");
      shown?.scrollIntoView({ block: "nearest", behavior: "instant" });
      const box = alert.getBoundingClientRect();
      const line = shown?.getBoundingClientRect();
      return (
        line !== undefined &&
        line.top >= box.top - 1 &&
        line.top < box.bottom &&
        line.left >= box.left - 1 &&
        line.left < box.right
      );
    });
    expect(inBox).toBe(true);
    expect(await auditAccessibility(page)).toEqual([]);
  });
});

test.describe("T-61: the engine takes the start as late", () => {
  test("shows the late-start line in the alert, after repeats of the identical bytes only", async ({
    page,
    fakePlayApi,
    startEngine,
  }) => {
    startEngine.lateNext();
    await launch(page, fakePlayApi);
    await page.getByRole("button", { name: TEXT.placeBet }).click();
    await advanceUntil(page, () => alertPanel(page).isVisible());
    await expect(alertPanel(page)).toContainText(TEXT.error);
    await expect(alertPanel(page)).toContainText(
      "The engine's deadline for this start passed: PREPARATION_TIMEOUT START_TIMEOUT",
    );
    await expect(alertPanel(page).locator("code")).toHaveText(
      "PREPARATION_TIMEOUT START_TIMEOUT",
    );
    await expect(alertPanel(page)).toContainText(
      "req_fake_preparation_timeout",
    );
    await expect(
      alertPanel(page).getByRole("button", { name: "Back to start" }),
    ).toBeVisible();
    await page.clock.runFor(10_000);
    // A retryable 503 is repeated by the transport (three attempts at most),
    // then resent once by the shell (W-80): the identical bytes only.
    const texts = startTexts(fakePlayApi);
    expect(texts.length).toBeGreaterThanOrEqual(2);
    expect(texts.length).toBeLessThanOrEqual(6);
    expect(new Set(texts).size).toBe(1);
    expect(startEngine.state()).toBe("void");
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
  });
});

const LOST: readonly (readonly [string, "network-failure" | "unavailable"])[] =
  [
    ["its answer lost to a failed connection", "network-failure"],
    ["a retryable 503 UNAVAILABLE in its answer", "unavailable"],
  ];

test.describe("T-61: an accepted start whose answer was lost", () => {
  test.use({ nextDraw: BLOCK_DRAWS });

  for (const [name, how] of LOST) {
    test(`T-61: a start the engine accepted with ${name} is resent as the identical bytes, which the engine answers as the bound round, bound once`, async ({
      page,
      fakePlayApi,
      startEngine,
    }) => {
      startEngine.failAcceptedAnswer(how);
      await playToResult(page, fakePlayApi);
      const texts = startTexts(fakePlayApi);
      expect(texts.length).toBeGreaterThanOrEqual(2);
      expect(new Set(texts).size).toBe(1);
      expect(startEngine.state()).toBe("bound");
      expect(startEngine.starts()).toHaveLength(1);
      expect(startEngine.drawSeed()).toBe(START_ROUND.seed);
    });
  }
});
