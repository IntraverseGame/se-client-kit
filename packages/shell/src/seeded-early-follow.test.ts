// T-66 (W-86, W-87): the shell's own Snapshot read after a book round's early
// result, repeated with W-35's backoff until the round shows `won` or `lost`
// and stopped on a typed error or the session's end, and the agreement check
// of that read against the start's answer (payout value, payout currency, draw
// index; never a status).

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import {
  answered,
  changes,
  edited,
  lateCommitment,
  pass,
  resultWith,
  type Json,
} from "./fixtures/early-result.ts";
import { deferred, lost, problem } from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { bookAnswerResult, createEngine } from "./fixtures/seeded-engine.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";

describe("the shell's own read (W-86)", () => {
  it("repeats with W-35's backoff while the round is `starting`, then stops at `won`", async () => {
    const ctx = await answered();
    const { opened, session, engine } = ctx;
    const seen = changes(ctx);
    opened.play.answer(
      "getSnapshot",
      engine.read("waiting", { version: 6 }),
      lost,
      engine.read("waiting", { version: 6 }),
      engine.read("won"),
    );
    await runClock(opened.clock, session.start(BET), 0);
    await settleMany();
    // Bet's commitment read is the first; the shell's first read goes at once.
    const reads = (): number => opened.play.sent("getSnapshot").length - 1;
    expect(reads()).toBe(1);
    // A `starting` read is no mismatch: it is read again after 500 ms.
    expect(ctx.failed).toEqual([]);
    expect(session.round()?.result).toBeDefined();
    await pass(ctx, 499);
    expect(reads()).toBe(1);
    await pass(ctx, 1);
    expect(reads()).toBe(2);
    // No response: read again after 1 s, then 2 s.
    await pass(ctx, 1_000);
    expect(reads()).toBe(3);
    await pass(ctx, 2_000);
    expect(reads()).toBe(4);
    expect(session.round()?.result).toBeUndefined();
    expect(session.round()?.seeded.revealChecked).toBe(true);
    // Held at `won`: nothing more is read, and no failed read reached the UI.
    await pass(ctx, 10_000);
    expect(reads()).toBe(4);
    expect(seen.every(change => change.read.kind === "snapshot")).toBe(true);
    expect(seen.every(change => change.source === "read")).toBe(true);
    expect(ctx.failed).toEqual([]);
  });

  it("stops on a typed error and changes nothing the player sees", async () => {
    const ctx = await answered();
    const { opened, session } = ctx;
    const seen = changes(ctx);
    opened.play.answer("getSnapshot", problem(503, "UNAVAILABLE"));
    await runClock(opened.clock, session.start(BET), 0);
    await pass(ctx, 10_000);
    expect(opened.play.sent("getSnapshot")).toHaveLength(2);
    expect(seen).toEqual([]);
    expect(session.round()).toMatchObject({
      over: true,
      result: { status: "won" },
      verdict: "ready",
    });
    expect(session.round()?.seeded.revealChecked).toBe(false);
  });

  it("stops when the session ends", async () => {
    const ctx = await answered();
    const { opened, session, engine } = ctx;
    opened.play.answer("getSnapshot", engine.read("waiting", { version: 6 }));
    await runClock(opened.clock, session.start(BET), 0);
    await settleMany();
    session.end();
    await pass(ctx, 10_000);
    expect(opened.play.sent("getSnapshot")).toHaveLength(2);
  });

  it("ignores a stale read, which decides nothing, and checks the next one", async () => {
    const ctx = await answered();
    const { opened, session, engine } = ctx;
    opened.play.answer(
      "getSnapshot",
      // Lower than the round's latest (5): not read in, so not compared.
      edited(engine.read("won", { version: 4 }), body => {
        (body["payout"] as Json)["value"] = "999";
      }),
      engine.read("won"),
    );
    await runClock(opened.clock, session.start(BET), 0);
    await pass(ctx, 500);
    expect(opened.play.sent("getSnapshot")).toHaveLength(3);
    expect(ctx.failed).toEqual([]);
    expect(session.round()?.seeded.revealChecked).toBe(true);
  });
});

describe("the agreement check (W-87)", () => {
  it.each([
    [
      "payout-value",
      resultWith(result => {
        (result["payout"] as Json)["value"] = "300";
        (result["payout"] as Json)["formatted"] = "€3.00";
      }),
    ],
    [
      "payout-currency",
      resultWith(result => {
        (result["payout"] as Json)["unit"] = "USD";
        (result["payout"] as Json)["formatted"] = "$2.00";
      }),
    ],
    [
      "draw-index",
      resultWith(result => {
        (result["draw"] as Json)["index"] = 5;
      }),
    ],
  ])("fails the round on a differing %s", async (reason, extra) => {
    const ctx = await answered(extra);
    const { opened, session, engine } = ctx;
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET), 0);
    await settleMany();
    expect(session.round()?.verdict).toBe("failed");
    expect(session.round()?.seededFailure).toEqual({
      check: "agreement",
      reason,
    });
    expect(ctx.failed).toEqual([
      {
        roundId: engine.roundId,
        failure: { check: "agreement", reason },
      },
    ]);
    // W-88: no further bet in this page.
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "round-failed",
    });
  });

  it("does not compare the status: a `lost` read with the answer's payout agrees", async () => {
    const ctx = await answered();
    const { opened, session, engine } = ctx;
    // The fixture's `lost` read keeps the vector's payout and draw.
    opened.play.answer("getSnapshot", engine.read("lost"));
    await runClock(opened.clock, session.start(BET), 0);
    await settleMany();
    expect(ctx.failed).toEqual([]);
    expect(session.round()?.verdict).toBe("ready");
  });

  it("checks a read that lands after the next bet started", async () => {
    const ctx = await answered(
      resultWith(result => {
        (result["draw"] as Json)["index"] = 5;
      }),
    );
    const { opened, session, engine } = ctx;
    const read = deferred();
    opened.play.answer("getSnapshot", read.responder);
    await runClock(opened.clock, session.start(BET), 0);
    const second = createEngine({
      kind: "book",
      roundId: "01927c5e-8b3a-7f21-9c4d-000000000002",
    });
    opened.play.answer("startRound", second.start);
    opened.play.answer("submitPlayerStart", second.receive());
    opened.play.answer("getSnapshot", second.read("won"));
    const next = session.start(BET);
    await settleMany();
    // The first round's read lands while the next bet is in flight (W-88: a
    // next bet may already be in flight when a check fails).
    read.release(engine.read("won"));
    await runClock(opened.clock, next);
    expect(ctx.failed).toEqual([
      {
        roundId: engine.roundId,
        failure: { check: "agreement", reason: "draw-index" },
      },
    ]);
  });
});

describe("a late commitment (W-84, W-86)", () => {
  it("follows the round whose result came after `begin` stopped waiting", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session, engine } = ctx;
    opened.play.answer("getSnapshot", engine.idle);
    await session.read();
    opened.play.answer("startRound", engine.startBare);
    opened.play.answer(
      "submitPlayerStart",
      engine.receive(1, { extra: bookAnswerResult() }),
    );
    // The commitment shows only once the bet's wait is over: every read is
    // `starting` with no commitment until `late` is set, then the commitment,
    // then the result.
    const late = lateCommitment(engine);
    opened.play.answer(
      "getSnapshot",
      ...Array.from({ length: 60 }, () => late.responder),
    );
    await runClock(opened.clock, session.start(BET), 500);
    expect(session.round()?.seeded.stage).toBe("awaiting-commitment");
    expect(session.round()?.over).toBe(false);
    late.show();
    // A read of the session shows the commitment: the start goes, its answer
    // gives the result, and the shell reads the round to its end.
    await session.read();
    await pass(ctx, 1_000);
    expect(late.shown()).toBe(2);
    const round = session.round();
    expect(round?.over).toBe(true);
    expect(round?.result).toBeUndefined();
    expect(round?.seeded.revealChecked).toBe(true);
    expect(ctx.failed).toEqual([]);
  });
});
