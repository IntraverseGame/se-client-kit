// @vitest-environment jsdom
// VT-24: the browser entry's side of the link's fragment (V-36): it is read
// from the real address bar, removed with `history.replaceState` (the entry is
// replaced, the path and query stay), and no request the page makes holds it.

import { buildEvidenceFragment } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { environmentDocument } from "./fixtures/environment.ts";
import { linkedEvidence } from "./fixtures/player-seed-case.ts";
import { startVerifyPage } from "./start-page.ts";

const ROUND = "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0d";

/** A local document for the jsdom origin, the page's own. */
const localDocument = (origin: string) =>
  environmentDocument({
    environment: "local",
    playApiBaseUrl: `${origin}/play/v1`,
    verifyBaseUrl: `${origin}/verify`,
    verifyApiBaseUrl: `${origin}/verify/v1`,
    minRpcQuorum: 1,
    rpcEndpoints: {
      base: [{ provider: "node", url: "http://localhost:8545" }],
    },
    operatorOrigins: [],
    gameOrigins: ["http://localhost:9000"],
  });

describe("the entry's address bar (V-36)", () => {
  it("removes the fragment once read, keeps the path, and sends no request that holds it", async () => {
    const fragment = buildEvidenceFragment(linkedEvidence({}, ROUND));
    window.history.replaceState(
      null,
      "",
      `/verify/rounds/${ROUND}?a=1#${fragment}`,
    );
    const entries = window.history.length;
    document.body.innerHTML = '<div id="verify-root"></div>';
    const sent: string[] = [];
    window.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      sent.push(
        JSON.stringify([
          String(input),
          init?.body,
          init?.headers,
          init?.referrer,
        ]),
      );
      return Promise.resolve(
        new Response(JSON.stringify(localDocument(window.location.origin)), {
          status: 200,
        }),
      );
    }) as typeof fetch;
    startVerifyPage(window);
    await new Promise<void>(resolve => {
      setTimeout(resolve, 50);
    });
    expect(window.location.hash).toBe("");
    expect(window.location.pathname).toBe(`/verify/rounds/${ROUND}`);
    expect(window.location.search).toBe("?a=1");
    // `replaceState` replaces the entry: the history is no longer.
    expect(window.history.length).toBe(entries);
    expect(sent.length).toBeGreaterThan(1);
    expect(sent.some(request => request.includes(fragment.slice(16, 48)))).toBe(
      false,
    );
    expect(sent.some(request => request.includes("#"))).toBe(false);
  });
});
