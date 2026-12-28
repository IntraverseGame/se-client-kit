// @vitest-environment jsdom
// VT-27: which page the entry shows, and the link between the two (V-42).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { configDocument, ROUND_ID } from "./fixtures/page.ts";
import { statusBody, SWEPT_AT } from "./fixtures/status.ts";
import { startVerifyPage } from "./start-page.ts";

const { origin } = window.location;

const start = (path: string, verifyBasePath = "/verify"): readonly string[] => {
  window.history.replaceState(null, "", path);
  document.body.innerHTML =
    '<main><div id="verify-root"></div></main><footer>static</footer>';
  const urls: string[] = [];
  const config = configDocument({
    environment: "local",
    playApiBaseUrl: `${origin}/play/v1`,
    verifyBaseUrl: `${origin}${verifyBasePath}`,
    verifyApiBaseUrl: `${origin}/verify/v1`,
    gameOrigins: ["http://localhost:9000"],
  });
  vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
    const url = input instanceof Request ? input.url : String(input);
    urls.push(new URL(url).pathname);
    return Promise.resolve(
      new Response(
        JSON.stringify(url.endsWith("/status") ? statusBody() : config),
      ),
    );
  });
  startVerifyPage(window);
  return urls;
};

const open = async (path: string): Promise<readonly string[]> => {
  const urls = start(path);
  await vi.waitFor(() => {
    expect(document.querySelector("main > p a")).not.toBeNull();
  });
  return urls;
};

const pageLink = (): string | undefined =>
  document.querySelector<HTMLAnchorElement>("main > p a")?.href;

describe("the entry's choice of page (V-42)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(SWEPT_AT) });
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("shows the status at /verify/status, with its own footer and a link back", async () => {
    const urls = await open("/verify/status");
    await vi.waitFor(() => {
      expect(document.querySelector("h1")?.textContent).toBe(
        "The verifier reports no open mismatch",
      );
    });
    expect(document.title).toBe(
      "The verifier reports no open mismatch | Verifier status",
    );
    expect(urls).toEqual(["/environment-config.json", "/verify/v1/status"]);
    expect(document.querySelector("footer")?.textContent).toBe(
      "This page shows SuperEngine's own report. Your browser recomputed nothing here.",
    );
    expect(document.querySelector("main")?.textContent).toContain(
      "SuperEngine runs a process",
    );
    expect(pageLink()).toBe(`${origin}/verify/`);
  });

  it("reads no status while hidden, and reads once it is shown (V-45)", async () => {
    const visibility = vi
      .spyOn(document, "visibilityState", "get")
      .mockReturnValue("hidden");
    const urls = await open("/verify/status");
    expect(urls).toEqual(["/environment-config.json"]);
    visibility.mockReturnValue("visible");
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => {
      expect(document.querySelector("dl")).not.toBeNull();
    });
    expect(urls).toEqual(["/environment-config.json", "/verify/v1/status"]);
  });

  it.each(["/verify/", `/verify/rounds/${ROUND_ID}`])(
    "shows the round page at %s, with a link to the status",
    async path => {
      const urls = await open(path);
      expect(urls).not.toContain("/verify/v1/status");
      expect(document.querySelector("footer")?.textContent).toBe("static");
      expect(pageLink()).toBe(`${origin}/verify/status`);
    },
  );

  it("links to no status page under a base whose path is not /verify", async () => {
    const urls = start(`/rounds/${ROUND_ID}`, "/");
    await vi.waitFor(() => {
      expect(urls).toContain(`/verify/v1/rounds/${ROUND_ID}`);
    });
    expect(pageLink()).toBeUndefined();
  });
});
