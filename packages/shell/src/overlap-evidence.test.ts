// RFC-011 section H, W-85, W-100: the evidence of a round whose result has not
// shown yet. Besides every round in flight, a round whose result waits in the
// queue, or was released and not yet shown by the UI, keeps its record: a
// shown result always has its verify link's evidence. When such records fill
// the store, a bet is refused `evidence-full` until results show.

import { describe, expect, it } from "vitest";

import { createEvidenceStore } from "./evidence-store.ts";
import { lateCommitment, pass } from "./fixtures/early-result.ts";
import { otherRound, overlapping, receiveFor } from "./fixtures/overlap.ts";
import { settleMany } from "./fixtures/play-session.ts";
import type { Engine } from "./fixtures/seeded-engine-types.ts";
import { createEngine } from "./fixtures/seeded-engine.ts";
import { BET, recordingStorage } from "./fixtures/seeded-session.ts";
import { OVERLAP_MAX_DEPTH } from "./session-overlap.ts";

const THIRD_ROUND_ID = "01927c5e-8b3a-7f21-9c4d-000000000002";
const FOURTH_ROUND_ID = "01927c5e-8b3a-7f21-9c4d-000000000003";
const ROUND_PREFIX = "01927c5e-8b3a-7f21-9c4d-0000000000";

/** A round of the session with a numbered id. */
const engineAt = (n: number): Engine =>
  createEngine({ kind: "book", roundId: `${ROUND_PREFIX}${10 + n}` });

describe("the evidence of results not shown yet (RFC-011 section H)", () => {
  it("an early round stuck while later rounds finish: no record leaves before its result shows, and a bet is refused evidence-full until then", async () => {
    const store = createEvidenceStore(recordingStorage(), { maxRounds: 3 });
    const ctx = await overlapping(["overlap"], { store });
    const { opened, session, engine: first, results } = ctx;
    const second = otherRound();
    const third = createEngine({ kind: "book", roundId: THIRD_ROUND_ID });
    const fourth = createEngine({ kind: "book", roundId: FOURTH_ROUND_ID });
    const late = lateCommitment(first);
    opened.play.answer("startRound", first.startBare, second.start);
    opened.play.answer("startRound", third.start);
    opened.play.answer("submitPlayerStart", receiveFor(second, third));
    opened.play.answer("submitPlayerStart", receiveFor(second, third));
    opened.play.answer("submitPlayerStart", receiveFor(first));
    for (let read = 0; read < 40; read += 1) {
      opened.play.answer("getSnapshot", late.responder);
    }
    const bets = [session.start(BET), session.start(BET), session.start(BET)];
    await pass(ctx, 2_000);
    // The second and third ended; their results wait behind the first.
    expect(session.inFlight().roundIds).toEqual([first.roundId]);
    expect(results).toEqual([]);
    const ids = [first.roundId, second.roundId, third.roundId];
    expect(store.list()).toEqual(ids);
    // No record may leave: a fourth bet needs room and is refused.
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "evidence-full",
    });
    expect(store.list()).toEqual(ids);
    // The first ends: every result is released, none shown yet.
    late.show();
    await session.read();
    await pass(ctx, 2_000);
    await Promise.all(bets);
    expect(results.map(result => result.round.roundId)).toEqual(ids);
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "evidence-full",
    });
    expect(store.list()).toEqual(ids);
    // The UI shows the first two results: their records may leave now.
    session.resultShown(first.roundId);
    session.resultShown(second.roundId);
    opened.play.answer("startRound", fourth.startBare);
    void session.start(BET);
    await settleMany();
    expect(store.list()).toContain(fourth.roundId);
    expect(store.list()).toContain(third.roundId);
    expect(store.list()).not.toContain(first.roundId);
  });

  it("a result not shown yet holds its place of the depth: a bet is refused round-exists until one shows (F7)", async () => {
    const store = createEvidenceStore(recordingStorage(), { maxRounds: 20 });
    const ctx = await overlapping(["overlap"], { store });
    const { opened, session, results } = ctx;
    const earliest = engineAt(0);
    const ninth = engineAt(OVERLAP_MAX_DEPTH);
    const played = [
      earliest,
      ...Array.from({ length: OVERLAP_MAX_DEPTH - 1 }, (_, n) =>
        engineAt(n + 1),
      ),
    ];
    for (const engine of played) {
      opened.play.answer("startRound", engine.start);
      opened.play.answer("submitPlayerStart", receiveFor(...played));
      opened.play.answer("getSnapshot", engine.read("won"));
    }
    const bets = played.map(() => session.start(BET));
    await pass(ctx, 2_000);
    await Promise.all(bets);
    // Every round ended and was released; the UI has shown none.
    expect(session.inFlight().count).toBe(0);
    expect(results).toHaveLength(OVERLAP_MAX_DEPTH);
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "round-exists",
    });
    // One shows: its place is free again.
    session.resultShown(earliest.roundId);
    opened.play.answer("startRound", ninth.startBare);
    for (let read = 0; read < 10; read += 1) {
      opened.play.answer("getSnapshot", ninth.read("bare"));
    }
    void session.start(BET);
    await settleMany();
    expect(session.inFlight().roundIds).toEqual([ninth.roundId]);
  });

  it("counts ended rounds queued behind a slow first one: `full()` says so, as the refusal does (F9)", async () => {
    const store = createEvidenceStore(recordingStorage(), { maxRounds: 20 });
    const ctx = await overlapping(["overlap"], { store });
    const { opened, session, results } = ctx;
    const slow = engineAt(0);
    const later = Array.from({ length: OVERLAP_MAX_DEPTH - 1 }, (_, n) =>
      engineAt(n + 1),
    );
    opened.play.answer("startRound", slow.startBare);
    for (const engine of later) {
      opened.play.answer("startRound", engine.start);
      opened.play.answer("submitPlayerStart", receiveFor(...later));
    }
    for (let read = 0; read < 40; read += 1) {
      opened.play.answer("getSnapshot", slow.read("bare"));
    }
    void session.start(BET);
    for (let n = 0; n < later.length; n += 1) void session.start(BET);
    await pass(ctx, 2_000);
    // Only the slow round is in flight; the others ended, queued behind it.
    expect(session.inFlight().count).toBe(1);
    expect(results).toEqual([]);
    expect(session.full()).toBe(true);
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "round-exists",
    });
  });

  it("at depth 1, the previous round's record stays open through the next bet's reserve, as before", async () => {
    const inner = createEvidenceStore(recordingStorage());
    const opens: string[][] = [];
    const store = {
      ...inner,
      setOpenRounds: (ids: ReadonlySet<string>): void => {
        opens.push([...ids]);
        inner.setOpenRounds?.(ids);
      },
    };
    const ctx = await overlapping([], { store });
    const { opened, session, engine: first } = ctx;
    const second = otherRound();
    opened.play.answer("startRound", first.start);
    opened.play.answer("submitPlayerStart", receiveFor(first));
    for (let read = 0; read < 5; read += 1) {
      opened.play.answer("getSnapshot", first.read("won"));
    }
    await session.start(BET);
    await pass(ctx, 1_000);
    expect(session.depth()).toBe(1);
    const before = opens.length;
    expect(opens.at(-1)).toEqual([first.roundId]);
    opened.play.answer("startRound", second.start);
    opened.play.answer("submitPlayerStart", receiveFor(second));
    for (let read = 0; read < 5; read += 1) {
      opened.play.answer("getSnapshot", second.read("won"));
    }
    await session.start(BET);
    await pass(ctx, 1_000);
    // Never emptied: the first stays open until the second's record opens.
    expect(opens.slice(before).every(ids => ids.length > 0)).toBe(true);
    expect(opens.at(-1)).toEqual([second.roundId]);
  });
});
