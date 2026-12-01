// `listGrants` (W-74): a GET of the document's grants route with the play
// token and no body, answering the body unread, as `unknown`; one page, named
// by the optional `pageSize` and `pageToken` of the document's query.

import { beforeEach, describe, expect, it } from "vitest";

import {
  createServerHarness,
  type ServerHarness,
} from "./fixtures/server-harness.ts";
import { BASE_URL, FIXTURE_TOKEN } from "./fixtures/session.ts";
import { listGrants } from "./operations-grants.ts";

let h: ServerHarness;

beforeEach(() => {
  h = createServerHarness();
});

describe("listGrants", () => {
  it("presents the token and sends no body and no query", async () => {
    h.server.answer("listGrants", { kind: "success", body: { grants: [] } });
    await listGrants(h.transport, h.auth);
    expect(h.server.served).toEqual([
      {
        operationId: "listGrants",
        url: `${BASE_URL}/grants`,
        method: "GET",
        headers: {
          accept: "application/json, application/problem+json",
          authorization: `Bearer ${FIXTURE_TOKEN}`,
        },
        body: undefined,
        rawBody: undefined,
      },
    ]);
  });

  it("sends pageSize and pageToken as the query, the token encoded whole", async () => {
    h.server.answer("listGrants", { kind: "success", body: { grants: [] } });
    await listGrants(h.transport, {
      ...h.auth,
      pageSize: 100,
      pageToken: "a+b/c=d&e f",
    });
    expect(h.server.served.map(served => served.url)).toEqual([
      `${BASE_URL}/grants?pageSize=100&pageToken=a%2Bb%2Fc%3Dd%26e%20f`,
    ]);
    expect(h.server.served[0]?.operationId).toBe("listGrants");
  });

  it("sends only the parameter it is given", async () => {
    h.server.answer(
      "listGrants",
      { kind: "success", body: { grants: [] } },
      { kind: "success", body: { grants: [] } },
    );
    await listGrants(h.transport, { ...h.auth, pageSize: 1 });
    await listGrants(h.transport, { ...h.auth, pageToken: "t" });
    expect(h.server.served.map(served => served.url)).toEqual([
      `${BASE_URL}/grants?pageSize=1`,
      `${BASE_URL}/grants?pageToken=t`,
    ]);
  });

  it("answers the body as it came, unread", async () => {
    const body = { grants: [{ not: "validated here" }], nextPageToken: "x" };
    h.server.answer("listGrants", {
      kind: "success",
      body: body as unknown as { readonly grants: [] },
    });
    expect((await listGrants(h.transport, h.auth)).body).toEqual(body);
  });
});
