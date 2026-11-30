// `listGrants` (W-74): a GET of the document's grants route with the play
// token and no body, answering the body unread, as `unknown`.

import { beforeEach, describe, expect, it } from "vitest";

import {
  createServerHarness,
  type ServerHarness,
} from "./fixtures/server-harness.ts";
import { BASE_URL, FIXTURE_TOKEN } from "./fixtures/session.ts";
import { listGrants } from "./operations.ts";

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

  it("answers the body as it came, unread", async () => {
    const body = { grants: [{ not: "validated here" }], nextPageToken: "x" };
    h.server.answer("listGrants", {
      kind: "success",
      body: body as unknown as { readonly grants: [] },
    });
    expect((await listGrants(h.transport, h.auth)).body).toEqual(body);
  });
});
