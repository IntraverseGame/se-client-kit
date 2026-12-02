// The redeem answer's optional earlier round (W-40a, #247; T-56): returned when
// it meets the backend's accepted design, dropped without failing the redeem
// when it does not, and read by name only, so a kit that predates the member
// ignores it and one that has it never returns what it does not read. The
// member is not in the vendored Play API document yet, so the fake serves it
// as an answer written here.

import { beforeEach, describe, expect, it } from "vitest";

import { FIXTURE_LAUNCH_CODE, redeemAnswer } from "./fixtures/play-bodies.ts";
import {
  createServerHarness,
  SEALED,
  type ServerHarness,
} from "./fixtures/server-harness.ts";
import { type RedeemedSession, redeemLaunchCode } from "./operations.ts";

let h: ServerHarness;

beforeEach(() => {
  h = createServerHarness();
});

const ROUND_ID = "01927c5e-3a4b-7c8d-9e0f-1a2b3c4d5e6f";

const amount = {
  value: "194",
  decimals: 2,
  unit: "EUR",
  normalized: 1.94,
  formatted: "€1.94",
};

/** What the reader returns of a member: never its `verifyPath`. */
const read = {
  roundId: ROUND_ID,
  status: "won",
  payout: amount,
};

/** The member as the backend sends it. */
const named = { ...read, verifyPath: `/verify/v1/rounds/${ROUND_ID}` };

/** The redeem, with `member` as the answer's `previousRound` (none: absent). */
const redeemWith = async (
  ...member: readonly [] | readonly [unknown]
): Promise<RedeemedSession<unknown>> => {
  // Not the document's type yet: a value, so the document's closed type does
  // not refuse it.
  const body: typeof redeemAnswer =
    member.length === 0
      ? redeemAnswer
      : ({ ...redeemAnswer, previousRound: member[0] } as typeof redeemAnswer);
  h.server.answer("redeemLaunchCode", { kind: "success", body });
  const result = await redeemLaunchCode(
    h.transport,
    { launchCode: FIXTURE_LAUNCH_CODE },
    { seal: h.seal },
  );
  return result.body;
};

describe("redeemLaunchCode and the earlier round", () => {
  it("answers none when the server names none", async () => {
    const body = await redeemWith();
    expect(Object.hasOwn(body, "previousRound")).toBe(false);
    expect(body).toEqual({ ...redeemAnswer, playToken: SEALED });
  });

  it.each([
    ["starting", { roundId: ROUND_ID, status: "starting" }],
    ["active", { roundId: ROUND_ID, status: "active" }],
    ["resolving", { roundId: ROUND_ID, status: "resolving" }],
    ["won with its payout", read],
    [
      "lost with a payout of 0",
      { ...read, status: "lost", payout: { ...amount, value: "0" } },
    ],
    ["lost with none", { roundId: ROUND_ID, status: "lost" }],
    [
      "canceled, closed by its time limit",
      { roundId: ROUND_ID, status: "canceled", closeReason: "expired" },
    ],
  ])("answers a round that is %s", async (_name, member) => {
    const body = await redeemWith({
      ...member,
      verifyPath: `/verify/v1/rounds/${ROUND_ID}`,
    });
    expect(body.previousRound).toEqual(member);
    expect(Object.isFrozen(body.previousRound)).toBe(true);
  });

  it("returns the session's fields as before beside the member", async () => {
    const body = await redeemWith(named);
    expect(body).toEqual({
      ...redeemAnswer,
      playToken: SEALED,
      previousRound: read,
    });
  });

  it("reads the member by name: a member it does not know is not returned", async () => {
    // What an older server or a newer one adds, in the answer and in the
    // member: only the named fields come back.
    const body = await redeemWith({ ...named, endedAt: "later", extra: 1 });
    expect(body.previousRound).toEqual(read);
    expect(Object.keys({ ...body.previousRound }).toSorted()).toEqual([
      "payout",
      "roundId",
      "status",
    ]);
    expect(Object.hasOwn({ ...body.previousRound }, "verifyPath")).toBe(false);
    h.server.answer("redeemLaunchCode", {
      kind: "success",
      body: {
        ...redeemAnswer,
        newerMember: { roundId: ROUND_ID },
      } as typeof redeemAnswer,
    });
    const other = await redeemLaunchCode(
      h.transport,
      { launchCode: FIXTURE_LAUNCH_CODE },
      { seal: h.seal },
    );
    expect(other.body).toEqual({ ...redeemAnswer, playToken: SEALED });
  });

  it.each([
    ["a string", "a round"],
    ["null", null],
    ["an array", [named]],
    ["no round id", { ...named, roundId: undefined }],
    ["a round id that is not a UUIDv7", { ...named, roundId: "round-1" }],
    [
      "an uppercase round id",
      {
        ...named,
        roundId: ROUND_ID.toUpperCase(),
        verifyPath: `/verify/v1/rounds/${ROUND_ID.toUpperCase()}`,
      },
    ],
    ["a close reason other than expired", { ...named, closeReason: "voided" }],
    ["no status", { ...named, status: undefined }],
    [
      "idle, which is never sent",
      { ...named, status: "idle", payout: undefined },
    ],
    ["a status it does not word", { ...named, status: "voided" }],
    ["a payout on a round in play", { ...named, status: "active" }],
    ["a payout on a canceled round", { ...named, status: "canceled" }],
    ["a payout that is not an amount", { ...named, payout: "1.94" }],
    [
      "a payout of a negative value",
      { ...named, payout: { ...amount, value: "-1" } },
    ],
    [
      "a payout with a leading zero",
      { ...named, payout: { ...amount, value: "01" } },
    ],
    [
      "a payout above 2^256 - 1",
      { ...named, payout: { ...amount, value: (2n ** 256n).toString() } },
    ],
    [
      "a payout with no formatted text",
      { ...named, payout: { ...amount, formatted: "" } },
    ],
    [
      "a payout with 65 characters of formatted text",
      { ...named, payout: { ...amount, formatted: "x".repeat(65) } },
    ],
    [
      "a payout with decimals above 77",
      { ...named, payout: { ...amount, decimals: 78 } },
    ],
    [
      "a payout with a bad unit",
      { ...named, payout: { ...amount, unit: "eur" } },
    ],
    ["no verify path", { ...named, verifyPath: undefined }],
    [
      "a verify path of another round",
      {
        ...named,
        verifyPath: "/verify/v1/rounds/01927c5e-3a4b-7c8d-9e0f-000000000000",
      },
    ],
    [
      "a verify path on another route",
      { ...named, verifyPath: `/play/v1/rounds/${ROUND_ID}` },
    ],
    [
      "an absolute verify URL",
      {
        ...named,
        verifyPath: `https://elsewhere.example/verify/v1/rounds/${ROUND_ID}`,
      },
    ],
  ])("drops a member with %s, and the redeem stands", async (_name, member) => {
    const body = await redeemWith(member);
    expect(Object.hasOwn(body, "previousRound")).toBe(false);
    expect(body).toEqual({ ...redeemAnswer, playToken: SEALED });
    expect(h.sealedTokens()).toHaveLength(1);
  });
});
