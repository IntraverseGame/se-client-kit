// T-55, the fake Play API's side (W-74): it answers `listGrants` with the grants
// it is scripted with, and with none otherwise (a demo session's answer, never
// an unscripted call); a start with a grant it served must carry the grant's
// stake as its `bet`; a `grants` answer is paged as the document says
// (`pageSize` 1 to 100, default 50, and an opaque `pageToken`; anything else is
// 400); a stale grant, or one it never served, voids the start
// with 422 `FAILED_PRECONDITION`, never a Snapshot. The calls are made by a page
// with `fetch`, as the Wrapper makes them.

import { expect, test } from "./harness/fixtures.ts";
import { grantOf, manyGrants, STAKE } from "./harness/free-bet-grants.ts";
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

  test("pages a list by pageSize and pageToken, 50 to a page by default", async ({
    page,
    fakePlayApi,
  }) => {
    const token = await openSession(page, fakePlayApi);
    const all = manyGrants(120);
    fakePlayApi.answerEvery("listGrants", { kind: "grants", grants: all });
    const read = (query: string) =>
      call(page, `/play/v1/grants${query}`, { method: "GET", token });
    const first = await read("");
    const body = first.body as {
      grants: unknown[];
      nextPageToken?: string;
    };
    expect(first.status).toBe(200);
    expect(body.grants).toEqual(all.slice(0, 50));
    expect(typeof body.nextPageToken).toBe("string");
    const next = await read(
      `?pageToken=${encodeURIComponent(body.nextPageToken ?? "")}`,
    );
    expect(next.body).toMatchObject({ grants: all.slice(50, 100) });
    const last = await read(
      `?pageSize=100&pageToken=${encodeURIComponent(
        (next.body as { nextPageToken: string }).nextPageToken,
      )}`,
    );
    expect(last.body).toEqual({ grants: all.slice(100) });
    expect((await read("?pageSize=100")).body).toMatchObject({
      grants: all.slice(0, 100),
      nextPageToken: expect.any(String),
    });
    expect(fakePlayApi.served.slice(-4).map(entry => entry.query)).toEqual([
      {},
      { pageToken: body.nextPageToken },
      {
        pageSize: "100",
        pageToken: (next.body as { nextPageToken: string }).nextPageToken,
      },
      { pageSize: "100" },
    ]);
    expect(fakePlayApi.takeUnexpected()).toEqual([]);
  });

  test("answers 400 for a page size or a page token the document does not allow", async ({
    page,
    fakePlayApi,
  }) => {
    const token = await openSession(page, fakePlayApi);
    fakePlayApi.answerEvery("listGrants", {
      kind: "grants",
      grants: manyGrants(3),
    });
    const queries = [
      "?pageSize=0",
      "?pageSize=101",
      "?pageSize=x",
      "?pageSize=1.5",
      "?pageSize=",
      "?pageToken=",
      "?pageToken=never-given",
      // A hand-made token in the fake's own format, past the end of the list.
      `?pageToken=${encodeURIComponent("pg+999/&n=999")}`,
      `?pageToken=${encodeURIComponent("pg+0/&n=0")}`,
    ];
    const answers = await Promise.all(
      queries.map(query =>
        call(page, `/play/v1/grants${query}`, { method: "GET", token }),
      ),
    );
    expect(queries.map((query, i) => [query, answers[i]?.status])).toEqual(
      queries.map(query => [query, 400]),
    );
    expect(fakePlayApi.takeUnexpected()).toEqual([]);
  });

  test("accepts a start only with a grant on a page it served", async ({
    page,
    fakePlayApi,
  }) => {
    const token = await openSession(page, fakePlayApi);
    const all = manyGrants(120);
    fakePlayApi.answerEvery("listGrants", { kind: "grants", grants: all });
    fakePlayApi.answerEvery("startRound", {
      kind: "snapshot",
      vector: "coinflip-starting",
    });
    const first = await call(page, "/play/v1/grants?pageSize=100", {
      method: "GET",
      token,
    });
    const served = (first.body as { grants: { grantId: string }[] }).grants;
    expect(served).toHaveLength(100);
    const starts = await Promise.all(
      // The 100th grant was served; the 101st never was.
      [all[99], all[100]].map(grant =>
        call(page, "/play/v1/rounds:start", {
          token,
          body: { ...START, grantId: grant?.grantId },
        }),
      ),
    );
    expect(starts.map(({ status }) => status)).toEqual([200, 422]);
    expect(starts[1]?.body).toMatchObject({ code: "FAILED_PRECONDITION" });
    expect(fakePlayApi.takeUnexpected()).toEqual([]);
  });
});
