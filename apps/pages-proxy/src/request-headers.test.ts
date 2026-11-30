import { describe, expect, it } from "vitest";

import { environment, onlySent, recorder, SITE } from "./fixtures/proxy.ts";
import { forwardedHeaders, proxyRequest } from "./worker.ts";

// The Pages API proxy's request headers (specs/client-kit.md, The Pages API
// proxy): the client IP in X-Forwarded-For, and the headers never forwarded.

describe("the client IP", () => {
  it("replaces X-Forwarded-For with CF-Connecting-IP and drops that one", () => {
    const headers = forwardedHeaders(
      new Headers({
        "CF-Connecting-IP": "203.0.113.7",
        "X-Forwarded-For": "198.51.100.1, 192.0.2.9",
        Host: "site.example.test",
      }),
    );
    expect(headers.get("X-Forwarded-For")).toBe("203.0.113.7");
    expect(headers.get("CF-Connecting-IP")).toBeNull();
    expect(headers.get("Host")).toBeNull();
  });

  it("sets X-Forwarded-For from nothing but CF-Connecting-IP", () => {
    expect([
      ...forwardedHeaders(new Headers({ "CF-Connecting-IP": "203.0.113.7" })),
    ]).toEqual([["x-forwarded-for", "203.0.113.7"]]);
  });

  it("drops a client-supplied X-Forwarded-For when there is no client IP", () => {
    const headers = forwardedHeaders(
      new Headers({ "X-Forwarded-For": "198.51.100.1" }),
    );
    expect(headers.get("X-Forwarded-For")).toBeNull();
  });

  it("forwards the client IP on a proxied request", async () => {
    const { send, sent } = recorder();
    await proxyRequest(
      new Request(`${SITE}/play/v1/sessions:redeem`, {
        method: "POST",
        headers: {
          "CF-Connecting-IP": "2001:db8::1",
          "X-Forwarded-For": "spoofed",
        },
        body: "{}",
      }),
      environment(),
      send,
    );
    const headers = new Headers(onlySent(sent).init.headers);
    expect(headers.get("X-Forwarded-For")).toBe("2001:db8::1");
  });
});

describe("headers never forwarded", () => {
  it.each([
    "Connection",
    "Keep-Alive",
    "TE",
    "Trailer",
    "Transfer-Encoding",
    "Upgrade",
    "Proxy-Authorization",
    "Proxy-Connection",
    "Forwarded",
    "X-Real-IP",
    "True-Client-IP",
    "X-Client-IP",
    "Client-IP",
    "X-Cluster-Client-IP",
    "CF-Connecting-IPv6",
    "X-Forwarded-Host",
    "X-Forwarded-Proto",
    "X-Forwarded-Port",
    "X-Original-URL",
    "X-Rewrite-URL",
    "X-HTTP-Method-Override",
    "Cookie",
  ])("drops %s", name => {
    const headers = forwardedHeaders(new Headers({ [name]: "x", Accept: "a" }));
    expect(headers.get(name)).toBeNull();
    expect(headers.get("Accept")).toBe("a");
  });

  it.each([
    "Origin",
    "Referer",
    "User-Agent",
    "Idempotency-Key",
    "X-Custom",
    "X-Request-Id",
    "Range",
    "If-None-Match",
    "Cache-Control",
    "Content-Length",
    "Cookie",
    "Proxy-Authenticate",
    "Sec-Fetch-Site",
  ])("drops %s, which is not on the allow-list", name => {
    const headers = forwardedHeaders(new Headers({ [name]: "x" }));
    expect([...headers.keys()]).toEqual([]);
  });

  it("forwards exactly the allow-listed headers, unchanged", () => {
    const incoming = {
      Accept: "application/json, application/problem+json",
      "Accept-Language": "en",
      Authorization: "Bearer test-only-not-a-token",
      "Content-Type": "application/json",
    };
    const headers = forwardedHeaders(
      new Headers({ ...incoming, "X-Extra": "1", Origin: "https://x.test" }),
    );
    expect(Object.fromEntries(headers)).toEqual({
      accept: incoming.Accept,
      "accept-language": "en",
      authorization: incoming.Authorization,
      "content-type": "application/json",
    });
  });

  it.each(["a b", "x-hop, a b, (bad)", ",,"])(
    "forwards a request whose Connection value is %j, without Connection or the headers it names",
    async connection => {
      const { send, sent } = recorder();
      const response = await proxyRequest(
        new Request(`${SITE}/play/v1/sessions:redeem`, {
          method: "POST",
          headers: { Connection: connection, "X-Hop": "1", Accept: "a" },
          body: "{}",
        }),
        environment(),
        send,
      );
      expect(response.status).toBe(200);
      const headers = new Headers(onlySent(sent).init.headers);
      expect(headers.get("Connection")).toBeNull();
      expect(headers.get("Accept")).toBe("a");
      expect(headers.get("X-Hop")).toBeNull();
    },
  );

  it("drops every header Connection lists, and every one not allow-listed", () => {
    const headers = forwardedHeaders(
      new Headers({
        Connection: "X-Secret-Hop, x-other",
        "X-Secret-Hop": "1",
        "X-Other": "2",
        Accept: "3",
      }),
    );
    expect([...headers.keys()]).toEqual(["accept"]);
  });
});
