// `closeSession` (W-103): a POST of the document's close route with the play
// token and no body, once, answering a typed result that never carries the
// token: `ended` for `200` and for `401 SESSION_REVOKED` or `SESSION_EXPIRED`
// on a token before its deadline, `unconfirmed` for `401 UNAUTHENTICATED`,
// `failed` for everything else.

import { beforeEach, describe, expect, it } from "vitest";

import {
  createServerHarness,
  type ServerHarness,
} from "./fixtures/server-harness.ts";
import { BASE_URL, FIXTURE_TOKEN } from "./fixtures/session.ts";
import { closeSession } from "./operations-close.ts";
import type { RequestInitLike } from "./platform.ts";
import { createTransport } from "./transport.ts";

let h: ServerHarness;

beforeEach(() => {
  h = createServerHarness();
});

const close = (tokenLive = true) =>
  h.settle(
    closeSession(h.transport, { ...h.auth, tokenLive: () => tokenLive }),
  );

describe("closeSession", () => {
  it("presents the token, sends no body, and is ended by a 200", async () => {
    h.server.answer("closeSession", {
      kind: "success",
      body: { status: "closed" },
    });
    expect((await close()).value).toBe("ended");
    expect(h.server.served).toEqual([
      {
        operationId: "closeSession",
        url: `${BASE_URL}/sessions:close`,
        method: "POST",
        headers: {
          accept: "application/json, application/problem+json",
          authorization: `Bearer ${FIXTURE_TOKEN}`,
        },
        body: undefined,
        rawBody: undefined,
      },
    ]);
  });

  it.each(["SESSION_REVOKED", "SESSION_EXPIRED"] as const)(
    "is ended by a 401 %s on a token before its deadline, and confirms nothing past it",
    async code => {
      h.server.answer(
        "closeSession",
        { kind: "problem", status: 401, code, retryable: false },
        { kind: "problem", status: 401, code, retryable: false },
      );
      expect((await close(true)).value).toBe("ended");
      expect((await close(false)).value).toBe("failed");
    },
  );

  it("leaves a 401 on a token a refresh replaced unconfirmed", async () => {
    h.server.answer("closeSession", {
      kind: "problem",
      status: 401,
      code: "SESSION_REVOKED",
      retryable: false,
    });
    const answer = await h.settle(
      closeSession(h.transport, {
        ...h.auth,
        tokenLive: () => true,
        superseded: () => true,
      }),
    );
    expect(answer.value).toBe("unconfirmed");
  });

  it("leaves a 401 UNAUTHENTICATED unconfirmed", async () => {
    h.server.answer("closeSession", {
      kind: "problem",
      status: 401,
      code: "UNAUTHENTICATED",
      retryable: false,
    });
    expect((await close()).value).toBe("unconfirmed");
  });

  it.each([
    ["a 503, retryable", 503, "UNAVAILABLE", true],
    ["a 501", 501, "UNIMPLEMENTED", false],
    ["a 500", 500, "INTERNAL", false],
  ] as const)(
    "fails on %s, and sends once",
    async (_name, status, code, retryable) => {
      h.server.answer("closeSession", {
        kind: "problem",
        status,
        code,
        retryable,
      });
      expect((await close()).value).toBe("failed");
      expect(h.server.served).toHaveLength(1);
    },
  );

  it("fails on a lost response and never rejects", async () => {
    h.server.answer("closeSession", { kind: "network-failure" });
    expect(await close()).toEqual({ value: "failed" });
  });

  it("sets keepalive on the fetch only when asked", async () => {
    const inits: RequestInitLike[] = [];
    const transport = createTransport({
      baseUrl: BASE_URL,
      clock: h.clock,
      fetch: (url, init) => {
        inits.push(init);
        return h.server.fetch(url, init);
      },
    });
    h.server.answer(
      "closeSession",
      { kind: "success", body: { status: "closed" } },
      { kind: "success", body: { status: "closed" } },
    );
    const options = { ...h.auth, tokenLive: () => true };
    await closeSession(transport, options);
    await closeSession(transport, { ...options, keepalive: true });
    expect(inits.map(init => init.keepalive)).toEqual([undefined, true]);
  });
});
