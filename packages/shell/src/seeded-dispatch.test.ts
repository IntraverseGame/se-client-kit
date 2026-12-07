// The rule set a session starts under (W-82, W-97; T-62 to T-64): the start's
// answer decides, the old flow stays for `se.snapshot/1`, a page that refuses
// the old rule set signs nothing for it, and what the evidence store holds
// never includes the session token or the action key (rewrites the storage ban
// of the block rule set: this store is the one place the shell writes, and only
// the closed list of public fields goes in).

import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import { ok } from "./fixtures/fake-play.ts";
import { TOKEN } from "./fixtures/play-session.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";
import { printedForms, recordingRandom } from "./fixtures/seeded.ts";
import { issued } from "./fixtures/session-round.ts";

describe("the dispatch on the Snapshot's version (W-97)", () => {
  it("runs the old flow for a v1 answer, and drops the seed it stored", async () => {
    const { opened, session, store } = await seededSession({ kind: "config" });
    opened.play.answer("startRound", ok(issued.snapshot));
    const read = await session.start(BET);
    expect(read).toMatchObject({ kind: "snapshot" });
    expect(session.round()?.seeded).toBeUndefined();
    // The old flow judged it (the signed-start pins here are not its own).
    expect(session.round()?.failure).not.toBe("player-seed");
    expect(store.list()).toEqual([]);
    expect(opened.play.sent("submitPlayerStart")).toEqual([]);
    // The bet still carried a seed hash, which the old rule set ignores.
    const body = opened.play.sent("startRound")[0]?.body as Record<
      string,
      unknown
    >;
    expect(body["playerSeedHash"]).toMatch(/^0x[0-9a-f]{64}$/u);
  });

  it("refuses an old rule set start when asked to, holds no round, and signs nothing", async () => {
    const { opened, session, store, failed } = await seededSession({
      session: { refuseOldRuleStarts: true },
    });
    opened.play.answer("startRound", ok(issued.snapshot));
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "old-rule-refused",
    });
    expect(session.round()).toBeUndefined();
    expect(store.list()).toEqual([]);
    expect(failed).toEqual([]);
  });

  it("runs the new flow for a v2 answer even when old starts are refused", async () => {
    const { opened, session, engine } = await seededSession({
      session: { refuseOldRuleStarts: true },
    });
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.seeded?.stage).toBe("started");
  });
});

describe("what the shell writes to the evidence store (W-85; rewritten storage ban)", () => {
  const SECRET_FORMS = [TOKEN, ...printedForms(recordingRandom(1)(32))];

  const leaks = (values: readonly string[]): string[] =>
    SECRET_FORMS.filter(form => values.some(value => value.includes(form)));

  it("never holds the session token or the key's bytes, after a whole round", async () => {
    const { opened, session, engine, storage } = await seededSession();
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    expect(storage.keys().length).toBeGreaterThan(1);
    expect(leaks(storage.values())).toEqual([]);
  });

  it("holds only the names of the closed list", async () => {
    const { opened, session, engine, storage } = await seededSession();
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    const record = JSON.parse(
      storage.getItem(`se.evidence.v1.${engine.roundId}`) as string,
    ) as Record<string, unknown>;
    expect(Object.keys(record).toSorted()).toEqual([
      "commitment",
      "fresh",
      "kind",
      "receipt",
      "roundId",
      "secret",
      "start",
      "typed",
    ]);
  });

  it("the scan itself fails on a planted token or key", () => {
    expect(leaks([`{"token":"${TOKEN}"}`])).toEqual([TOKEN]);
    const [key] = printedForms(recordingRandom(1)(32));
    expect(leaks([`x${key}y`])).toEqual([key]);
    expect(leaks(['{"fresh":"0x01"}'])).toEqual([]);
  });
});
