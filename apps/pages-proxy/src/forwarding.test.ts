import { describe, expect, it } from "vitest";

import {
  bytesOf,
  environment,
  hasProxyHeaders,
  onlySent,
  recorder,
  SITE,
  UPSTREAM,
} from "./fixtures/proxy.ts";
import { proxyRequest } from "./worker.ts";

// The Pages API proxy's forwarding (specs/client-kit.md, The Pages API proxy):
// the request passes through, and the answer comes back with the proxy's two
// security headers and no `Set-Cookie`. An injected `fetch`: no network, no
// clock.

describe("forwarding", () => {
  it("passes the method, path, and query through to the upstream origin", async () => {
    const { send, sent } = recorder();
    await proxyRequest(
      new Request(`${SITE}/verify/v1/rounds/r-1?expand=a%2Cb&x=%20`, {
        method: "GET",
      }),
      environment(),
      send,
    );
    const { url, init } = onlySent(sent);
    expect(url).toBe(`${UPSTREAM}/verify/v1/rounds/r-1?expand=a%2Cb&x=%20`);
    expect(init.method).toBe("GET");
    expect(init.body).toBeNull();
    expect(init.redirect).toBe("manual");
  });

  it("passes a signed action's body through byte for byte, as a stream", async () => {
    // Not canonical JSON on purpose: odd spacing, key order, an escaped
    // character, a non-ASCII one, and a trailing newline must all survive.
    const body = new TextEncoder().encode(
      '{ "z":1,"a" : "\\u00e9\u00E9",\n"sig":"0xABCDEF" }\n',
    );
    const { send, sent } = recorder();
    await proxyRequest(
      new Request(`${SITE}/play/v1/rounds:start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      }),
      environment(),
      send,
    );
    const { init } = onlySent(sent);
    expect(init.method).toBe("POST");
    expect(init.body).toBeInstanceOf(ReadableStream);
    expect((init as { duplex?: string }).duplex).toBe("half");
    expect(await bytesOf(init.body)).toEqual(body);
  });

  it("passes the allow-listed headers through unchanged, and no other", async () => {
    const { send, sent } = recorder();
    await proxyRequest(
      new Request(`${SITE}/play/v1/sessions:refresh`, {
        method: "POST",
        headers: {
          Authorization: "Bearer test-only-not-a-token",
          "Content-Type": "application/json",
          Accept: "application/json",
          "Accept-Language": "en",
          Origin: "https://site.example.test",
          "X-Custom": "1",
        },
        body: "{}",
      }),
      environment(),
      send,
    );
    const headers = new Headers(onlySent(sent).init.headers);
    expect(Object.fromEntries(headers)).toEqual({
      authorization: "Bearer test-only-not-a-token",
      "content-type": "application/json",
      accept: "application/json",
      "accept-language": "en",
    });
  });

  it("asks for no caching on the forwarded request, and sets nothing else", async () => {
    const { send, sent } = recorder();
    await proxyRequest(
      new Request(`${SITE}/verify/v1/rounds/r-1`),
      environment(),
      send,
    );
    const { init } = onlySent(sent);
    expect(init.cache).toBe("no-store");
    expect(Object.keys(init).toSorted()).toEqual([
      "body",
      "cache",
      "headers",
      "method",
      "redirect",
    ]);
  });
});

describe("the answer", () => {
  it("keeps the upstream's status, body, and allow-listed headers, adding no caching header to a GET", async () => {
    const upstream = new Response('{"ok":true}', {
      status: 409,
      statusText: "Conflict",
      headers: { "Content-Type": "application/json", "X-Test": "1" },
    });
    const { send } = recorder(() => upstream);
    const response = await proxyRequest(
      new Request(`${SITE}/verify/v1/rounds/r`),
      environment(),
      send,
    );
    expect(response.status).toBe(409);
    expect(response.statusText).toBe("Conflict");
    expect(await response.text()).toBe('{"ok":true}');
    expect([...response.headers.keys()].toSorted()).toEqual([
      "content-security-policy",
      "content-type",
      "x-content-type-options",
    ]);
    expect(response.headers.get("Cache-Control")).toBeNull();
  });

  it("sets the proxy's security headers over the upstream's", async () => {
    const upstream = new Response("x", {
      headers: {
        "Content-Security-Policy": "default-src *",
        "X-Content-Type-Options": "off",
        "Cache-Control": "max-age=60",
      },
    });
    const { send } = recorder(() => upstream);
    const response = await proxyRequest(
      new Request(`${SITE}/verify/v1/rounds/r`),
      environment(),
      send,
    );
    expect(hasProxyHeaders(response)).toBe(true);
    expect(response.headers.get("Cache-Control")).toBe("max-age=60");
  });

  it("removes every Set-Cookie of the upstream's answer, keeping the other headers", async () => {
    const headers = new Headers({ "Content-Type": "application/json" });
    headers.append("Set-Cookie", "a=1; Path=/");
    headers.append("Set-Cookie", "b=2; Domain=example.test");
    const upstream = new Response("{}", { headers });
    const { send } = recorder(() => upstream);
    const response = await proxyRequest(
      new Request(`${SITE}/verify/v1/rounds/r`),
      environment(),
      send,
    );
    expect(response.headers.get("Set-Cookie")).toBeNull();
    expect(response.headers.getSetCookie()).toEqual([]);
    expect(response.headers.get("Content-Type")).toBe("application/json");
    expect(hasProxyHeaders(response)).toBe(true);
  });

  it.each([301, 302, 303, 307, 308])(
    "answers a bare 502 for an upstream %i, never returning its Location",
    async status => {
      const upstream = new Response(null, {
        status,
        headers: { Location: "https://elsewhere.example.test/" },
      });
      const { send, sent } = recorder(() => upstream);
      const response = await proxyRequest(
        new Request(`${SITE}/verify/v1/rounds/r`),
        environment(),
        send,
      );
      expect(onlySent(sent).init.redirect).toBe("manual");
      expect(response.status).toBe(502);
      expect(await response.text()).toBe("");
      expect(response.headers.get("Location")).toBeNull();
      expect(hasProxyHeaders(response)).toBe(true);
    },
  );

  it("returns only the allow-listed headers of the upstream's answer", async () => {
    const headers = new Headers({
      "Content-Type": "application/problem+json",
      "Cache-Control": "no-cache",
      ETag: '"abc"',
      "Retry-After": "7",
      Date: "Mon, 30 Nov 2026 10:00:00 GMT",
      Vary: "Accept",
      Server: "internal-edge",
      Via: "1.1 internal",
      Link: "<https://elsewhere.example.test/>; rel=preload",
      "Clear-Site-Data": '"cache"',
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Credentials": "true",
      "X-Powered-By": "x",
      "X-Request-Id": "r-1",
    });
    headers.append("Set-Cookie", "a=1");
    const { send } = recorder(
      () => new Response("{}", { status: 429, headers }),
    );
    const response = await proxyRequest(
      new Request(`${SITE}/verify/v1/rounds/r`),
      environment(),
      send,
    );
    expect(response.status).toBe(429);
    expect([...response.headers.keys()].toSorted()).toEqual([
      "cache-control",
      "content-security-policy",
      "content-type",
      "date",
      "etag",
      "retry-after",
      "vary",
      "x-content-type-options",
    ]);
    expect(response.headers.get("Retry-After")).toBe("7");
    expect(response.headers.get("Cache-Control")).toBe("no-cache");
  });

  it("sets Cache-Control: no-store on a POST answer, over the upstream's", async () => {
    const { send } = recorder(
      () => new Response("{}", { headers: { "Cache-Control": "max-age=60" } }),
    );
    const response = await proxyRequest(
      new Request(`${SITE}/play/v1/rounds:start`, {
        method: "POST",
        body: "{}",
      }),
      environment(),
      send,
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("sets Cache-Control: no-store on a POST answer that has none upstream", async () => {
    const { send } = recorder();
    const response = await proxyRequest(
      new Request(`${SITE}/play/v1/rounds:start`, {
        method: "POST",
        body: "{}",
      }),
      environment(),
      send,
    );
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});
