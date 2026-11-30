// T-55, the fake Play API's side (W-74): it answers `listGrants` with the grants
// it is scripted with, and with none otherwise (a demo session's answer, never
// an unscripted call); a start with a grant it served must carry the grant's
// stake as its `bet`; a stale grant, or one it never served, voids the start
// with 422 `FAILED_PRECONDITION`, never a Snapshot. The calls are made by a page
// with `fetch`, as the Wrapper makes them.

import { expect, test } from "./harness/fixtures.ts";
import { grantOf, STAKE } from "./harness/free-bet-grants.ts";
import { PAGES_ORIGIN } from "./harness/origins.ts";
import { call, openSession } from "./harness/play-calls.ts";

test.use({ playApiBaseUrl: `${PAGES_ORIGIN}/play/v1` });

test.beforeEach(async ({ page }) => {
  await page.goto(`${PAGES_ORIGIN}/blank.html`);
});

const GRANT = grantOf("0d", 2);
const START = {
  idempotencyKey: "0192e4b0-0000-7000-8000-0000000000d2",
  bet: { value: STAKE.value, unit: STAKE.unit },
  actionKey: `0x${"a".repeat(40)}`,
};

test.describe("the fake Play API and free-bet grants (T-55)", () => {
  test("answers no grants when none is scripted, and the scripted ones when they are", async ({
    page,
    fakePlayApi,
  }) => {
    const token = await openSession(page, fakePlayApi);
    const none = await call(page, "/play/v1/grants", { method: "GET", token });
    expect(none.status).toBe(200);
    expect(none.cacheControl).toBe("no-store");
    expect(none.body).toEqual({ grants: [] });
    fakePlayApi.answer("listGrants", { kind: "grants", grants: [GRANT] });
    const some = await call(page, "/play/v1/grants", { method: "GET", token });
    expect(some.body).toEqual({ grants: [GRANT] });
    expect(fakePlayApi.takeUnexpected()).toEqual([]);
  });

  test("starts a free bet at the grant's stake, and a start with no grant as before", async ({
    page,
    fakePlayApi,
  }) => {
    const token = await openSession(page, fakePlayApi);
    fakePlayApi.answer("listGrants", { kind: "grants", grants: [GRANT] });
    await call(page, "/play/v1/grants", { method: "GET", token });
    fakePlayApi.answerEvery("startRound", {
      kind: "snapshot",
      vector: "coinflip-starting",
    });
    const free = await call(page, "/play/v1/rounds:start", {
      token,
      body: { ...START, grantId: GRANT.grantId },
    });
    expect(free.status).toBe(200);
    const paid = await call(page, "/play/v1/rounds:start", {
      token,
      body: START,
    });
    expect(paid.status).toBe(200);
    expect(fakePlayApi.takeUnexpected()).toEqual([]);
  });

  test("refuses a free-bet start whose bet is not the grant's stake, as an unexpected call", async ({
    page,
    fakePlayApi,
  }) => {
    const token = await openSession(page, fakePlayApi);
    fakePlayApi.answer("listGrants", { kind: "grants", grants: [GRANT] });
    await call(page, "/play/v1/grants", { method: "GET", token });
    const refused = await call(page, "/play/v1/rounds:start", {
      token,
      body: {
        ...START,
        bet: { value: `${STAKE.value}0`, unit: STAKE.unit },
        grantId: GRANT.grantId,
      },
    });
    expect(refused.status).toBe(400);
    expect(fakePlayApi.takeUnexpected()).toEqual([
      "startRound: the bet is not the grant's stake",
    ]);
  });

  test("voids a start with a stale grant, or one it never served: 422 FAILED_PRECONDITION", async ({
    page,
    fakePlayApi,
  }) => {
    const token = await openSession(page, fakePlayApi);
    fakePlayApi.answer("listGrants", { kind: "grants", grants: [GRANT] });
    await call(page, "/play/v1/grants", { method: "GET", token });
    fakePlayApi.staleGrant(GRANT.grantId);
    const voided = await Promise.all(
      [GRANT.grantId, grantOf("0f", 1).grantId].map(grantId =>
        call(page, "/play/v1/rounds:start", {
          token,
          body: { ...START, grantId },
        }),
      ),
    );
    expect(voided.map(({ status }) => status)).toEqual([422, 422]);
    for (const { body } of voided) {
      expect(body).toMatchObject({ code: "FAILED_PRECONDITION" });
    }
    // 422 is a status the start lists: the document's answer, not unscripted.
    expect(fakePlayApi.takeUnexpected()).toEqual([]);
  });
});
