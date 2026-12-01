// T-53 (W-74): the grants read follows `nextPageToken`, page after page, within
// a bound. The first page's failure answers none; a later page's failure keeps
// the pages already read; the token is passed on as the server gave it.

import { describe, expect, it } from "vitest";

import { ShellError } from "./errors.ts";
import { createFakePlay, lost, ok, problem } from "./fixtures/fake-play.ts";
import {
  createSnapshotReader,
  GRANT_PAGE_SIZE,
  MAX_GRANT_PAGES,
} from "./snapshot-read.ts";

const grant = (n: number): Record<string, unknown> => ({
  grantId: `01927c5e-8b3a-7f21-9c4d-${n.toString(16).padStart(12, "0")}`,
  stake: {
    value: "20",
    decimals: 2,
    unit: "EUR",
    normalized: 0.2,
    formatted: "€0.20",
  },
  usesRemaining: 1,
  usesTotal: 1,
  expiresAt: "2026-12-01T00:00:00Z",
});

/** A page of the grants `from` to `to` (inclusive), with a next token or none. */
const page = (from: number, to: number, next?: string): unknown => ({
  grants: Array.from({ length: to - from + 1 }, (_, i) => grant(from + i)),
  ...(next === undefined ? {} : { nextPageToken: next }),
});

const setup = () => {
  const play = createFakePlay();
  const reader = createSnapshotReader({
    transport: play.transport,
    authorization: () => "Bearer placeholder",
  });
  return { play, reader };
};

const ids = (grants: readonly { readonly grantId: string }[]): number[] =>
  grants.map(({ grantId }) => Number.parseInt(grantId.slice(-12), 16));

describe("the grants read, page by page (W-74)", () => {
  it("asks for the largest page, then each next page with the token it was given", async () => {
    const { play, reader } = setup();
    const token = "a+b/c=d&e f";
    play.answer(
      "listGrants",
      ok(page(1, 2, token)),
      ok(page(3, 4, "second")),
      ok(page(5, 5)),
    );
    expect(ids(await reader.grants())).toEqual([1, 2, 3, 4, 5]);
    expect(play.sent("listGrants").map(({ query }) => query)).toEqual([
      { pageSize: String(GRANT_PAGE_SIZE) },
      { pageSize: String(GRANT_PAGE_SIZE), pageToken: token },
      { pageSize: String(GRANT_PAGE_SIZE), pageToken: "second" },
    ]);
  });

  it("reads one page when it carries no token", async () => {
    const { play, reader } = setup();
    play.answer("listGrants", ok(page(1, 3)));
    expect(ids(await reader.grants())).toEqual([1, 2, 3]);
    expect(play.sent("listGrants")).toHaveLength(1);
  });

  it("keeps a grant id seen again once, at its first place", async () => {
    const { play, reader } = setup();
    play.answer("listGrants", ok(page(1, 3, "t")), ok(page(3, 5)));
    expect(ids(await reader.grants())).toEqual([1, 2, 3, 4, 5]);
  });

  it("stops at the bound and offers the grants it has", async () => {
    const { play, reader } = setup();
    // One more page than the bound, each with a next token; the last is unused.
    play.answer(
      "listGrants",
      ...Array.from({ length: MAX_GRANT_PAGES + 1 }, (_, i) =>
        ok(page(i * 2 + 1, i * 2 + 2, `t${String(i)}`)),
      ),
    );
    const grants = await reader.grants();
    expect(play.sent("listGrants")).toHaveLength(MAX_GRANT_PAGES);
    expect(ids(grants)).toEqual(
      Array.from({ length: MAX_GRANT_PAGES * 2 }, (_, i) => i + 1),
    );
  });

  it("stops when a page's token repeats the token just sent", async () => {
    const { play, reader } = setup();
    play.answer(
      "listGrants",
      ok(page(1, 2, "t")),
      ok(page(3, 4, "t")),
      ok(page(5, 6)),
    );
    expect(ids(await reader.grants())).toEqual([1, 2, 3, 4]);
    expect(play.sent("listGrants")).toHaveLength(2);
  });

  it("stops when a page adds no grant it has not read", async () => {
    const { play, reader } = setup();
    play.answer(
      "listGrants",
      ok(page(1, 2, "t1")),
      ok(page(1, 2, "t2")),
      ok(page(3, 4)),
    );
    expect(ids(await reader.grants())).toEqual([1, 2]);
    expect(play.sent("listGrants")).toHaveLength(2);
  });

  it("stops at an empty page that still names a next page", async () => {
    const { play, reader } = setup();
    play.answer(
      "listGrants",
      ok(page(1, 1, "t1")),
      ok({ grants: [], nextPageToken: "t2" }),
    );
    expect(ids(await reader.grants())).toEqual([1]);
    expect(play.sent("listGrants")).toHaveLength(2);
  });

  it("reads again from the first page the next time", async () => {
    const { play, reader } = setup();
    play.answer(
      "listGrants",
      ok(page(1, 1, "t")),
      ok(page(2, 2)),
      ok(page(3, 3)),
    );
    expect(ids(await reader.grants())).toEqual([1, 2]);
    expect(ids(await reader.grants())).toEqual([3]);
    expect(play.sent("listGrants")[2]?.query).toEqual({
      pageSize: String(GRANT_PAGE_SIZE),
    });
  });
});

describe("a failed page (W-74)", () => {
  it.each([
    ["no response", lost],
    ["a typed error", problem(503, "UNAVAILABLE", true)],
    ["an unauthenticated read", problem(401, "UNAUTHENTICATED")],
    ["a body that is not a grant list", ok({ grants: [{ grantId: "x" }] })],
    ["an empty next page token", ok({ grants: [grant(9)], nextPageToken: "" })],
  ])("of the first page, %s, answers none", async (_name, answer) => {
    const { play, reader } = setup();
    play.answer("listGrants", answer);
    expect(await reader.grants()).toEqual([]);
    expect(play.sent("listGrants")).toHaveLength(1);
  });

  it.each([
    ["no response", lost],
    ["a typed error", problem(503, "UNAVAILABLE", true)],
    ["an unauthenticated read", problem(401, "UNAUTHENTICATED")],
    ["a body that is not a grant list", ok("grants")],
    ["an invalid grant", ok({ grants: [grant(3), { grantId: "x" }] })],
    ["an empty next page token", ok({ grants: [grant(3)], nextPageToken: "" })],
    [
      "a session that ended",
      () => {
        throw new ShellError("session-ended");
      },
    ],
  ])(
    "of a later page, %s, keeps the pages already read and reads no more",
    async (_name, answer) => {
      const { play, reader } = setup();
      play.answer("listGrants", ok(page(1, 2, "t1")), answer);
      expect(ids(await reader.grants())).toEqual([1, 2]);
      expect(play.sent("listGrants")).toHaveLength(2);
    },
  );

  it("keeps the pages read when the third page fails", async () => {
    const { play, reader } = setup();
    play.answer("listGrants", ok(page(1, 2, "t1")), ok(page(3, 4, "t2")), lost);
    expect(ids(await reader.grants())).toEqual([1, 2, 3, 4]);
  });

  it("throws what is not a Play API client error, as the first page does", async () => {
    const { play, reader } = setup();
    play.answer("listGrants", ok(page(1, 1, "t")), () => {
      throw new TypeError("bug");
    });
    await expect(reader.grants()).rejects.toThrow("bug");
  });

  it("does not take the session's end for a failure on the first page", async () => {
    const { play, reader } = setup();
    play.answer("listGrants", () => {
      throw new ShellError("session-ended");
    });
    await expect(reader.grants()).rejects.toBeInstanceOf(ShellError);
  });
});
