// RFC-009, W-82: `submitPlayerStart`, the sessionless signed start. It sends no
// `Authorization` and never a cookie-bearing credentials mode; it repeats a
// lost response, a timeout, and a retryable 429 or 503 with the same bytes and
// no attempt limit, waiting the `Retry-After`, until the caller's signal
// stops it; any other problem is answered once.

import { beforeEach, describe, expect, it } from "vitest";

import {
  createServerHarness,
  type ServerHarness,
} from "./fixtures/server-harness.ts";
import { BASE_URL } from "./fixtures/session.ts";
import { NetworkError } from "./network-error.ts";
import { submitPlayerStart } from "./operations-submit-player-start.ts";
import type { RequestInitLike } from "./platform.ts";
import type { SubmitPlayerStartRequest } from "./play-api.ts";
import { ProblemError } from "./problem-error.ts";
import { DEFAULT_RETRY_CONFIG } from "./retry.ts";
import { createTransport } from "./transport.ts";

const ROUND = "01928f6e-7b1a-7c3d-8e4f-0a1b2c3d4e5f";
const hex = (byte: string, n: number): string => `0x${byte.repeat(n)}`;

const body: SubmitPlayerStartRequest = {
  commitment: hex("ab", 32),
  fresh: hex("cd", 32),
  typed: "0x",
  signature: hex("11", 65),
};

const answer = {
  receipt: {
    start: hex("01", 32),
    standing: hex("01", 32),
    result: 1,
    receivedAt: 1_800_000_000,
    signature: hex("22", 65),
  },
} as const;
const success = { kind: "success", body: answer } as const;
const unavailable = (status: 429 | 503, retryAfterSeconds?: number) =>
  ({
    kind: "problem",
    status,
    code: "UNAVAILABLE",
    retryable: true,
    ...(retryAfterSeconds === undefined ? {} : { retryAfterSeconds }),
  }) as const;

let h: ServerHarness;
let inits: RequestInitLike[];

beforeEach(() => {
  h = createServerHarness();
  inits = [];
});

const call = (signal?: ServerHarness["cancel"]["signal"]) => {
  const transport = createTransport({
    baseUrl: BASE_URL,
    fetch: (url, init) => {
      inits.push(init);
      return h.server.fetch(url, init);
    },
    clock: h.clock,
  });
  return submitPlayerStart(
    transport,
    ROUND,
    body,
    signal === undefined ? {} : { signal },
  );
};

describe("submitPlayerStart (W-82)", () => {
  it("posts the start to the round's route with no Authorization and credentials omitted", async () => {
    h.server.answer("submitPlayerStart", success);
    const { value, error } = await h.settle(call());
    expect(error).toBeUndefined();
    expect(value?.body).toEqual(answer);
    const [sent] = h.server.served;
    expect(sent?.url).toBe(`${BASE_URL}/rounds/${ROUND}/start`);
    expect(sent?.rawBody).toBe(JSON.stringify(body));
    expect(sent?.headers).not.toHaveProperty("authorization");
    expect(inits[0]?.credentials).toBe("omit");
    expect(inits[0]?.headers).not.toHaveProperty("authorization");
  });

  it("waits the Retry-After before it resends", async () => {
    h.server.answer("submitPlayerStart", unavailable(429, 30), success);
    const pending = call();
    await h.clock.advance(29_000);
    expect(h.server.served).toHaveLength(1);
    const { value, error } = await h.settle(pending, 1_001);
    expect(error).toBeUndefined();
    expect(value?.body).toEqual(answer);
    expect(h.server.served).toHaveLength(2);
  });

  it("repeats the same bytes past the attempt limit, after a lost response and a timeout", async () => {
    const extra = DEFAULT_RETRY_CONFIG.maxAttempts + 3;
    h.server.answer(
      "submitPlayerStart",
      { kind: "network-failure" },
      { kind: "hang" },
      ...Array.from({ length: extra }, () => unavailable(503)),
      success,
    );
    const { value, error } = await h.settle(call(), 120_000);
    expect(error).toBeUndefined();
    expect(value?.body).toEqual(answer);
    expect(h.server.served).toHaveLength(extra + 3);
    expect(new Set(h.server.served.map(s => s.rawBody))).toEqual(
      new Set([JSON.stringify(body)]),
    );
  });

  it("stops when the caller's signal aborts, not by itself", async () => {
    h.server.answer(
      "submitPlayerStart",
      ...Array.from({ length: 20 }, () => unavailable(503)),
    );
    const pending = call(h.cancel.signal);
    await h.clock.advance(60_000);
    expect(h.server.served.length).toBeGreaterThan(
      DEFAULT_RETRY_CONFIG.maxAttempts,
    );
    h.cancel.abort();
    const { error } = await h.settle(pending);
    expect(error).toMatchObject({ reason: "aborted" });
    expect(error).toBeInstanceOf(NetworkError);
  });

  it("waits at least 250 ms between attempts with a zero-delay configuration", async () => {
    const transport = createTransport({
      baseUrl: BASE_URL,
      fetch: h.server.fetch,
      clock: h.clock,
      retry: { maxAttempts: 1, initialDelayMs: 0, maxDelayMs: 0 },
    });
    h.server.answer("submitPlayerStart", unavailable(503), success);
    const pending = submitPlayerStart(transport, ROUND, body);
    await h.clock.advance(249);
    expect(h.server.served).toHaveLength(1);
    const { error } = await h.settle(pending, 1);
    expect(error).toBeUndefined();
    expect(h.server.served).toHaveLength(2);
  });

  it("clamps a huge Retry-After to 60 s", async () => {
    h.server.answer(
      "submitPlayerStart",
      unavailable(503, Number.MAX_SAFE_INTEGER),
      success,
    );
    const pending = call();
    await h.clock.advance(59_000);
    expect(h.server.served).toHaveLength(1);
    const { error } = await h.settle(pending, 1_001);
    expect(error).toBeUndefined();
    expect(h.server.served).toHaveLength(2);
  });

  it("repeats a 503 whose body is not a problem", async () => {
    h.server.answer(
      "submitPlayerStart",
      { kind: "garbage", status: 503 },
      success,
    );
    const { error } = await h.settle(call(), 1_000);
    expect(error).toBeUndefined();
    expect(h.server.served).toHaveLength(2);
  });

  it("waits the Retry-After of a 503 with no problem body", async () => {
    h.server.answer(
      "submitPlayerStart",
      { kind: "garbage", status: 503, retryAfterSeconds: 10 },
      success,
    );
    const pending = call();
    await h.clock.advance(9_000);
    expect(h.server.served).toHaveLength(1);
    const { error } = await h.settle(pending, 1_000);
    expect(error).toBeUndefined();
    expect(h.server.served).toHaveLength(2);
  });

  it("repeats a 429 that says retryable: false", async () => {
    h.server.answer(
      "submitPlayerStart",
      { kind: "problem", status: 429, code: "UNAVAILABLE", retryable: false },
      success,
    );
    const { error } = await h.settle(call(), 1_000);
    expect(error).toBeUndefined();
    expect(h.server.served).toHaveLength(2);
  });

  it("sends no repeat that would start at or after notAfterMs", async () => {
    h.server.answer("submitPlayerStart", unavailable(503, 10), success);
    const transport = createTransport({
      baseUrl: BASE_URL,
      fetch: h.server.fetch,
      clock: h.clock,
    });
    const { error } = await h.settle(
      submitPlayerStart(transport, ROUND, body, {
        notAfterMs: h.clock.now() + 5_000,
      }),
      20_000,
    );
    expect(error).toBeInstanceOf(ProblemError);
    expect(h.server.served).toHaveLength(1);
  });

  it.each([
    [404, "NOT_FOUND", false],
    [409, "CONFLICT", false],
    [500, "INTERNAL", true],
  ] as const)("answers a %s %s once", async (status, code, retryable) => {
    h.server.answer("submitPlayerStart", {
      kind: "problem",
      status,
      code,
      retryable,
    });
    const { error } = await h.settle(call(), 60_000);
    expect(error).toBeInstanceOf(ProblemError);
    expect(h.server.served).toHaveLength(1);
  });
});
