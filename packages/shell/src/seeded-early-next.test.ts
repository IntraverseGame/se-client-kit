// T-66 (W-86, W-87, W-88): a book round's own Snapshot read once the next bet
// made another round the session's. No further read is made for the earlier
// round, so reads never pile up; a read already in flight is still checked,
// without letting a second start through while the next round is open; and
// only a read that shows the earlier round over reaches the UI.

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import { answered, changes, pass, statusOf } from "./fixtures/early-result.ts";
import { deferred, lost } from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { createEngine } from "./fixtures/seeded-engine.ts";
import { BET } from "./fixtures/seeded-session.ts";

const NEXT_ROUND = "01927c5e-8b3a-7f21-9c4d-000000000002";

describe("the earlier round's read once the next bet started (W-86)", () => {
  it("makes no further read once a next bet made another round the session's", async () => {
    const ctx = await answered();
    const { opened, session } = ctx;
    // Every read fails with no response: the round's read alone would repeat
    // for ever, and one per round would pile up.
    opened.play.answer(
      "getSnapshot",
      ...Array.from({ length: 80 }, () => lost),
    );
    await runClock(opened.clock, session.start(BET), 0);
    await settleMany();
    const next = createEngine({ kind: "book", roundId: NEXT_ROUND });
    opened.play.answer("startRound", next.start);
    opened.play.answer("submitPlayerStart", next.receive());
    await runClock(opened.clock, session.start(BET), 0);
    expect(session.round()?.roundId).toBe(NEXT_ROUND);
    const reads = opened.play.sent("getSnapshot").length;
    await pass(ctx, 20_000);
    expect(opened.play.sent("getSnapshot")).toHaveLength(reads);
  });

  it("keeps the next round held when the earlier round's read lands after it started", async () => {
    const ctx = await answered();
    const { opened, session, engine } = ctx;
    const seen = changes(ctx);
    const read = deferred();
    opened.play.answer("getSnapshot", read.responder);
    await runClock(opened.clock, session.start(BET), 0);
    // The next round's start has no result in its answer: its read shows it
    // still `waiting` (W-86's fallback), so it stays open.
    const next = createEngine({ kind: "book", roundId: NEXT_ROUND });
    opened.play.answer("startRound", next.start);
    opened.play.answer("submitPlayerStart", next.receive());
    opened.play.answer("getSnapshot", next.read("waiting", { version: 9 }));
    await runClock(opened.clock, session.start(BET), 0);
    expect(session.round()).toMatchObject({ roundId: NEXT_ROUND, over: false });
    // The earlier round's read lands now: its checks see it, and the open
    // round stays held, so a start sends nothing.
    read.release(engine.read("won"));
    await settleMany();
    expect(ctx.failed).toEqual([]);
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "round-exists",
    });
    expect(opened.play.sent("startRound")).toHaveLength(2);
    // Its result still reaches the UI, as a read.
    expect(seen.map(change => change.source)).toEqual(["read"]);
    expect(seen.map(change => statusOf(change.read))).toEqual(["won"]);
  });

  it("gives the UI no earlier state of the round once the next one started", async () => {
    const ctx = await answered();
    const { opened, session, engine } = ctx;
    const seen = changes(ctx);
    const read = deferred();
    opened.play.answer("getSnapshot", read.responder);
    await runClock(opened.clock, session.start(BET), 0);
    const next = createEngine({ kind: "book", roundId: NEXT_ROUND });
    opened.play.answer("startRound", next.start);
    opened.play.answer("submitPlayerStart", next.receive());
    opened.play.answer("getSnapshot", next.read("won"));
    await runClock(opened.clock, session.start(BET), 0);
    read.release(engine.read("waiting", { version: 6 }));
    await pass(ctx, 10_000);
    expect(seen).toEqual([]);
    // Nothing more is read for the earlier round.
    expect(opened.play.sent("getSnapshot")).toHaveLength(3);
  });
});
