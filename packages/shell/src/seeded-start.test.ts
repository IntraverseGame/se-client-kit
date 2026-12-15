// The player-seed rule set through the open session, part 1 (W-83 to W-85; T-64, T-65): the seed stored before
// the bet leaves, the bet with its hash, the typed seed, a full or refusing store,
// and a bet with no answer. A scripted engine (fixtures/seeded-engine.ts) signs
// under the fixture runtime key and the pinned registry domains.

import {
  hashPlayerSeed,
  type Hex,
  mixPlayerSeed,
  typedSeedHex,
} from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { createEvidenceStore, createMemoryStorage } from "./evidence-store.ts";
import { runClock } from "./fixtures/clock-run.ts";
import { deferred, lost, problem } from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { createEngine } from "./fixtures/seeded-engine.ts";
import {
  BET,
  FRESH,
  recordingStorage,
  SECOND_FRESH,
  seededSession,
} from "./fixtures/seeded-session.ts";
import { BET_RECOVERY_MS } from "./seeded-bet.ts";

describe("the seed, the bet, and the first write (W-83, W-85; T-64, T-65)", () => {
  it("stores both seed parts before the bet leaves, and sends only the seed hash", async () => {
    const { opened, session, engine, store, storage } = await seededSession();
    let storedAtBet: unknown;
    opened.play.answer("startRound", request => {
      storedAtBet = store.get(store.list()[0] as string);
      return engine.start(request);
    });
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    expect(storedAtBet).toEqual({ fresh: FRESH, typed: "" });
    const [bet] = opened.play.sent("startRound");
    const body = bet?.body as Record<string, unknown>;
    expect(body["playerSeedHash"]).toBe(
      hashPlayerSeed(mixPlayerSeed(FRESH, "0x")),
    );
    // Neither part of the seed is in the bet.
    expect(JSON.stringify(body)).not.toContain(FRESH.slice(2));
    expect(storage.log[0]).toMatch(/^set se\.evidence\.v1\.pending-/u);
  });

  it("mixes a typed seed for the next bet only, and never reuses `fresh`", async () => {
    const { opened, session, engine } = await seededSession({
      engine: { deadlineIn: 300 },
    });
    expect(session.setPlayerSeed("my lucky seed")).toBe(true);
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    const first = opened.play.sent("startRound")[0]?.body as Record<
      string,
      unknown
    >;
    expect(first["playerSeedHash"]).toBe(
      hashPlayerSeed(
        mixPlayerSeed(FRESH, typedSeedHex("my lucky seed") as Hex),
      ),
    );
    const sent = opened.play.sent("submitPlayerStart")[0]?.body as Record<
      string,
      unknown
    >;
    expect(sent["typed"]).toBe(typedSeedHex("my lucky seed"));
    expect(sent["fresh"]).toBe(FRESH);
    expect(session.round()?.seeded?.seed).toEqual({
      typed: "my lucky seed",
      fresh: FRESH,
    });
    // The typed text applied to that bet only.
    const second = createEngine({
      kind: "book",
      roundId: "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3d",
    });
    opened.play.answer("startRound", second.start);
    opened.play.answer("submitPlayerStart", second.receive());
    opened.play.answer("getSnapshot", second.read("won"));
    await runClock(opened.clock, session.start(BET));
    const next = opened.play.sent("startRound")[1]?.body as Record<
      string,
      unknown
    >;
    expect(next["playerSeedHash"]).toBe(
      hashPlayerSeed(mixPlayerSeed(SECOND_FRESH, "0x")),
    );
  });

  it("takes a typed seed of 1 to 64 bytes only, and clears it with undefined", async () => {
    const { session } = await seededSession();
    expect(session.setPlayerSeed("")).toBe(false);
    expect(session.setPlayerSeed("x".repeat(65))).toBe(false);
    expect(session.setPlayerSeed("é".repeat(33))).toBe(false);
    expect(session.setPlayerSeed("x".repeat(64))).toBe(true);
    expect(session.setPlayerSeed(undefined)).toBe(true);
  });

  it("refuses the bet, sending nothing, when the store is full or refuses the write (W-85)", async () => {
    const full = createEvidenceStore(createMemoryStorage(), { maxRounds: 1 });
    expect(full.reserve({ fresh: `0x${"01".repeat(32)}`, typed: "" })).not.toBe(
      "full",
    );
    const a = await seededSession({ store: full });
    expect(await a.session.start(BET)).toEqual({
      kind: "refused",
      reason: "evidence-full",
    });
    expect(a.opened.play.sent("startRound")).toEqual([]);
    const refusing = await seededSession({
      storage: recordingStorage({ failWrites: true }),
    });
    expect(await refusing.session.start(BET)).toEqual({
      kind: "refused",
      reason: "evidence-full",
    });
    expect(refusing.opened.play.sent("startRound")).toEqual([]);
  });
});

describe("a bet with no answer (W-84)", () => {
  it("polls first after 0.5 s and continues with the round whose commitment carries its seed hash", async () => {
    const { opened, session, engine, store } = await seededSession();
    opened.play.answer("startRound", request => {
      engine.start(request);
      return lost(request);
    });
    opened.play.answer(
      "getSnapshot",
      engine.read("waiting"),
      engine.read("won"),
    );
    opened.play.answer("submitPlayerStart", engine.receive());
    const pending = session.start(BET);
    await settleMany();
    expect(opened.play.sent("getSnapshot")).toHaveLength(0);
    opened.clock.advance(499);
    await settleMany();
    expect(opened.play.sent("getSnapshot")).toHaveLength(0);
    opened.clock.advance(1);
    await runClock(opened.clock, pending);
    expect(opened.play.sent("startRound")).toHaveLength(1);
    expect(session.round()?.seeded?.stage).toBe("started");
    expect(store.list()).toEqual([engine.roundId]);
  });

  it("waits for a commitment the bet's answer does not carry yet", async () => {
    const { opened, session, engine, store } = await seededSession();
    opened.play.answer("startRound", engine.startBare);
    opened.play.answer(
      "getSnapshot",
      engine.read("bare"),
      engine.read("waiting"),
      engine.read("won"),
    );
    opened.play.answer("submitPlayerStart", engine.receive());
    await runClock(opened.clock, session.start(BET), 500);
    expect(opened.play.sent("startRound")).toHaveLength(1);
    expect(session.round()?.seeded?.stage).toBe("started");
    expect(store.get(engine.roundId)?.commitment).toBeDefined();
  });

  it("drops the seed when the engine says no round was made, and never bets again", async () => {
    const { opened, session, engine, store } = await seededSession();
    opened.play.answer("startRound", lost);
    opened.play.answer("getSnapshot", engine.idle);
    const read = await runClock(opened.clock, session.start(BET), 500);
    expect(read).toEqual({ kind: "network" });
    expect(opened.play.sent("startRound")).toHaveLength(1);
    expect(store.list()).toEqual([]);
    expect(session.round()).toBeUndefined();
  });

  it("stops at 15 s of elapsed time from the start of the recovery, a slow read included (RFC-011 section B)", async () => {
    const { opened, session, store } = await seededSession();
    opened.play.answer("startRound", lost);
    // The first read never answers: the old sum of the waits never ended.
    opened.play.answer("getSnapshot", deferred().responder);
    const startedAt = opened.clock.now();
    let endedAt: number | undefined;
    const pending = session.start(BET).then(read => {
      endedAt = opened.clock.now();
      return read;
    });
    const read = await runClock(opened.clock, pending, 250);
    expect(opened.play.sent("getSnapshot")).toHaveLength(1);
    expect(endedAt).toBe(startedAt + BET_RECOVERY_MS);
    // The slow read is aborted at the end: the transport stops it.
    expect(opened.play.sent("getSnapshot")[0]?.signal?.aborted).toBe(true);
    // Its fate is unknown: the failure shows and the seed stays (W-84).
    expect(read).toEqual({ kind: "network" });
    expect(store.list()).toHaveLength(1);
  });

  it("drops the seed of a bet the engine refused", async () => {
    const { opened, session, store } = await seededSession();
    opened.play.answer("startRound", problem(412, "FAILED_PRECONDITION"));
    const read = await session.start(BET);
    expect(read).toMatchObject({
      kind: "problem",
      problem: { code: "FAILED_PRECONDITION" },
    });
    expect(store.list()).toEqual([]);
    expect(opened.play.sent("getSnapshot")).toEqual([]);
  });
});
