// W-86: the shell's background read after a result or a board from the start's
// answer fails, or gets no response.

import { describe, expect, it } from "vitest";

import { mountedBook, mountedConfig } from "./fixtures/answer-open.ts";
import { runClock } from "./fixtures/clock-run.ts";
import { changes, pass } from "./fixtures/early-result.ts";
import { lost, problem } from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { BET } from "./fixtures/seeded-session.ts";

const failures = [
  ["a typed error", problem(500, "INTERNAL"), "problem"],
  ["no response", lost, "network"],
] as const;

describe("a failed background read (W-42, W-86)", () => {
  it.each(failures)(
    "slot: %s leaves the next bet open and says nothing",
    async (_, failure) => {
      const ctx = await mountedBook();
      const { opened, session, read } = ctx;
      const seen = changes(ctx);
      await runClock(opened.clock, session.start(BET));
      opened.play.answer("getSnapshot", lost, lost, lost, lost, lost, lost);
      read.release(failure);
      await pass(ctx, 5_000);
      expect(seen.map(change => change.read.kind)).not.toContain("problem");
      expect(seen.map(change => change.read.kind)).not.toContain("network");
      expect(session.round()).toMatchObject({
        over: true,
        result: { status: "won" },
      });
    },
  );

  it.each(failures)(
    "steps: %s is told, and the reads go on until the round is read",
    async (_, failure, kind) => {
      const ctx = await mountedConfig();
      const { opened, session, engine, read } = ctx;
      const seen = changes(ctx);
      await runClock(opened.clock, session.start(BET));
      opened.play.answer("getSnapshot", engine.read("active", { version: 12 }));
      read.release(failure);
      await settleMany();
      expect(seen.map(change => change.read.kind)).toContain(kind);
      // After a typed error the next read is 10 s on.
      await pass(ctx, 10_500);
      expect(seen.at(-1)?.read).toMatchObject({
        kind: "snapshot",
        snapshot: { version: 12 },
      });
    },
  );

  it("steps: a typed error is told once, read again slowly, and cleared by a good read", async () => {
    const ctx = await mountedConfig();
    const { opened, session, engine, read } = ctx;
    const seen = changes(ctx);
    await runClock(opened.clock, session.start(BET));
    const failed = problem(500, "INTERNAL");
    opened.play.answer(
      "getSnapshot",
      failed,
      failed,
      engine.read("active", { version: 12 }),
    );
    read.release(failed);
    await pass(ctx, 9_000);
    const sent = opened.play.sent("getSnapshot").length;
    await pass(ctx, 30_000);
    const kinds = seen.map(change => change.read.kind);
    expect(kinds.filter(kind => kind === "problem")).toHaveLength(1);
    // One read in the first 9 s after the error, the rest 10 s apart.
    expect(opened.play.sent("getSnapshot").length - sent).toBe(3);
    expect(seen.at(-1)?.read).toMatchObject({
      kind: "snapshot",
      snapshot: { version: 12 },
    });
  });
});
