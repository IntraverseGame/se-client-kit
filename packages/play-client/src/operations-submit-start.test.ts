// A book round's signed start (RFC-008; W-80). `submitStart` sends the body
// as the caller built it, byte for byte; a lost response and a retryable
// `UNAVAILABLE` are repeated with the identical bytes, which the document
// answers with the round as it stands; `SECOND_START` and
// `SIGNED_START_FAILED` are `ProblemError`s, sent once; a session-ending `401`
// is never repeated; the token reaches neither the URL nor an error.

import { beforeEach, describe, expect, it } from "vitest";

import { shownForms } from "./fixtures/harness.ts";
import { LONG_WAIT_MS } from "./fixtures/operation-cases.ts";
import { startingSnapshot, submitStartBody } from "./fixtures/play-bodies.ts";
import {
  createServerHarness,
  type ServerHarness,
} from "./fixtures/server-harness.ts";
import { BASE_URL, FIXTURE_TOKEN } from "./fixtures/session.ts";
import { submitStart } from "./operations-submit-start.ts";
import { ProblemError } from "./problem-error.ts";
import { endsSession } from "./problem.ts";

let h: ServerHarness;

beforeEach(() => {
  h = createServerHarness();
});

const success = { kind: "success", body: startingSnapshot } as const;

const send = (): Promise<unknown> =>
  submitStart(h.transport, submitStartBody, h.auth);

describe("submitStart (W-80)", () => {
  it("posts the signed start to rounds:submitStart byte for byte, unread", async () => {
    h.server.answer("submitStart", success);
    const { error } = await h.settle(send());
    expect(error).toBeUndefined();
    const [sent] = h.server.served;
    expect(h.server.served).toHaveLength(1);
    expect(sent?.method).toBe("POST");
    expect(sent?.url).toBe(`${BASE_URL}/rounds:submitStart`);
    expect(sent?.rawBody).toBe(JSON.stringify(submitStartBody));
    // The placeholders' mixed case reaches the server as given.
    expect(sent?.body).toEqual(submitStartBody);
  });

  it.each([
    ["a lost response", { kind: "network-failure" } as const],
    [
      "a retryable 503 UNAVAILABLE",
      {
        kind: "problem",
        status: 503,
        code: "UNAVAILABLE",
        retryable: true,
      } as const,
    ],
  ])("repeats the identical bytes after %s", async (_name, failure) => {
    h.server.answer("submitStart", failure, success);
    const { error } = await h.settle(send(), LONG_WAIT_MS);
    expect(error).toBeUndefined();
    const [first, second] = h.server.served;
    expect(h.server.served).toHaveLength(2);
    expect(first?.rawBody).toBe(JSON.stringify(submitStartBody));
    expect(second?.rawBody).toBe(first?.rawBody);
    expect(second?.headers).toEqual(first?.headers);
  });

  // `start` answers this problem once; only the `idempotent` class (the
  // document's answer to an identical resend) repeats it.
  it("repeats the identical bytes after a retryable PREPARATION_TIMEOUT", async () => {
    h.server.answer(
      "submitStart",
      {
        kind: "problem",
        status: 503,
        code: "PREPARATION_TIMEOUT",
        retryable: true,
      },
      success,
    );
    const { error } = await h.settle(send(), LONG_WAIT_MS);
    expect(error).toBeUndefined();
    const [first, second] = h.server.served;
    expect(h.server.served).toHaveLength(2);
    expect(second?.rawBody).toBe(first?.rawBody);
    expect(second?.headers).toEqual(first?.headers);
  });

  it.each(["SECOND_START", "SIGNED_START_FAILED"])(
    "surfaces a 422 %s as a ProblemError, sent once",
    async code => {
      h.server.answer(
        "submitStart",
        { kind: "problem", status: 422, code, retryable: false },
        success,
      );
      const { error } = await h.settle(send(), LONG_WAIT_MS);
      expect(error).toBeInstanceOf(ProblemError);
      expect((error as ProblemError).problem).toMatchObject({
        status: 422,
        code,
        retryable: false,
      });
      expect(h.server.served).toHaveLength(1);
    },
  );

  it.each(["UNAUTHENTICATED", "SESSION_EXPIRED", "SESSION_REVOKED"])(
    "ends the session on a 401 %s and never repeats it",
    async code => {
      // Even when the problem claims to be retryable.
      h.server.answer(
        "submitStart",
        { kind: "problem", status: 401, code, retryable: true },
        success,
      );
      const { error } = await h.settle(send(), LONG_WAIT_MS);
      expect(endsSession((error as ProblemError).problem)).toBe(true);
      expect(h.server.served).toHaveLength(1);
    },
  );

  it("never puts the token in its URL or an error", async () => {
    h.server.answer("submitStart", {
      kind: "problem",
      status: 422,
      code: "SECOND_START",
      retryable: false,
    });
    const { error } = await h.settle(send(), LONG_WAIT_MS);
    expect(h.server.served[0]?.url).not.toContain(FIXTURE_TOKEN);
    for (const form of shownForms(error)) {
      expect(form).not.toContain(FIXTURE_TOKEN);
    }
  });
});
