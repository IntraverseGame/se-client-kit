// VT-30 (V-46 to V-48): check 20 of a round whose record is in a signed batch,
// in a browser: the root on chain, a record signed and not in a batch yet, a
// forged statement, and a declared incident, each audited with axe.

import type { BrowserContext, Page } from "@playwright/test";

import { auditAccessibility } from "./harness/accessibility.ts";
import { serveEnvironmentConfig } from "./harness/environment-config.ts";
import type { FakeVerifyApi } from "./harness/fake-verify-api.ts";
import { REPORTED_AT, statusIn } from "./harness/verifier-status.ts";
import {
  batchedBody,
  FORGED_STATEMENTS,
  ROOT_REGISTRY,
  serveBatchedChain,
} from "./harness/verify-batched-record.ts";
import {
  expect,
  openEveryCheck,
  test,
  verifyEnvironmentConfig,
  verifyPageBuilt,
  VERIFY_PAGE_NOT_BUILT,
  VERIFY_STATUS_URL,
  verifyUrl,
} from "./harness/verify-page.ts";
import {
  CONFIG_REGISTRY,
  DRAW_REGISTRY,
  ENGINE_SIGNER,
  type Json,
  RECEIVED_AT,
  RECORD_URL,
  SEED_ROUND_ID,
} from "./harness/verify-player-seed-round.ts";

const INCIDENT = {
  kind: "chain",
  declaredAt: "2026-11-27T10:00:00Z",
  endsAt: "2026-11-28T10:00:00Z",
};
const DELAY = "The engine declared a delay in writing records";

type Fixtures = {
  readonly page: Page;
  readonly context: BrowserContext;
  readonly fakeVerifyApi: FakeVerifyApi;
  readonly playApiBaseUrl: string;
  readonly verifyApiBaseUrl: string;
};

const check20 = (page: Page): ReturnType<Page["getByRole"]> =>
  page.getByRole("heading", { level: 3, name: /(?:^|\s)20\. /u });

const open = async (
  { page, context, fakeVerifyApi, playApiBaseUrl, verifyApiBaseUrl }: Fixtures,
  body: Json,
): Promise<{ readonly calls: () => readonly unknown[] }> => {
  await serveEnvironmentConfig(context, {
    ...verifyEnvironmentConfig(playApiBaseUrl, verifyApiBaseUrl),
    runtimeSigner: ENGINE_SIGNER,
    registryDomain: { chainId: 31_337, verifyingContract: CONFIG_REGISTRY },
    drawRegistryDomain: { chainId: 31_337, verifyingContract: DRAW_REGISTRY },
    recordEndpoint: { url: RECORD_URL, chainId: 31_337 },
    recordRootRegistry: ROOT_REGISTRY,
  });
  const chain = await serveBatchedChain(context);
  fakeVerifyApi.answerEvery(SEED_ROUND_ID, { kind: "round", body });
  await page.clock.install({ time: (RECEIVED_AT + 3600) * 1000 });
  await page.goto(verifyUrl(SEED_ROUND_ID));
  await expect(check20(page)).toBeVisible();
  return chain;
};

const audit = async (page: Page): Promise<void> => {
  await openEveryCheck(page);
  expect(await auditAccessibility(page)).toEqual([]);
};

test.beforeAll(() => {
  if (!verifyPageBuilt()) throw new Error(VERIFY_PAGE_NOT_BUILT);
});

test.describe("VT-30: a batched record on the verify page", () => {
  test("matches when its batch's root is on chain, after three calls", async ({
    page,
    context,
    fakeVerifyApi,
    verifyPage: _verifyPage,
    playApiBaseUrl,
    verifyApiBaseUrl,
  }) => {
    const chain = await open(
      { page, context, fakeVerifyApi, playApiBaseUrl, verifyApiBaseUrl },
      batchedBody(),
    );
    await expect(check20(page)).toContainText("matches");
    expect(chain.calls()).toHaveLength(3);
    await audit(page);
    await expect(page.getByText("closed, in batch 12")).toBeVisible();
  });

  test("is not checked, and no failure, while it is signed and not in a batch", async ({
    page,
    context,
    fakeVerifyApi,
    verifyPage: _verifyPage,
    playApiBaseUrl,
    verifyApiBaseUrl,
  }) => {
    await open(
      { page, context, fakeVerifyApi, playApiBaseUrl, verifyApiBaseUrl },
      batchedBody({ proofs: [] }),
    );
    await expect(check20(page)).toContainText("not checked");
    await expect(
      page.getByText("Record signed, not in a batch yet"),
    ).toBeVisible();
    await audit(page);
  });

  test("fails for a forged statement, though the root is on chain", async ({
    page,
    context,
    fakeVerifyApi,
    verifyPage: _verifyPage,
    playApiBaseUrl,
    verifyApiBaseUrl,
  }) => {
    await open(
      { page, context, fakeVerifyApi, playApiBaseUrl, verifyApiBaseUrl },
      batchedBody({ statements: FORGED_STATEMENTS }),
    );
    await expect(check20(page)).toContainText("does not match");
    await audit(page);
    await expect(
      page.getByText("closed statement signature:", { exact: true }),
    ).toBeVisible();
  });

  test("shows a declared incident beside a failure it does not change", async ({
    page,
    context,
    fakeVerifyApi,
    verifyPage: _verifyPage,
    playApiBaseUrl,
    verifyApiBaseUrl,
  }) => {
    await open(
      { page, context, fakeVerifyApi, playApiBaseUrl, verifyApiBaseUrl },
      batchedBody(
        { statements: FORGED_STATEMENTS },
        { recordIncident: INCIDENT },
      ),
    );
    await expect(check20(page)).toContainText("does not match");
    await audit(page);
    await expect(page.getByText(DELAY)).toBeVisible();
  });

  test("lists a declared incident on the status page", async ({
    page,
    fakeVerifyApi,
    verifyPage: _verifyPage,
  }) => {
    fakeVerifyApi.answerStatus({
      kind: "round",
      body: { ...statusIn("ok"), incidents: [INCIDENT] },
    });
    await page.clock.setFixedTime(REPORTED_AT);
    await page.goto(VERIFY_STATUS_URL);
    await expect(page.locator("h1")).toHaveText(
      "The verifier reports no open mismatch",
    );
    await expect(
      page.getByRole("heading", { name: "Declared delays" }),
    ).toBeVisible();
    expect(await auditAccessibility(page)).toEqual([]);
  });
});
