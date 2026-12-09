// T-65 (W-86): a book round's result from the start's answer. The receipt
// accepted the start and the answer's `draw` and `payout` validate: the start
// resolves before the Snapshot read answers, the round is over for the session
// (the next bet may start), and the result carries no balance. Otherwise (no
// `draw` or `payout`, an invalid one, a receipt that did not accept the start)
// the round waits for the read, as before.

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import {
  answered,
  changes,
  resultWith,
  statusOf,
  type Json,
} from "./fixtures/early-result.ts";
import { deferred } from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { bookAnswerResult, createEngine } from "./fixtures/seeded-engine.ts";
import { BET } from "./fixtures/seeded-session.ts";

describe("the early unlock (W-86)", () => {
  it("resolves the start before the Snapshot read answers, with the result and no balance", async () => {
    const ctx = await answered();
    const { opened, session, engine } = ctx;
    const read = deferred();
    opened.play.answer("getSnapshot", read.responder);
    const answer = await runClock(opened.clock, session.start(BET));
    // The start's answer is the round's `starting` Snapshot; the read is held.
    expect(statusOf(answer)).toBe("starting");
    const round = session.round();
    expect(round?.over).toBe(true);
    expect(round?.result).toEqual({
      status: "won",
      payout: {
        value: "200",
        decimals: 2,
        unit: "EUR",
        formatted: "€2.00",
      },
    });
    expect(round?.result).not.toHaveProperty("balance");
    // The receipt reads "Checking…" until the read lands (W-59).
    expect(round?.seeded.revealChecked).toBe(false);
    expect(round?.seeded.seed).toBeUndefined();
    expect(round?.verdict).toBe("ready");
    // The read went at once, and the next bet is not refused `round-exists`.
    expect(opened.play.sent("getSnapshot")).toHaveLength(2);
    const second = createEngine({
      kind: "book",
      roundId: "01927c5e-8b3a-7f21-9c4d-000000000002",
    });
    opened.play.answer("startRound", second.start);
    opened.play.answer("submitPlayerStart", second.receive());
    opened.play.answer("getSnapshot", second.read("won"));
    const next = await runClock(opened.clock, session.start(BET));
    expect(next.kind).toBe("snapshot");
    expect(opened.play.sent("startRound")).toHaveLength(2);
    read.release(engine.read("won"));
    await settleMany();
    expect(ctx.failed).toEqual([]);
  });

  it("derives `lost` from a payout of 0", async () => {
    const ctx = await answered(
      resultWith(result => {
        (result["payout"] as Json)["value"] = "0";
        (result["payout"] as Json)["formatted"] = "€0.00";
      }),
    );
    const { opened, session } = ctx;
    opened.play.answer("getSnapshot", deferred().responder);
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.result?.status).toBe("lost");
    expect(session.round()?.over).toBe(true);
  });

  it("lands the read: the checks run, the result goes, and the read reaches the UI as a read", async () => {
    const ctx = await answered();
    const { opened, session, engine } = ctx;
    const seen = changes(ctx);
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    await settleMany();
    const round = session.round();
    expect(round?.result).toBeUndefined();
    expect(round?.over).toBe(true);
    expect(round?.seeded.revealChecked).toBe(true);
    expect(round?.seeded.seed).toBeDefined();
    expect(seen.map(change => change.source)).toEqual(["read"]);
    expect(seen.map(change => statusOf(change.read))).toEqual(["won"]);
    expect(ctx.failed).toEqual([]);
  });

  it.each([
    ["no draw", resultWith(result => delete result["draw"])],
    ["no payout", resultWith(result => delete result["payout"])],
    [
      "an invalid payout",
      resultWith(result => {
        (result["payout"] as Json)["value"] = 200;
      }),
    ],
    [
      "an invalid draw",
      resultWith(result => {
        (result["draw"] as Json)["index"] = "2";
      }),
    ],
  ])("waits for the read when the answer has %s", async (_name, extra) => {
    const ctx = await answered(extra);
    const { opened, session } = ctx;
    const read = deferred();
    opened.play.answer("getSnapshot", read.responder);
    const call = session.start(BET);
    let done = false;
    void call.then(() => {
      done = true;
      return done;
    });
    await settleMany();
    opened.clock.advance(250);
    await settleMany();
    expect(done).toBe(false);
    read.release(ctx.engine.read("won"));
    const answer = await runClock(opened.clock, call);
    expect(statusOf(answer)).toBe("won");
    expect(session.round()?.result).toBeUndefined();
  });

  it("waits for the read when the answer carries no result at all", async () => {
    // The receipt alone, as before W-86's early unlock.
    const ctx = await answered({});
    const { opened, session, engine } = ctx;
    opened.play.answer("getSnapshot", engine.read("won"));
    const answer = await runClock(opened.clock, session.start(BET));
    expect(statusOf(answer)).toBe("won");
    expect(session.round()?.result).toBeUndefined();
  });

  it("waits for the read when the receipt does not accept the start", async () => {
    // Late (2): the refused state; the result in the answer is not taken.
    const ctx = await answered(bookAnswerResult(), 2);
    const { opened, session, engine } = ctx;
    opened.play.answer("getSnapshot", engine.read("canceled"));
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.result).toBeUndefined();
    expect(session.round()?.seeded.stage).toBe("refused");
    expect(opened.play.sent("getSnapshot")).toHaveLength(2);
  });

  it("unlocks a free-bet round (`grantId`) the same way", async () => {
    const ctx = await answered();
    const { opened, session } = ctx;
    opened.play.answer("getSnapshot", deferred().responder);
    await runClock(opened.clock, session.start(BET, "grant-1"));
    expect(opened.play.sent("startRound")[0]?.body).toMatchObject({
      grantId: "grant-1",
    });
    expect(session.round()).toMatchObject({
      grantId: "grant-1",
      over: true,
      result: { status: "won" },
    });
  });
});
