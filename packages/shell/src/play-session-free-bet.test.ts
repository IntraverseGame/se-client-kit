// T-52 (#280, W-22, W-31): a free bet through the open session, on the scripted
// Play API. A start given a grant's id sends it as `grantId` beside the bet, a
// config round and a book round alike, and the one resend repeats it; the
// round state records it beside `bet`. Without a grant the body has no such
// field (play-session-play.test.ts).

import { describe, expect, it } from "vitest";

import { bookSnapshot } from "./fixtures/book.ts";
import { lost, ok } from "./fixtures/fake-play.ts";
import { open, sessionOf, settleMany } from "./fixtures/play-session.ts";
import { ROUND_REQUEST } from "./fixtures/round-auth.ts";
import { issued } from "./fixtures/session-round.ts";

const GRANT_ID = "01927c5e-8b3a-7f21-9c4d-5e6f7a8b9c0d";
const BET = { value: ROUND_REQUEST.bet.value, unit: ROUND_REQUEST.bet.unit };

describe("a free bet's start (W-22)", () => {
  it("sends the grant's id with the bet, and the round state records it beside the bet", async () => {
    const opened = await open();
    const session = sessionOf(opened);
    opened.play.answer("startRound", ok(issued.snapshot));
    const read = await session.start(ROUND_REQUEST.bet, GRANT_ID);
    expect(read.kind).toBe("snapshot");
    const [start] = opened.play.sent("startRound");
    expect(start?.body).toMatchObject({ bet: BET, grantId: GRANT_ID });
    expect(session.round()).toEqual({
      roundId: issued.snapshot.roundId,
      bet: BET,
      grantId: GRANT_ID,
      verdict: "ready",
      outOfSync: false,
      cashOutOffered: false,
      cancel: "none",
    });
  });

  it("carries the grant's id in a bet whose answer is lost, which is polled, never sent again (W-36, W-84)", async () => {
    const opened = await open();
    const session = sessionOf(opened);
    opened.play.answer("startRound", lost);
    opened.play.answer("getSnapshot", ok(bookSnapshot("idle")));
    const pending = session.start(ROUND_REQUEST.bet, GRANT_ID);
    await settleMany();
    opened.clock.advance(500);
    expect(await pending).toEqual({ kind: "network" });
    const sent = opened.play.sent("startRound");
    expect(sent).toHaveLength(1);
    expect(sent[0]?.body).toMatchObject({ grantId: GRANT_ID });
  });

  it("records the grant of a book round beside its bet", async () => {
    const opened = await open();
    const session = sessionOf(opened);
    opened.play.answer("getSnapshot", ok(bookSnapshot("idle")));
    await session.read();
    opened.play.answer("startRound", ok(bookSnapshot("starting")));
    await session.start(ROUND_REQUEST.bet, GRANT_ID);
    const [start] = opened.play.sent("startRound");
    expect(start?.body).toMatchObject({ grantId: GRANT_ID });
    expect(session.round()).toMatchObject({ bet: BET, grantId: GRANT_ID });
  });

  it.each(["", "   "])(
    "refuses a blank grant id %j with nothing sent",
    async id => {
      const opened = await open();
      const session = sessionOf(opened);
      expect(await session.start(ROUND_REQUEST.bet, id)).toEqual({
        kind: "refused",
        reason: "invalid-input",
      });
      expect(opened.play.sent("startRound")).toHaveLength(0);
      expect(session.round()).toBeUndefined();
    },
  );
});
