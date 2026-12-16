// VT-25 (V-36 to V-40, RFC-009): the verify page's checks 12 to 20 of a
// `player-seed` round, in a browser, against the fake verify API serving the
// config round of the vendored `player-start/v2` `typed-0-bytes` vector
// (verify-player-seed-round.ts, which says why no book round is built) and a
// fake record endpoint: with the player's evidence in the link's fragment (read,
// then removed from the address bar, and in no request, V-36) and without it;
// the record matching, not written yet (inside the 25 hours of the receipt),
// never written (after them), and differing from the evidence (V-39).
import type { BrowserContext, Page } from "@playwright/test";

import { serveEnvironmentConfig } from "./harness/environment-config.ts";
import { demoEvidence, demoSeedBody } from "./harness/verify-demo-round.ts";
import {
  expect,
  test,
  verifyEnvironmentConfig,
  verifyPageBuilt,
  VERIFY_PAGE_NOT_BUILT,
  verifyUrl,
} from "./harness/verify-page.ts";
import {
  ACTION_KEY,
  CONFIG_REGISTRY,
  DRAW_REGISTRY,
  ENGINE_SIGNER,
  fragmentOf,
  playerEvidence,
  playerSeedBody,
  RECEIVED_AT,
  RECORD_HASH,
  RECORD_WINDOW_HOURS,
  RECORD_URL,
  recordAnswer,
  SEED_ROUND_ID,
  serveRecordEndpoint,
} from "./harness/verify-player-seed-round.ts";

test.beforeAll(() => {
  if (!verifyPageBuilt()) throw new Error(VERIFY_PAGE_NOT_BUILT);
});

const pin = (
  context: BrowserContext,
  playApiBaseUrl: string,
  verifyApiBaseUrl: string,
): Promise<void> =>
  serveEnvironmentConfig(context, {
    ...verifyEnvironmentConfig(playApiBaseUrl, verifyApiBaseUrl),
    runtimeSigner: ENGINE_SIGNER,
    registryDomain: { chainId: 31337, verifyingContract: CONFIG_REGISTRY },
    drawRegistryDomain: { chainId: 31337, verifyingContract: DRAW_REGISTRY },
    recordEndpoint: { url: RECORD_URL, chainId: 31337 },
  });

const heading = (page: Page, n: number): ReturnType<Page["getByRole"]> =>
  page.getByRole("heading", {
    level: 3,
    name: new RegExp(`(?:^|\\s)${n}\\. `, "u"),
  });

type Setup = {
  readonly record: string;
  readonly evidence: boolean;
  /** The page's clock, seconds since the epoch. */
  readonly now?: number;
};

const open = async (
  {
    page,
    context,
    fakeVerifyApi,
    playApiBaseUrl,
    verifyApiBaseUrl,
  }: {
    page: Page;
    context: BrowserContext;
    fakeVerifyApi: { answerEvery: (id: string, answer: never) => void };
    playApiBaseUrl: string;
    verifyApiBaseUrl: string;
  },
  { record, evidence, now }: Setup,
): Promise<readonly string[]> => {
  const urls: string[] = [];
  context.on("request", request => {
    urls.push(request.url());
  });
  await pin(context, playApiBaseUrl, verifyApiBaseUrl);
  await serveRecordEndpoint(context, record);
  fakeVerifyApi.answerEvery(SEED_ROUND_ID, {
    kind: "round",
    body: playerSeedBody(),
  } as never);
  if (now !== undefined) await page.clock.install({ time: now * 1000 });
  const fragment = evidence ? `#${fragmentOf(playerEvidence())}` : "";
  await page.goto(`${verifyUrl(SEED_ROUND_ID)}${fragment}`);
  await expect(heading(page, 12)).toBeVisible();
  return urls;
};

const MATCHING = (): string => recordAnswer(1, RECORD_HASH(), ACTION_KEY());

test.describe("VT-25: a player-seed round on the verify page", () => {
  test("with the evidence: checks 12 to 17, 19 and 20 match; the fragment is read, removed, and sent nowhere", async ({
    page,
    context,
    fakeVerifyApi,
    verifyPage: _verifyPage,
    playApiBaseUrl,
    verifyApiBaseUrl,
  }) => {
    const urls = await open(
      { page, context, fakeVerifyApi, playApiBaseUrl, verifyApiBaseUrl },
      { record: MATCHING(), evidence: true },
    );
    await Promise.all(
      [12, 13, 14, 15, 16, 17, 19, 20].map(n =>
        expect(heading(page, n)).toContainText("matches"),
      ),
    );
    await expect(heading(page, 18)).toContainText("does not apply");
    expect(new URL(page.url()).hash).toBe("");
    for (const url of urls) expect(url).not.toContain("se.evidence");
  });

  test("without the evidence: the round is checked from the verify API's body, check 19 is not run", async ({
    page,
    context,
    fakeVerifyApi,
    verifyPage: _verifyPage,
    playApiBaseUrl,
    verifyApiBaseUrl,
  }) => {
    await open(
      { page, context, fakeVerifyApi, playApiBaseUrl, verifyApiBaseUrl },
      { record: MATCHING(), evidence: false },
    );
    await expect(heading(page, 12)).toContainText("matches");
    await expect(heading(page, 19)).toContainText("not checked");
  });

  test("a record not written yet, inside the 25 hours of the receipt, is not a failure", async ({
    page,
    context,
    fakeVerifyApi,
    verifyPage: _verifyPage,
    playApiBaseUrl,
    verifyApiBaseUrl,
  }) => {
    await open(
      { page, context, fakeVerifyApi, playApiBaseUrl, verifyApiBaseUrl },
      {
        record: recordAnswer(0, `0x${"00".repeat(32)}`, `0x${"00".repeat(20)}`),
        evidence: true,
        now: RECEIVED_AT + 3600,
      },
    );
    await expect(heading(page, 20)).toContainText("not checked");
    await expect(page.getByText("Record not written yet")).toBeVisible();
  });

  test("no record after the 25 hours fails check 20", async ({
    page,
    context,
    fakeVerifyApi,
    verifyPage: _verifyPage,
    playApiBaseUrl,
    verifyApiBaseUrl,
  }) => {
    await open(
      { page, context, fakeVerifyApi, playApiBaseUrl, verifyApiBaseUrl },
      {
        record: recordAnswer(0, `0x${"00".repeat(32)}`, `0x${"00".repeat(20)}`),
        evidence: true,
        now: RECEIVED_AT + RECORD_WINDOW_HOURS * 3600 + 1,
      },
    );
    await expect(heading(page, 20)).toContainText("does not match");
  });

  test("a record that differs from the evidence fails check 20", async ({
    page,
    context,
    fakeVerifyApi,
    verifyPage: _verifyPage,
    playApiBaseUrl,
    verifyApiBaseUrl,
  }) => {
    await open(
      { page, context, fakeVerifyApi, playApiBaseUrl, verifyApiBaseUrl },
      {
        record: recordAnswer(1, `0x${"ab".repeat(32)}`, ACTION_KEY()),
        evidence: true,
      },
    );
    await expect(heading(page, 20)).toContainText("does not match");
    await expect(heading(page, 12)).toContainText("matches");
  });
});

test.describe("VT-25: a demo round on the verify page (ADR-076, ADR-021)", () => {
  test("is labelled, checked under the demo signer and domain, and check 20 is not run", async ({
    page,
    context,
    fakeVerifyApi,
    verifyPage: _verifyPage,
    playApiBaseUrl,
    verifyApiBaseUrl,
  }) => {
    // The real signer is another address; the vectors' key is the demo signer.
    await serveEnvironmentConfig(context, {
      ...verifyEnvironmentConfig(playApiBaseUrl, verifyApiBaseUrl),
      runtimeSigner: `0x${"5e".repeat(20)}`,
      demoSigner: ENGINE_SIGNER,
      registryDomain: { chainId: 31337, verifyingContract: CONFIG_REGISTRY },
      drawRegistryDomain: { chainId: 31337, verifyingContract: DRAW_REGISTRY },
      recordEndpoint: { url: RECORD_URL, chainId: 31337 },
    });
    await serveRecordEndpoint(
      context,
      recordAnswer(0, `0x${"00".repeat(32)}`, `0x${"00".repeat(20)}`),
    );
    fakeVerifyApi.answerEvery(SEED_ROUND_ID, {
      kind: "round",
      body: demoSeedBody(),
    } as never);
    await page.goto(
      `${verifyUrl(SEED_ROUND_ID)}#${fragmentOf(demoEvidence())}`,
    );
    await expect(heading(page, 12)).toContainText("matches");
    await expect(
      page.getByText("Demo round (play money, not recorded on chain)"),
    ).toBeVisible();
    await expect(heading(page, 20)).toContainText("not checked");
    await expect(
      page.getByText("Demo round, not recorded on chain"),
    ).toBeVisible();
  });
});
