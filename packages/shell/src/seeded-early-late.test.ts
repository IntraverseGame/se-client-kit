// T-65 (W-84, W-86, W-61): a book round whose commitment came after `begin`
// stopped waiting, and whose result then came from its start's answer. No call
// of the UI is in flight to carry that result: the session tells the UI at
// once, as a read of the round, and a run of autoplay goes on from it, both
// before the shell's own Snapshot read answers.

import { describe, expect, it } from "vitest";

import { POLICY } from "./fixtures/autoplay.ts";
import { runClock } from "./fixtures/clock-run.ts";
import {
  changes,
  heldAfterCommitment,
  lateCommitment,
  pass,
} from "./fixtures/early-result.ts";
import { deferred } from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { bookAnswerResult, createEngine } from "./fixtures/seeded-engine.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";

const FIRST_ROUND = "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3c";
const SECOND_ROUND = "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3d";

describe("a result after a late commitment (W-84, W-86)", () => {
  it("is told to the UI at once, before the shell's read answers", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session, engine } = ctx;
    opened.play.answer("getSnapshot", engine.idle);
    await session.read();
    opened.play.answer("startRound", engine.startBare);
    opened.play.answer(
      "submitPlayerStart",
      engine.receive(1, { extra: bookAnswerResult() }),
    );
    const late = lateCommitment(engine);
    const reads = heldAfterCommitment(late);
    opened.play.answer(
      "getSnapshot",
      ...Array.from({ length: 60 }, () => reads.responder),
    );
    await runClock(opened.clock, session.start(BET), 500);
    expect(session.round()?.over).toBe(false);
    const seen = changes(ctx);
    late.show();
    await session.read();
    await settleMany();
    expect(reads.held()).toBe(true);
    expect(session.round()).toMatchObject({
      over: true,
      result: { status: "won" },
    });
    // The UI hears of it now, as a read of the round, while the read waits.
    expect(seen).toHaveLength(1);
    expect(seen[0]).toMatchObject({
      source: "read",
      read: { kind: "snapshot", snapshot: { roundId: engine.roundId } },
    });
  });

  it("lets a run of autoplay go on, before the shell's read answers (W-61)", async () => {
    const ctx = await seededSession({ kind: "book" });
    const { opened, session } = ctx;
    const first = createEngine({
      kind: "book",
      roundId: FIRST_ROUND,
      autoplay: POLICY,
    });
    const second = createEngine({
      kind: "book",
      roundId: SECOND_ROUND,
      autoplay: POLICY,
    });
    opened.play.answer("getSnapshot", first.idle);
    await session.read();
    opened.play.answer("startRound", first.startBare);
    // The start's answer comes after the read that showed the commitment.
    const started = deferred();
    opened.play.answer("submitPlayerStart", started.responder);
    const late = lateCommitment(first);
    const reads = heldAfterCommitment(late);
    opened.play.answer(
      "getSnapshot",
      ...Array.from({ length: 60 }, () => reads.responder),
    );
    const sources = changes(ctx);
    expect(
      session.autoplay({ count: 2, bet: BET, minIntervalMs: 2500 }),
    ).toEqual({ ok: true });
    // The start stops waiting for the commitment and answers: the run waits
    // on the round.
    await pass(ctx, 45_000);
    expect(sources.map(change => change.source)).toEqual(["autoplay"]);
    expect(session.round()?.over).toBe(false);
    opened.play.answer("startRound", second.start);
    opened.play.answer(
      "submitPlayerStart",
      second.receive(1, { extra: bookAnswerResult() }),
    );
    late.show();
    await session.read();
    started.release(first.receive(1, { extra: bookAnswerResult() }));
    await pass(ctx, 3000);
    // The result came; the next start went after the interval, with the
    // round's read still unanswered.
    expect(reads.held()).toBe(true);
    expect(opened.play.sent("startRound")).toHaveLength(2);
  });
});
