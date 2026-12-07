// VT-21 (V-24, RFC-008): the verify page's check 11, "Signed start", in a
// browser, against the fake verify API serving the signed-start book round of
// verify-signed-start-rounds.ts (the vendored `player-start/v1` round) and the
// fake Solana RPC of VT-15, under a configuration that pins the vector's
// `drawRegistryDomain`. The matching round passes check 11 (its round,
// currency, stake, signer, and `resultHash`) and check 5 (the secret's
// commitment and the signed `secretHash`); check 6 is not verified and check 7
// not checked, since the vector's slot (2^63 + 1) is above what the page reads
// on a chain, so the Solana fake is never asked for it. A tampered stake or
// signer fails check 11 and the round does not match.

import type { BrowserContext, Page } from "@playwright/test";

import {
  serveEnvironmentConfig,
  solanaEnvironmentConfig,
} from "./harness/environment-config.ts";
import { START_ROUND, VECTOR_START } from "./harness/signed-start-round.ts";
import { solanaPins } from "./harness/solana-round.ts";
import {
  openEveryCheck,
  VERIFY_BASE_URL,
  verifyPageBuilt,
  VERIFY_PAGE_NOT_BUILT,
} from "./harness/verify-page.ts";
import {
  SIGNED_START_ROUND_ID,
  signedStartRound,
  type SignedStartTamper,
  unboundResultRound,
} from "./harness/verify-signed-start-rounds.ts";
import { expect, test } from "./harness/verify-solana-page.ts";

const CHECK = {
  5: "5. Commitment and reveal",
  6: "6. Block N",
  7: "7. Seed",
  11: "11. Signed start",
} as const;

const MISMATCH = "This round does not match its evidence";
/** The verdict when block N could not be read (V-19's chain-unverified). */
const CHAIN_UNVERIFIED = "This round could not be verified against the chain";

const checkHeading = (
  page: Page,
  title: string,
): ReturnType<Page["getByRole"]> =>
  page.getByRole("heading", { level: 3, name: `${title}:` });

test.beforeAll(() => {
  if (!verifyPageBuilt()) throw new Error(VERIFY_PAGE_NOT_BUILT);
});

/**
 * The fixture's `solana`-only document with the draw registry's domain pinned
 * (W-75, V-3): served after the fixture's, so this one is the page's.
 */
const pinDrawDomain = (
  context: BrowserContext,
  playApiBaseUrl: string,
  verifyApiBaseUrl: string,
): Promise<void> =>
  serveEnvironmentConfig(context, {
    ...solanaEnvironmentConfig(playApiBaseUrl, solanaPins()),
    verifyBaseUrl: VERIFY_BASE_URL,
    verifyApiBaseUrl,
    drawRegistryDomain: { ...START_ROUND.drawRegistryDomain },
  });

test.describe("VT-21: a signed-start book round on the verify page", () => {
  test("check 11 matches the vendored start, with its seed and slot shown", async ({
    page,
    context,
    fakeVerifyApi,
    solanaVerifyPage,
    playApiBaseUrl,
    verifyApiBaseUrl,
  }) => {
    await pinDrawDomain(context, playApiBaseUrl, verifyApiBaseUrl);
    fakeVerifyApi.answerEvery(SIGNED_START_ROUND_ID, {
      kind: "round",
      body: signedStartRound(),
    });
    await solanaVerifyPage.open(page, SIGNED_START_ROUND_ID);
    await expect(checkHeading(page, CHECK[11])).toContainText("matches");
    await expect(checkHeading(page, CHECK[5])).toContainText("matches");
    // The vector's slot is beyond the chain read (2^53 - 1): block N's value
    // is not read, so check 6 is not verified and check 7 not checked.
    await expect(checkHeading(page, CHECK[6])).toContainText(
      "could not be verified",
    );
    await expect(checkHeading(page, CHECK[7])).toContainText("not checked");
    await openEveryCheck(page);
    await expect(page.getByText(VECTOR_START.clientSeed).first()).toBeVisible();
    await expect(page.getByText(START_ROUND.startHash).first()).toBeVisible();
    await expect(page.getByText(MISMATCH)).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: CHAIN_UNVERIFIED }),
    ).toBeVisible();
  });

  test("without book.resultHash, check 11 matches and says so while closed", async ({
    page,
    context,
    fakeVerifyApi,
    solanaVerifyPage,
    playApiBaseUrl,
    verifyApiBaseUrl,
  }) => {
    await pinDrawDomain(context, playApiBaseUrl, verifyApiBaseUrl);
    fakeVerifyApi.answerEvery(SIGNED_START_ROUND_ID, {
      kind: "round",
      body: unboundResultRound(),
    });
    await solanaVerifyPage.open(page, SIGNED_START_ROUND_ID);
    await expect(checkHeading(page, CHECK[11])).toContainText("matches");
    const check = page
      .locator(".vp-check")
      .filter({ has: checkHeading(page, CHECK[11]) });
    await expect(check.locator("button[aria-expanded]")).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(check.getByText("book.resultHash: not checked")).toBeVisible();
  });

  for (const tamper of [
    "stake",
    "signer",
  ] as const satisfies readonly SignedStartTamper[]) {
    test(`a tampered ${tamper} fails check 11`, async ({
      page,
      context,
      fakeVerifyApi,
      solanaVerifyPage,
      playApiBaseUrl,
      verifyApiBaseUrl,
    }) => {
      await pinDrawDomain(context, playApiBaseUrl, verifyApiBaseUrl);
      fakeVerifyApi.answerEvery(SIGNED_START_ROUND_ID, {
        kind: "round",
        body: signedStartRound(tamper),
      });
      await solanaVerifyPage.open(page, SIGNED_START_ROUND_ID);
      await expect(
        page.getByRole("heading", { level: 1, name: MISMATCH }),
      ).toBeVisible();
      await expect(checkHeading(page, CHECK[11])).toContainText(
        "does not match",
      );
    });
  }
});
