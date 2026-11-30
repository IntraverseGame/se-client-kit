import { describe, expect, it } from "vitest";

import {
  type Fetch,
  fetchManifest,
  MANIFEST_PATH,
  runDrift,
} from "./contracts-drift-run.ts";
import {
  DOCUMENT,
  fetchOf,
  manifestOf,
  noSleep,
  text,
} from "./fixtures/contracts-drift.ts";

const ORIGIN = "https://staging-api.example.test";
const IN_SYNC = manifestOf({ [DOCUMENT.sourceName]: DOCUMENT.sha256 });

const alwaysDown: Fetch = () => Promise.resolve(text("", 500));
const tooSlow: Fetch = () =>
  Promise.reject(new DOMException("slow", "TimeoutError"));

describe("fetchManifest", () => {
  it("sends one public GET with no credential and no redirect", async () => {
    const calls: { url: string; redirect: string; headers: string[] }[] = [];
    const fetchImpl: Fetch = (url, init) => {
      calls.push({
        url,
        redirect: init.redirect,
        headers: Object.keys(init.headers).toSorted(),
      });
      return Promise.resolve(text("{}"));
    };
    expect(await fetchManifest("https://a.test", fetchImpl, noSleep)).toEqual({
      text: "{}",
    });
    expect(calls).toEqual([
      {
        url: `https://a.test${MANIFEST_PATH}`,
        redirect: "error",
        headers: ["Accept", "User-Agent"],
      },
    ]);
  });

  it("does not retry a 4xx", async () => {
    let calls = 0;
    const fetchImpl: Fetch = () => {
      calls += 1;
      return Promise.resolve(text("", 404));
    };
    expect(await fetchManifest("https://a.test", fetchImpl, noSleep)).toEqual({
      problem: "the manifest answered 404",
    });
    expect(calls).toBe(1);
  });

  it("retries a 5xx once, 30 seconds later", async () => {
    const sleeps: number[] = [];
    const answers = [text("{}"), text("", 503)];
    const fetchImpl: Fetch = () => Promise.resolve(answers.pop() as Response);
    const result = await fetchManifest("https://a.test", fetchImpl, ms => {
      sleeps.push(ms);
      return Promise.resolve();
    });
    expect(result).toEqual({ text: "{}" });
    expect(sleeps).toEqual([30_000]);
  });

  it("gives up after a second 5xx, and after a second network error", async () => {
    expect(await fetchManifest("https://a.test", alwaysDown, noSleep)).toEqual({
      problem: "the manifest answered 500",
    });
    let calls = 0;
    const failing: Fetch = () => {
      calls += 1;
      return Promise.reject(new TypeError("down"));
    };
    expect(await fetchManifest("https://a.test", failing, noSleep)).toEqual({
      problem: "the request failed (a network error or a redirect)",
    });
    expect(calls).toBe(2);
  });

  it("reports a timeout", async () => {
    expect(await fetchManifest("https://a.test", tooSlow, noSleep)).toEqual({
      problem: "the request timed out",
    });
  });

  it("stops reading at 1 MiB, whatever Content-Length says", async () => {
    const chunk = new Uint8Array(256 * 1024);
    let pulled = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(chunk);
      },
    });
    const fetchImpl: Fetch = () =>
      Promise.resolve(
        new Response(body, { headers: { "Content-Length": "10" } }),
      );
    expect(await fetchManifest("https://a.test", fetchImpl, noSleep)).toEqual({
      problem: "the manifest is over 1 MiB",
    });
    expect(pulled).toBeLessThan(10);
  });
});

describe("runDrift", () => {
  it("skips an environment whose origin is unset, and makes no request", async () => {
    const results = await runDrift([DOCUMENT], {}, fetchOf({}), noSleep);
    expect(results.map(r => r.status)).toEqual(["skipped", "skipped"]);
  });

  it("checks the other environment when one cannot be checked", async () => {
    const results = await runDrift(
      [DOCUMENT],
      {
        CONTRACTS_ORIGIN_STAGING: ORIGIN,
        CONTRACTS_ORIGIN_PRODUCTION: "https://prod.example.test/path",
      },
      fetchOf({ [ORIGIN]: IN_SYNC }),
      noSleep,
    );
    expect(results.map(r => r.status)).toEqual(["checked", "unreadable"]);
  });

  it.each(["http://a.test", "https://a.test/", "https://u@a.test", "a.test"])(
    "refuses the origin %s before any request",
    async origin => {
      let calls = 0;
      const fetchImpl: Fetch = () => {
        calls += 1;
        return Promise.resolve(text(IN_SYNC));
      };
      const results = await runDrift(
        [DOCUMENT],
        { CONTRACTS_ORIGIN_STAGING: origin },
        fetchImpl,
        noSleep,
      );
      expect(results[0]?.status).toBe("unreadable");
      expect(calls).toBe(0);
    },
  );

  it("fails an environment whose manifest cannot be read", async () => {
    const results = await runDrift(
      [DOCUMENT],
      { CONTRACTS_ORIGIN_STAGING: ORIGIN },
      fetchOf({ [ORIGIN]: "not json" }),
      noSleep,
    );
    expect(results[0]).toEqual({
      label: "staging",
      status: "unreadable",
      problem: "the manifest is not JSON",
    });
  });
});
