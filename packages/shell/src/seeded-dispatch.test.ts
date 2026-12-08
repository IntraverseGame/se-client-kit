// The rule set a session starts under (W-82; T-62 to T-64): the start's
// answer must be a `se.snapshot/2` round; an answer of the old rule set is
// refused, signs nothing and keeps no seed.

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import { ok } from "./fixtures/fake-play.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";

describe("the Snapshot's version (W-82)", () => {
  it("refuses a v1 answer, holds no round, signs nothing, and drops the seed", async () => {
    const { opened, session, store, failed } = await seededSession({
      kind: "config",
    });
    opened.play.answer(
      "startRound",
      ok({ schema: "se.snapshot/1", status: "starting" }),
    );
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "old-rule-refused",
    });
    expect(session.round()).toBeUndefined();
    expect(store.list()).toEqual([]);
    expect(failed).toEqual([]);
    expect(opened.play.sent("submitPlayerStart")).toEqual([]);
    // The bet still carried a seed hash.
    const body = opened.play.sent("startRound")[0]?.body as Record<
      string,
      unknown
    >;
    expect(body["playerSeedHash"]).toMatch(/^0x[0-9a-f]{64}$/u);
  });

  it("runs the flow for a v2 answer", async () => {
    const { opened, session, engine } = await seededSession();
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.seeded?.stage).toBe("started");
  });
});
