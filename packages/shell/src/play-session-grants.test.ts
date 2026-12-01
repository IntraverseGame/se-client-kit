// T-53 (W-74): `PlaySession.grants()` on the scripted Play API: the usable
// grants, validated, in the server's order; none (never a throw) for a failed
// or invalid read and for a session that ended; nothing sent once it ended.

import { describe, expect, it } from "vitest";

import { ShellError } from "./errors.ts";
import { bookSnapshot } from "./fixtures/book.ts";
import { lost, ok, problem } from "./fixtures/fake-play.ts";
import { open, sessionOf } from "./fixtures/play-session.ts";
import { snapshot } from "./fixtures/vectors.ts";

const grant = {
  grantId: "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0d",
  stake: {
    value: "20",
    decimals: 2,
    unit: "EUR",
    normalized: 0.2,
    formatted: "€0.20",
  },
  usesRemaining: 2,
  usesTotal: 3,
  expiresAt: "2026-12-01T00:00:00Z",
};

describe("PlaySession.grants (W-74)", () => {
  it("reads the grants route with the token and answers the validated grants", async () => {
    const opened = await open();
    opened.play.answer("listGrants", ok({ grants: [grant] }));
    expect(await sessionOf(opened).grants()).toEqual([
      {
        ...grant,
        stake: { value: "20", decimals: 2, unit: "EUR", formatted: "€0.20" },
      },
    ]);
    const [sent] = opened.play.sent("listGrants");
    expect(sent).toMatchObject({ method: "GET", path: "/grants" });
    expect(sent?.body).toBeUndefined();
  });

  it.each([
    ["no response", lost],
    ["a typed error", problem(503, "UNAVAILABLE", true)],
    ["an unauthenticated read", problem(401, "UNAUTHENTICATED")],
    ["a body that is not a grant list", ok({ grants: [{ grantId: "x" }] })],
    ["a body that is not an object", ok("grants")],
  ])("answers no grants, and throws nothing, for %s", async (_name, answer) => {
    const opened = await open();
    opened.play.answer("listGrants", answer);
    expect(await sessionOf(opened).grants()).toEqual([]);
  });

  it("answers no grants and sends nothing once the session ended", async () => {
    const opened = await open();
    const session = sessionOf(opened);
    session.end();
    expect(await session.grants()).toEqual([]);
    expect(opened.play.sent("listGrants")).toHaveLength(0);
  });

  it("answers no grants when the session ended while the read was in flight", async () => {
    const opened = await open();
    const session = sessionOf(opened);
    opened.play.answer("listGrants", () => {
      session.end();
      return {
        status: 200,
        body: { grants: [grant] },
        receivedAtMs: 0,
        clockOffsetMs: undefined,
      };
    });
    expect(await session.grants()).toEqual([]);
  });

  it("is not a start: it is never refused busy and touches no round", async () => {
    const opened = await open();
    const session = sessionOf(opened);
    opened.play.answer("listGrants", ok({ grants: [] }));
    expect(await session.grants()).toEqual([]);
    expect(session.round()).toBeUndefined();
  });
});

describe("PlaySession.grants, over pages (W-74)", () => {
  it("answers the grants of every page, in the order read", async () => {
    const opened = await open();
    const next = { ...grant, grantId: "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0e" };
    opened.play.answer(
      "listGrants",
      ok({ grants: [grant], nextPageToken: "t" }),
      ok({ grants: [next] }),
    );
    const grants = await sessionOf(opened).grants();
    expect(grants.map(({ grantId }) => grantId)).toEqual([
      grant.grantId,
      next.grantId,
    ]);
    expect(opened.play.sent("listGrants")[1]?.query).toEqual({
      pageSize: "100",
      pageToken: "t",
    });
  });

  it("answers no grants, and throws nothing, when the session ended while a later page was read", async () => {
    const opened = await open();
    const session = sessionOf(opened);
    opened.play.answer(
      "listGrants",
      ok({ grants: [grant], nextPageToken: "t" }),
      () => {
        session.end();
        return {
          status: 200,
          body: { grants: [] },
          receivedAtMs: 0,
          clockOffsetMs: undefined,
        };
      },
    );
    expect(await session.grants()).toEqual([]);
  });

  it("answers no grants, and throws nothing, when the session ends during the first page's request", async () => {
    const opened = await open();
    const session = sessionOf(opened);
    opened.play.answer("listGrants", () => {
      session.end();
      throw new ShellError("session-ended");
    });
    expect(await session.grants()).toEqual([]);
  });

  it("sends no second page when the session ended while the first was pending", async () => {
    const opened = await open();
    const session = sessionOf(opened);
    opened.play.answer("listGrants", () => {
      session.end();
      return {
        status: 200,
        body: { grants: [grant], nextPageToken: "t" },
        receivedAtMs: 0,
        clockOffsetMs: undefined,
      };
    });
    expect(await session.grants()).toEqual([]);
    expect(opened.play.sent("listGrants")).toHaveLength(1);
  });

  it("sends no second page when the session changed while the first was pending", async () => {
    const opened = await open();
    const session = sessionOf(opened);
    opened.play.answer("getSnapshot", ok(snapshot("idle")));
    await session.read();
    opened.play.answer("listGrants", async () => {
      // Another game's Snapshot: the session is changed (W-53), its token not ended.
      opened.play.answer("getSnapshot", ok(bookSnapshot("idle")));
      await session.read();
      return {
        status: 200,
        body: { grants: [grant], nextPageToken: "t" },
        receivedAtMs: 0,
        clockOffsetMs: undefined,
      };
    });
    expect(await session.grants()).toEqual([]);
    expect(opened.play.sent("listGrants")).toHaveLength(1);
  });
});
