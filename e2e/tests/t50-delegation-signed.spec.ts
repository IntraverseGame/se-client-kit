// T-50, the signing page's half (S6b; W-66 to W-71, SP-4 to SP-13): the
// delegation in a browser, on the release bundle, against the fake Play API,
// with the signing page served from the release's `signer/` at its own origin
// and the replay wallet (harness/delegation-round.ts). The confirm opens the
// window; the page lists the wallet and passes the audit; the wallet's
// signature reaches the Wrapper, the window closes (the page closes itself
// after its answer, SP-9; the Wrapper's close is the fallback, W-66), and the
// Wrapper says "Wallet linked"; the next bet carries the vector's
// `keyDelegation`; a window closed before the signature leaves the entry
// offered and the bet undelegated; a 422 `KEY_DELEGATION_INVALID` shows "Sign
// again" and "Continue without"; and T-13's scan finds no wallet address,
// signature, or session id in storage, a URL, or the console.
//
// The wallet signed for the key of the `coinflip-cancel` vector, not the
// player-seed vectors' key, so no round is played here: the bet is answered
// with a typed error, and what the Wrapper sent is read from it. The
// delegation's play-through (a round whose Snapshots echo the link) is not
// checked: the shell no longer reads `proofs.keyDelegation` (the check that
// failed a round without it was the `block` rule set's).

import type { Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import {
  DELEGATION_TEXT,
  expect,
  openConsent,
  openSigningWindow,
  signInWindow,
  test,
  vectorKeyDelegation,
} from "./harness/delegation-round.ts";
import type { FakePlayApi } from "./harness/fake-play-types.ts";
import { freshBytes, seedCase } from "./harness/player-seed-round.ts";
import { delegationVector } from "./harness/replay-wallet.ts";
import {
  alertPanel,
  launch,
  servedFor,
  statusHeading,
  TEXT,
} from "./harness/wrapper-page.ts";

/** The bet's answer: a typed error, so no round is made. */
const REFUSED = {
  kind: "problem",
  vector: "problem-insufficient-funds",
} as const;

/** Waits until `count` bets have reached the fake (the click does not). */
const startsServed = async (fake: FakePlayApi, count = 1): Promise<void> => {
  await expect.poll(() => servedFor(fake, "startRound").length).toBe(count);
};

/** The bet's `keyDelegation`, its wallet compared without case. */
const sentDelegation = (fake: FakePlayApi): unknown => {
  const [start] = servedFor(fake, "startRound");
  const body = start?.body as
    | { readonly keyDelegation?: { wallet: string } }
    | undefined;
  const sent = body?.keyDelegation;
  return sent === undefined
    ? undefined
    : { ...sent, wallet: sent.wallet.toLowerCase() };
};

/** Launches at `idle` and links the wallet. */
const launchAndLink = async (
  page: Page,
  fake: FakePlayApi,
  scan?: Parameters<typeof launch>[2],
): Promise<void> => {
  await launch(page, fake, scan);
  await expect(statusHeading(page)).toHaveText(TEXT.idle);
  await openConsent(page);
  const signing = await openSigningWindow(page);
  // So the audit does not read a half-faded page (SP-21).
  await signing.emulateMedia({ reducedMotion: "reduce" });
  expect(await auditAccessibility(signing)).toEqual([]);
  await signInWindow(page, signing);
};

const placeBet = async (page: Page): Promise<void> => {
  await page.getByRole("button", { name: TEXT.placeBet }).click();
};

// The seed made before each bet is a public value (W-83): scripted, so the
// scan does not count it a secret.
test.use({ nextDraw: { draws: [freshBytes(seedCase("config"))] } });

test.beforeEach(({ fakePlayApi }) => {
  fakePlayApi.answerEvery("getSnapshot", {
    kind: "snapshot",
    vector: "coinflip-idle",
  });
});

test.describe("T-50: the wallet delegation, the signing page's half (S6b)", () => {
  test("signed in the window: linked, and the bet carries the delegation", async ({
    page,
    fakePlayApi,
  }) => {
    await launchAndLink(page, fakePlayApi);
    await page.getByRole("button", { name: TEXT.menu }).click();
    await expect(page.getByText(DELEGATION_TEXT.linkedLine)).toBeVisible();
    await page.keyboard.press("Escape");
    fakePlayApi.answer("startRound", REFUSED);
    await placeBet(page);
    await startsServed(fakePlayApi);
    expect(sentDelegation(fakePlayApi)).toEqual(vectorKeyDelegation());
  });

  test("the window closed once the answer arrives (SP-9, W-66)", async ({
    page,
    fakePlayApi,
  }) => {
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await openConsent(page);
    const signing = await openSigningWindow(page);
    const closed = signing.waitForEvent("close", { timeout: 10_000 });
    await signInWindow(page, signing);
    await closed;
    expect(signing.isClosed()).toBe(true);
  });

  test("the window closed before the signature: the entry still offered, the bet undelegated", async ({
    page,
    fakePlayApi,
  }) => {
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await openConsent(page);
    const signing = await openSigningWindow(page);
    await signing.close();
    // Two reads of `closed`, 500 ms apart, on the installed clock (W-66).
    await page.clock.runFor(1000);
    await page.getByRole("button", { name: TEXT.menu }).click();
    await expect(
      page.getByRole("button", { name: DELEGATION_TEXT.link }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    fakePlayApi.answer("startRound", REFUSED);
    await placeBet(page);
    await startsServed(fakePlayApi);
    expect(sentDelegation(fakePlayApi)).toBeUndefined();
  });

  test("a 422 KEY_DELEGATION_INVALID: Sign again and Continue without", async ({
    page,
    fakePlayApi,
  }) => {
    await launchAndLink(page, fakePlayApi);
    fakePlayApi.answer(
      "startRound",
      { kind: "own-problem", code: "KEY_DELEGATION_INVALID", status: 422 },
      REFUSED,
    );
    await placeBet(page);
    await expect(alertPanel(page)).toContainText(
      "Your wallet link was refused, and the round did not start.",
    );
    await expect(alertPanel(page)).toContainText(
      "The wallet's signature was not accepted.",
    );
    const signAgain = alertPanel(page).getByRole("button", {
      name: "Sign again",
    });
    const without = alertPanel(page).getByRole("button", {
      name: "Continue without",
    });
    await expect(signAgain).toBeVisible();
    await expect(without).toBeVisible();
    await expect(
      page.getByRole("button", { name: TEXT.placeBet }),
    ).toBeDisabled();
    expect(await auditAccessibility(page)).toEqual([]);
    await signAgain.click();
    const dialog = page.getByRole("dialog", { name: DELEGATION_TEXT.heading });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Not now" }).click();
    await without.click();
    await expect(alertPanel(page)).not.toContainText("Your wallet link");
    await placeBet(page);
    await startsServed(fakePlayApi, 2);
    const [, second] = servedFor(fakePlayApi, "startRound");
    expect(second?.body).not.toHaveProperty("keyDelegation");
  });

  test("T-13's scan: no wallet address, signature, or session id stored, in a URL, or logged", async ({
    page,
    fakePlayApi,
    secretScan,
  }) => {
    await launchAndLink(page, fakePlayApi, secretScan);
    fakePlayApi.answer("startRound", REFUSED);
    await placeBet(page);
    await startsServed(fakePlayApi);
    const vector = delegationVector();
    secretScan.addSecret("delegated wallet", vector.wallet);
    secretScan.addSecret("delegation signature", vector.signature);
    secretScan.addSecret("session id", vector.sessionId);
    await secretScan.expectClean();
  });
});
