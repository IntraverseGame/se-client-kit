// T-94 (W-103), on each engine the suite runs: the Wrapper closes the session
// when the player leaves. The lobby control and a page leave each produce
// exactly one close, with the session's token, and nothing else is sent with
// that token afterwards; the lobby's navigation never waits on the answer for
// long, and happens whatever it is; a close answered `401 SESSION_REVOKED`
// shows no error; a page restored from the back/forward cache after a close
// shows the session-ended state and makes no call.

import type { BrowserContext, Frame, Page } from "@playwright/test";

import { environmentConfig } from "./harness/environment-config.ts";
import type { FakePlayApi } from "./harness/fake-play-types.ts";
import { expect, test } from "./harness/fixtures.ts";
import {
  embedWrapper,
  OPERATOR_LINKS,
  serveListing,
} from "./harness/operator-page.ts";
import {
  launch,
  servedFor,
  statusHeading,
  TEXT,
  WRAPPER_PAGE,
} from "./harness/wrapper-page.ts";

const closes = (fake: FakePlayApi) => servedFor(fake, "closeSession");

/** The operator's page with the Wrapper at `idle`, its links on the operator. */
const embedIdle = async (
  page: Page,
  context: BrowserContext,
  fake: FakePlayApi,
  playApiBaseUrl: string,
): Promise<Frame> => {
  await serveListing(context, environmentConfig(playApiBaseUrl));
  fake.answerEvery("getSnapshot", {
    kind: "snapshot",
    vector: "coinflip-idle",
    links: OPERATOR_LINKS,
  });
  const frame = await embedWrapper(page, fake.launchUrl(WRAPPER_PAGE));
  await expect(frame.locator(".se-status h1")).toHaveText(TEXT.idle);
  return frame;
};

const clickLobby = async (frame: Frame): Promise<void> => {
  await frame.getByRole("button", { name: TEXT.menu }).click();
  await frame.getByRole("link", { name: TEXT.lobby }).click();
};

/**
 * Notes each `sessions:close` fetch the Wrapper makes in its tab's storage:
 * method, `keepalive`, and `Authorization` header. An engine does not always
 * show the server a request that outlives its page (Chromium's is not routed),
 * so the page's own record is what proves the call.
 */
const recordCloseFetches = async (context: BrowserContext): Promise<void> => {
  await context.addInitScript(() => {
    if (location.pathname !== "/") return;
    const send = globalThis.fetch.bind(globalThis);
    globalThis.fetch = (input, init) => {
      if (String(input).endsWith("/sessions:close")) {
        const notes = JSON.parse(sessionStorage.getItem("e2e.closes") ?? "[]");
        notes.push({
          method: init?.method,
          keepalive: init?.keepalive,
          authorization: new Headers(init?.headers).get("authorization"),
        });
        sessionStorage.setItem("e2e.closes", JSON.stringify(notes));
      }
      return send(input, init);
    };
  });
};

/** The notes, read and cleared, so the token is not left in the storage. */
const takeCloseNotes = (page: Page | Frame): Promise<unknown> =>
  page.evaluate(() => {
    const notes: unknown = JSON.parse(
      sessionStorage.getItem("e2e.closes") ?? "[]",
    );
    sessionStorage.removeItem("e2e.closes");
    return notes;
  });

/** The `Authorization` value of the play token the fake issued first. */
const firstBearer = (fake: FakePlayApi): string =>
  `Bearer ${fake.secrets().find(secret => secret.label === "play token 0")?.value}`;

/** Every call the fake served after the close: none may use the token. */
const afterClose = (fake: FakePlayApi): readonly (string | undefined)[] => {
  const at = fake.served.findIndex(call => call.operationId === "closeSession");
  return fake.served.slice(at + 1).map(call => call.operationId);
};

test.describe("T-94: the session's close when the player leaves (W-103)", () => {
  test("the lobby control sends one close with the token, then navigates", async ({
    page,
    context,
    fakePlayApi,
    playApiBaseUrl,
  }) => {
    const frame = await embedIdle(page, context, fakePlayApi, playApiBaseUrl);
    await clickLobby(frame);
    await page.waitForURL(OPERATOR_LINKS.lobby);
    await expect(page.getByRole("heading")).toHaveText("Fake operator lobby");
    const [close, ...more] = closes(fakePlayApi);
    expect(more).toEqual([]);
    expect(close).toMatchObject({
      method: "post",
      authorized: true,
      tokenIndex: 0,
      body: undefined,
      hasCookie: false,
    });
    expect(afterClose(fakePlayApi)).toEqual([]);
  });

  test("a close answered 401 SESSION_REVOKED shows no error", async ({
    page,
    context,
    fakePlayApi,
    playApiBaseUrl,
  }) => {
    const frame = await embedIdle(page, context, fakePlayApi, playApiBaseUrl);
    fakePlayApi.answer("closeSession", {
      kind: "own-problem",
      code: "SESSION_REVOKED",
      status: 401,
    });
    // The lobby answers 204, so the page stays where it is, to be read.
    await context.route(OPERATOR_LINKS.lobby, route =>
      route.fulfill({ status: 204 }),
    );
    await clickLobby(frame);
    await expect.poll(() => closes(fakePlayApi).length).toBe(1);
    await expect(frame.locator('.se-overlay[data-form="cover"] h1')).toHaveText(
      TEXT.sessionEnded,
    );
    // The ended state is the whole of what shows: no error heading or panel.
    await expect(frame.getByText(TEXT.error)).toHaveCount(0);
    await expect(frame.locator('[role="alert"]')).toContainText(
      TEXT.sessionEnded,
    );
    expect(servedFor(fakePlayApi, "redeemLaunchCode")).toHaveLength(1);
    expect(afterClose(fakePlayApi)).toEqual([]);
  });

  test("the navigation does not wait for a close that is never answered", async ({
    page,
    context,
    fakePlayApi,
    playApiBaseUrl,
  }) => {
    const frame = await embedIdle(page, context, fakePlayApi, playApiBaseUrl);
    fakePlayApi.answer("closeSession", { kind: "hang" });
    await clickLobby(frame);
    await page.waitForURL(OPERATOR_LINKS.lobby);
    expect(closes(fakePlayApi)).toHaveLength(1);
  });

  test("the navigation happens when the close fails, and it is not repeated", async ({
    page,
    context,
    fakePlayApi,
    playApiBaseUrl,
  }) => {
    const frame = await embedIdle(page, context, fakePlayApi, playApiBaseUrl);
    fakePlayApi.answer("closeSession", {
      kind: "own-problem",
      code: "UNAVAILABLE",
      status: 503,
    });
    await clickLobby(frame);
    await page.waitForURL(OPERATOR_LINKS.lobby);
    await expect(page.getByRole("heading")).toHaveText("Fake operator lobby");
    expect(closes(fakePlayApi)).toHaveLength(1);
    expect(afterClose(fakePlayApi)).toEqual([]);
  });

  test("the lobby and a page leave together send one close", async ({
    page,
    context,
    fakePlayApi,
    playApiBaseUrl,
  }) => {
    await recordCloseFetches(context);
    const frame = await embedIdle(page, context, fakePlayApi, playApiBaseUrl);
    // The lobby answers 204, so the page stays where it is, to be read.
    await context.route(OPERATOR_LINKS.lobby, route =>
      route.fulfill({ status: 204 }),
    );
    await clickLobby(frame);
    await expect.poll(() => closes(fakePlayApi).length).toBe(1);
    await frame.evaluate(() => {
      globalThis.dispatchEvent(new PageTransitionEvent("pagehide"));
    });
    // The Wrapper's own record: the lobby's close, and no second one.
    expect(await takeCloseNotes(frame)).toEqual([
      {
        method: "POST",
        keepalive: true,
        authorization: firstBearer(fakePlayApi),
      },
    ]);
    expect(closes(fakePlayApi)).toHaveLength(1);
  });

  // The page's own record of the close it sent as it was left: an engine does
  // not always show the server a request that outlives its page (Chromium's
  // is not routed), so the page notes the call, in its tab's storage.
  test("a page leave sends one close, with keepalive and the token", async ({
    context,
    page,
    fakePlayApi,
  }) => {
    await recordCloseFetches(context);
    fakePlayApi.answerEvery("getSnapshot", {
      kind: "snapshot",
      vector: "coinflip-idle",
    });
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    await page.goto(`${WRAPPER_PAGE}environment-config.json`);
    expect(await takeCloseNotes(page)).toEqual([
      {
        method: "POST",
        keepalive: true,
        authorization: firstBearer(fakePlayApi),
      },
    ]);
  });

  test("a page restored from the cache after a close shows the ended session and calls nothing", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answerEvery("getSnapshot", {
      kind: "snapshot",
      vector: "coinflip-idle",
    });
    await launch(page, fakePlayApi);
    await expect(statusHeading(page)).toHaveText(TEXT.idle);
    // The events the browser fires when the page enters and leaves its cache.
    await page.evaluate(() => {
      globalThis.dispatchEvent(
        new PageTransitionEvent("pagehide", { persisted: true }),
      );
    });
    await expect.poll(() => closes(fakePlayApi).length).toBe(1);
    await page.evaluate(() => {
      globalThis.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      );
    });
    await expect(page.locator('.se-overlay[data-form="cover"] h1')).toHaveText(
      TEXT.sessionEnded,
    );
    expect(afterClose(fakePlayApi)).toEqual([]);
    expect(closes(fakePlayApi)).toHaveLength(1);
  });
});
