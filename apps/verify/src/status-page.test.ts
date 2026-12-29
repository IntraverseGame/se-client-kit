// VT-27: the status page's controller (V-43, V-45), on a clock moved by hand.

import { describe, expect, it } from "vitest";

import { configDocument } from "./fixtures/page.ts";
import {
  type Answer,
  deferred,
  json,
  offline,
  ok,
  problem,
  setup,
} from "./fixtures/status-page.ts";
import { statusBody, SWEPT_AT } from "./fixtures/status.ts";
import { SWEEP_MAX_AGE_MS } from "./status-body.ts";
import { STATUS_CURRENT_MS, STATUS_POLL_MS } from "./status-page.ts";

describe("the status read (V-43)", () => {
  it("reads the status of the configured API, with no credential", async () => {
    const s = setup();
    await s.begin();
    expect(s.reads).toHaveLength(1);
    expect(s.reads[0]).toMatchObject({ method: "GET", credentials: "omit" });
    expect(s.kind()).toBe("answered");
    expect(s.age()).toBe(0);
    expect(s.shown.every(({ focus }) => !focus)).toBe(true);
  });

  it.each<readonly [string, Answer]>([
    ["a 503", problem],
    ["a 429", json({}, 429)],
    ["a failed request", offline],
    ["a body that is not JSON", () => Promise.resolve(new Response("{ no"))],
    ["a malformed body", json({ state: "ok" })],
    ["an unknown state", json(statusBody({ state: "fine" }))],
  ])("is unavailable for %s", async (_name, answer) => {
    const s = setup();
    s.answerWith(answer);
    await s.begin();
    expect(s.shown.at(-1)?.state).toEqual({ kind: "unavailable" });
    expect(s.age()).toBeUndefined();
  });

  it.each([
    ["within 48 hours of the last full check", 0, false],
    ["past 48 hours of the last full check", 1, true],
  ])("judges an answer read %s", async (_name, past, outdated) => {
    const s = setup();
    s.time.jump(Date.parse(SWEPT_AT) + SWEEP_MAX_AGE_MS + past - s.time.now());
    const asOf = new Date(s.time.now()).toISOString();
    s.answerWith(json(statusBody({ asOf })));
    await s.begin();
    expect(s.shown.at(-1)?.state).toMatchObject({ kind: "answered", outdated });
  });

  it("is unavailable when no answer comes in time", async () => {
    const s = setup();
    s.answerWith(deferred().answer);
    await s.begin();
    await s.time.advance(15_000);
    expect(s.kind()).toBe("unavailable");
  });

  it("drops the last answer at the first failure and keeps its age", async () => {
    const s = setup();
    await s.begin();
    s.answerWith(problem);
    await s.time.advance(STATUS_POLL_MS);
    expect(s.shown.at(-1)?.state).toEqual({ kind: "unavailable" });
    expect(s.age()).toBe(STATUS_POLL_MS);
    s.answerWith(ok);
    await s.time.advance(STATUS_POLL_MS);
    expect(s.kind()).toBe("answered");
    expect(s.age()).toBe(0);
  });
});

describe("the polling (V-45)", () => {
  it("reads again every 30 s and moves the age in between", async () => {
    const s = setup();
    await s.begin();
    await s.time.advance(STATUS_POLL_MS - 1);
    expect(s.reads).toHaveLength(1);
    expect(s.age()).toBe(25_000);
    await s.time.advance(1);
    expect(s.reads).toHaveLength(2);
    await s.time.advance(STATUS_POLL_MS * 3);
    expect(s.reads).toHaveLength(5);
  });

  it("never has two requests in flight", async () => {
    const s = setup();
    const slow = deferred();
    s.answerWith(slow.answer);
    await s.begin();
    s.time.jump(STATUS_POLL_MS * 2);
    s.page.visibilityChanged();
    await s.page.retry();
    expect(s.reads).toHaveLength(1);
    s.answerWith(ok);
    slow.release();
    await s.time.settle();
    expect(s.kind()).toBe("answered");
    expect(s.reads).toHaveLength(2);
  });

  it("counts an answer's age from its request", async () => {
    const s = setup();
    const slow = deferred();
    s.answerWith(slow.answer);
    await s.begin();
    s.time.jump(10_000);
    slow.release();
    await s.time.settle();
    expect(s.kind()).toBe("answered");
    expect(s.age()).toBe(10_000);
  });

  it.each([8 * 3_600_000, -8 * 3_600_000])(
    "reads again instead of showing an answer the clock moved %d ms past",
    async ms => {
      const s = setup();
      const slow = deferred();
      s.answerWith(slow.answer);
      await s.begin();
      s.time.jump(ms);
      slow.release();
      await s.time.settle();
      expect(s.reads).toHaveLength(2);
      expect(s.shown.some(({ state }) => state.kind === "answered")).toBe(
        false,
      );
      slow.release();
      await s.time.settle();
      expect(s.kind()).toBe("answered");
      expect(s.age()).toBe(0);
    },
  );

  it("does not read again while hidden for an answer that came too late", async () => {
    const s = setup();
    const slow = deferred();
    s.answerWith(slow.answer);
    await s.begin();
    s.setVisible(false);
    s.time.jump(STATUS_CURRENT_MS);
    slow.release();
    await s.time.settle();
    expect(s.kind()).toBe("reading");
    expect(s.reads).toHaveLength(1);
  });

  it("pauses while hidden and has no timer left", async () => {
    const s = setup();
    await s.begin();
    s.setVisible(false);
    expect(s.time.pending()).toBe(0);
    await s.time.advance(STATUS_POLL_MS * 10);
    expect(s.reads).toHaveLength(1);
  });

  it("does not read at once when shown again before the next read is due", async () => {
    const s = setup();
    await s.begin();
    s.setVisible(false);
    await s.time.advance(10_000);
    s.setVisible(true);
    await s.time.settle();
    expect(s.reads).toHaveLength(1);
    expect(s.kind()).toBe("answered");
    await s.time.advance(20_000);
    expect(s.reads).toHaveLength(2);
  });

  it("takes an old answer down before it reads again", async () => {
    const s = setup();
    await s.begin();
    s.setVisible(false);
    await s.time.advance(STATUS_CURRENT_MS);
    const slow = deferred();
    s.answerWith(slow.answer);
    s.setVisible(true);
    expect(s.kind()).toBe("reading");
    expect(s.age()).toBe(STATUS_CURRENT_MS);
    expect(s.reads).toHaveLength(2);
    slow.release();
    await s.time.settle();
    expect(s.kind()).toBe("answered");
  });

  it("does not trust an answer's age when the wall clock is set back", async () => {
    const s = setup();
    await s.begin();
    s.answerWith(deferred().answer);
    s.time.jump(-1_000_000);
    s.page.visibilityChanged();
    expect(s.kind()).toBe("reading");
    expect(s.reads).toHaveLength(2);
  });

  it("waits for the page to be seen before its first read", async () => {
    const s = setup({ visible: false });
    await s.begin();
    expect(s.reads).toHaveLength(0);
    s.setVisible(true);
    await s.time.settle();
    expect(s.reads).toHaveLength(1);
  });
});

describe("the reader's retry", () => {
  it("reads at once and focuses the result", async () => {
    const s = setup();
    s.answerWith(problem);
    await s.begin();
    s.answerWith(ok);
    await s.page.retry();
    expect(s.reads).toHaveLength(2);
    expect(s.shown.at(-1)).toMatchObject({
      state: { kind: "answered" },
      focus: true,
    });
    await s.time.advance(STATUS_POLL_MS);
    expect(s.shown.at(-1)?.focus).toBe(false);
  });

  it("loads the configuration again after it could not be read", async () => {
    const s = setup({ config: offline });
    await s.begin();
    expect(s.shown.at(-1)?.state).toEqual({
      kind: "config-error",
      retryable: true,
    });
    expect(s.time.pending()).toBe(0);
    s.configWith(json(configDocument()));
    await s.page.retry();
    await s.time.settle();
    expect(s.kind()).toBe("answered");
  });

  it("sends no status request under an invalid configuration", async () => {
    const s = setup({ config: json({}) });
    await s.begin();
    await s.time.advance(STATUS_POLL_MS);
    expect(s.shown.at(-1)?.state).toEqual({
      kind: "config-error",
      retryable: false,
    });
    expect(s.reads).toHaveLength(0);
  });
});
