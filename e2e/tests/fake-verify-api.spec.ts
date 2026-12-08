// The fake verify API's own tests (specs/verify-page.md, "The e2e fake of the
// verify API"): each answer it scripts, and the canned rounds' shapes. A page makes the calls with
// `fetch`, as the verify page does; the verify page itself is not loaded (its
// browser rows are verify-page.spec.ts).

import type { Page } from "@playwright/test";

import { createFakeVerifyApi } from "./harness/fake-verify-api.ts";
import { changedPaths } from "./harness/json-paths.ts";
import { PAGES_ORIGIN } from "./harness/origins.ts";
import { noActionRound } from "./harness/verify-actions-rounds.ts";
import { expect, test } from "./harness/verify-page.ts";
import {
  KERNEL_V1_VECTOR_SETS,
  matchingRound,
  notEndedRound,
  otherShapeRound,
  refusedRound,
  tamperedRound,
  unknownKernelRound,
  voidedRound,
  UNKNOWN_ROUND_ID,
  VERIFY_ROUND_ID,
} from "./harness/verify-rounds.ts";

test.use({ verifyApiBaseUrl: `${PAGES_ORIGIN}/verify/v1` });

test.beforeEach(async ({ page }) => {
  await page.goto(`${PAGES_ORIGIN}/blank.html`);
});

type Read = {
  readonly status: number;
  readonly contentType: string;
  readonly body: string;
};

/** Reads `<base>/rounds/<roundId>` as the page does (a GET, no credentials). */
const read = (page: Page, roundId: string): Promise<Read> =>
  page.evaluate(
    async target => {
      const response = await fetch(target, {
        method: "GET",
        credentials: "omit",
        cache: "no-store",
      });
      return {
        status: response.status,
        contentType: response.headers.get("content-type") ?? "",
        body: await response.text(),
      };
    },
    `${PAGES_ORIGIN}/verify/v1/rounds/${encodeURIComponent(roundId)}`,
  );

test.describe("the fake verify API", () => {
  test("answers a scripted round with its body as JSON", async ({
    page,
    fakeVerifyApi,
  }) => {
    fakeVerifyApi.answerEvery(VERIFY_ROUND_ID, {
      kind: "round",
      body: matchingRound(),
    });
    const result = await read(page, VERIFY_ROUND_ID);
    expect(result).toMatchObject({
      status: 200,
      contentType: "application/json",
    });
    expect(JSON.parse(result.body)).toMatchObject({
      roundId: VERIFY_ROUND_ID,
      status: "canceled",
    });
    expect(fakeVerifyApi.reads()).toEqual([
      { roundId: VERIFY_ROUND_ID, answered: "round" },
    ]);
  });

  test("answers not found for an id it has no answer for", async ({
    page,
    fakeVerifyApi,
  }) => {
    const result = await read(page, UNKNOWN_ROUND_ID);
    expect(result.status).toBe(404);
    expect(fakeVerifyApi.reads()).toEqual([
      { roundId: UNKNOWN_ROUND_ID, answered: "not-found" },
    ]);
  });

  test("answers a scripted error status and a body that is not JSON", async ({
    page,
    fakeVerifyApi,
  }) => {
    fakeVerifyApi.answer(
      VERIFY_ROUND_ID,
      { kind: "error", status: 503 },
      { kind: "unreadable" },
    );
    expect((await read(page, VERIFY_ROUND_ID)).status).toBe(503);
    const unreadable = await read(page, VERIFY_ROUND_ID);
    expect(unreadable.status).toBe(200);
    expect(() => JSON.parse(unreadable.body)).toThrow();
  });

  test("uses queued answers once, then the standing one", async ({
    page,
    fakeVerifyApi,
  }) => {
    fakeVerifyApi.answerEvery(VERIFY_ROUND_ID, {
      kind: "round",
      body: matchingRound(),
    });
    fakeVerifyApi.answer(VERIFY_ROUND_ID, { kind: "error", status: 500 });
    expect((await read(page, VERIFY_ROUND_ID)).status).toBe(500);
    expect((await read(page, VERIFY_ROUND_ID)).status).toBe(200);
  });

  test("aborts the request when the API is unreachable", async ({
    page,
    fakeVerifyApi,
  }) => {
    fakeVerifyApi.answerEvery(VERIFY_ROUND_ID, { kind: "abort" });
    await expect(read(page, VERIFY_ROUND_ID)).rejects.toThrow();
    expect(fakeVerifyApi.reads()).toEqual([
      { roundId: VERIFY_ROUND_ID, answered: "abort" },
    ]);
  });

  test("records a call it does not know and refuses it", async ({
    context,
    page,
  }) => {
    // Its own fake, on another base: the fixture's fails a test that made an
    // unexpected call, and this test makes one on purpose.
    const fake = createFakeVerifyApi({
      baseUrl: `${PAGES_ORIGIN}/other/verify/v1`,
    });
    await fake.install(context);
    const statuses = await page.evaluate(async origin => {
      const base = `${origin}/other/verify/v1`;
      const post = await fetch(`${base}/rounds/x`, { method: "POST" });
      const extra = await fetch(`${base}/rounds/x/y`);
      const other = await fetch(`${base}/health`);
      return [post.status, extra.status, other.status];
    }, PAGES_ORIGIN);
    expect(statuses).toEqual([400, 400, 400]);
    expect(fake.unexpected()).toEqual([
      "POST /other/verify/v1/rounds/x",
      "GET /other/verify/v1/rounds/x/y",
      "GET /other/verify/v1/health",
    ]);
    expect(fake.reads()).toEqual([]);
  });
});

test.describe("the canned rounds", () => {
  test("hold the vendored round, as the verify API document's fields", () => {
    const round = matchingRound();
    expect(round).toMatchObject({
      roundId: VERIFY_ROUND_ID,
      status: "canceled",
    });
    // The matching round is closed by the vendored signed cancel (V-23).
    expect(round).toMatchObject({
      actions: [{ sequence: 1, kind: "cancel", action: "cancel", path: [] }],
    });
    expect(round).toHaveProperty("transcriptHash");
    expect(noActionRound()["actions"]).toEqual([]);
    expect(noActionRound()).not.toHaveProperty("transcriptHash");
    expect(notEndedRound()["status"]).toBe("active");
    expect(round["kernel"]).toEqual({
      name: "the SuperEngine fairness kernel",
      version: 1,
      vectorSets: [...KERNEL_V1_VECTOR_SETS],
    });
    expect(KERNEL_V1_VECTOR_SETS.slice(4)).toEqual([
      "kernel/public/v1/round-secret-hash",
      "kernel/public/v1/coin-flip-payout",
      "kernel/public/v1/weighted-draw",
      "kernel/public/v1/book-draw",
      "kernel/public/v1/book-table-commitment",
    ]);
    expect(unknownKernelRound()["kernel"]).toMatchObject({ version: 2 });
    expect(changedPaths(matchingRound(), otherShapeRound())).toEqual([
      "game.terms.nodes.0.options",
    ]);
    expect(otherShapeRound()).toMatchObject({
      game: { terms: { nodes: [{ options: 3 }] } },
    });
    expect(voidedRound()).toMatchObject({
      status: "idle",
      voidReason: "ENTROPY_TIMEOUT",
    });
    expect(refusedRound()).toMatchObject({ status: "idle" });
    expect(refusedRound()).not.toHaveProperty("voidReason");
    expect(refusedRound()).toHaveProperty("rejectCode");
  });

  test("a tampered round changes one field of the matching round (check 5: its two reveals)", () => {
    for (const check of [2, 3, 4, 6] as const) {
      const changed = changedPaths(matchingRound(), tamperedRound(check));
      expect(changed, `check ${check}`).toHaveLength(1);
    }
    // The matching round has no reveal; check 5's copy adds both of them.
    expect(changedPaths(matchingRound(), tamperedRound(5))).toEqual(["reveal"]);
    expect(
      Object.keys(tamperedRound(5)["reveal"] as object).toSorted(),
    ).toEqual(["roundSecret", "seed"]);
    expect(matchingRound()).toEqual(matchingRound());
  });
});
