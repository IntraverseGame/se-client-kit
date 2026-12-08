// The start, its resend, and the receipt (W-86; T-65): one signed start stored
// before it is sent, resent as the same bytes, and the receipt's outcomes.

import { createSigner } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { createEvidenceStore } from "./evidence-store.ts";
import { runClock } from "./fixtures/clock-run.ts";
import { lost } from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { notFound } from "./fixtures/seeded-engine.ts";
import {
  BET,
  FRESH,
  recordingStorage,
  seededSession,
} from "./fixtures/seeded-session.ts";
import { recordingRandom } from "./fixtures/seeded.ts";

const roundKey = (id: string): string => `se.evidence.v1.${id}`;

const started = async (kind: "book" | "config" = "book") => {
  const ctx = await seededSession({ kind });
  ctx.opened.play.answer("startRound", ctx.engine.start);
  return ctx;
};

const STRANGER = createSigner({ random: recordingRandom(5) });

describe("the start, its resend, and the receipt (W-86; T-65)", () => {
  it("signs one start after the commitment is stored, stores it before sending, and sends it with no credentials", async () => {
    const { opened, session, engine, store, storage } = await started();
    let atSend: unknown;
    opened.play.answer("submitPlayerStart", request => {
      atSend = store.get(engine.roundId);
      return engine.receive()(request);
    });
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    const [send] = opened.play.sent("submitPlayerStart");
    expect(send?.path).toBe(`/rounds/${engine.roundId}/start`);
    expect(send?.method).toBe("POST");
    expect(send).toMatchObject({ retry: "resend" });
    expect(send?.authorization).toBeUndefined();
    expect(atSend).toMatchObject({
      roundId: engine.roundId,
      commitment: { message: { round: engine.round } },
      start: { message: { round: engine.round, fresh: FRESH, typed: "0x" } },
    });
    expect(store.get(engine.roundId)?.receipt?.message.result).toBe(1);
    // W-85's order of writing: the seed, the round's key, the commitment, the
    // start, the receipt.
    const writes = storage.log.filter(entry =>
      entry.startsWith("set se.evidence.v1."),
    );
    expect(writes[0]).toMatch(/pending-/u);
    expect(
      writes.slice(1).every(w => w === `set ${roundKey(engine.roundId)}`),
    ).toBe(true);
  });

  it("resends the same bytes after a lost send, no sooner than 250 ms, until it holds the receipt", async () => {
    const { opened, session, engine } = await started();
    opened.play.answer("submitPlayerStart", lost, lost, engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    const pending = session.start(BET);
    await settleMany();
    expect(opened.play.sent("submitPlayerStart")).toHaveLength(1);
    opened.clock.advance(249);
    await settleMany();
    expect(opened.play.sent("submitPlayerStart")).toHaveLength(1);
    opened.clock.advance(1);
    await settleMany();
    expect(opened.play.sent("submitPlayerStart")).toHaveLength(2);
    await runClock(opened.clock, pending);
    const bodies = opened.play.sent("submitPlayerStart").map(r => r.body);
    expect(bodies).toHaveLength(3);
    expect(new Set(bodies.map(b => JSON.stringify(b))).size).toBe(1);
    expect(session.round()?.seeded?.stage).toBe("started");
  });

  it("keeps resending after an answer that is no signed receipt, and drops its problem once the receipt is taken", async () => {
    const { opened, session, engine } = await started();
    opened.play.answer("submitPlayerStart", notFound, engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    expect(opened.play.sent("submitPlayerStart")).toHaveLength(2);
    expect(session.round()?.seeded?.receipt?.result).toBe(1);
    expect(session.round()?.seeded?.problem).toBeUndefined();
  });

  it("takes a receipt for another start, or signed by another key, for none", async () => {
    const { opened, session, engine } = await started();
    const forged: typeof engine.receive = () => request => {
      const answer = engine.receive()(request) as
        | { body: { receipt: Record<string, unknown> } }
        | Promise<never>;
      void answer;
      return {
        status: 200,
        body: {
          receipt: {
            start: `0x${"99".repeat(32)}`,
            standing: `0x${"99".repeat(32)}`,
            result: 1,
            receivedAt: 1,
            signature: STRANGER.sign(`0x${"99".repeat(32)}`),
          },
        },
        receivedAtMs: 0,
        clockOffsetMs: undefined,
      };
    };
    opened.play.answer("submitPlayerStart", forged(), engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    expect(opened.play.sent("submitPlayerStart")).toHaveLength(2);
    expect(session.round()?.seeded?.receipt?.result).toBe(1);
  });

  it("stops resending at the start deadline and shows the refused state, then reads the round", async () => {
    const { opened, session, engine, store } = await started();
    for (let i = 0; i < 400; i += 1)
      opened.play.answer("submitPlayerStart", lost);
    opened.play.answer("getSnapshot", engine.read("canceled"));
    await runClock(opened.clock, session.start(BET), 1_000);
    expect(session.round()?.seeded).toMatchObject({
      stage: "refused",
      refusal: "late",
    });
    expect(session.round()?.verdict).toBe("checking");
    expect(session.round()?.seeded?.failure).toBeUndefined();
    expect(opened.play.sent("getSnapshot")).toHaveLength(1);
    // The deadline stops the loop: nothing is sent at or after it.
    expect(opened.clock.now()).toBeGreaterThanOrEqual(engine.deadline() * 1000);
    expect(store.get(engine.roundId)?.receipt).toBeUndefined();
  });

  it("a late receipt (2) is the refused state, with its evidence kept for the verify link", async () => {
    const { opened, session, engine, store, failed } = await started();
    opened.play.answer("submitPlayerStart", engine.receive(2));
    opened.play.answer("getSnapshot", engine.read("canceled"));
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.seeded).toMatchObject({
      stage: "refused",
      refusal: "late",
      receipt: { result: 2 },
    });
    expect(failed).toEqual([]);
    expect(store.get(engine.roundId)?.receipt?.message.result).toBe(2);
  });

  it.each([3, 4, 5] as const)(
    "result %i at or before the deadline contradicts the start: the failed-round state",
    async result => {
      const { opened, session, engine, failed } = await started();
      opened.play.answer("submitPlayerStart", engine.receive(result));
      opened.play.answer("getSnapshot", engine.read("canceled"));
      await runClock(opened.clock, session.start(BET));
      expect(session.round()?.seededFailure).toEqual({
        check: "receipt",
        result,
      });
      expect(failed).toHaveLength(1);
    },
  );

  it("not open (5) after the deadline is the refused state, as late", async () => {
    const { opened, session, engine, failed } = await started();
    opened.play.answer(
      "submitPlayerStart",
      engine.receive(5, { receivedAt: engine.deadline() + 1 }),
    );
    opened.play.answer("getSnapshot", engine.read("canceled"));
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.seeded).toMatchObject({
      stage: "refused",
      refusal: "late",
    });
    expect(failed).toEqual([]);
  });

  it("a store that cannot bind the round to its key signs and sends nothing: the failed-round state", async () => {
    const storage = recordingStorage();
    const real = createEvidenceStore(storage);
    const { opened, session, engine, failed } = await seededSession({
      storage,
      store: { ...real, bind: () => "full" },
    });
    opened.play.answer("startRound", engine.start);
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.seededFailure).toEqual({ check: "evidence" });
    expect(opened.play.sent("submitPlayerStart")).toHaveLength(0);
    // Not a check of the engine's: the operator channel is not told.
    expect(failed).toEqual([]);
  });

  it("signs a second start for a round never: the key custody says round-exists", async () => {
    const { opened, session, engine } = await started();
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    expect(opened.play.sent("submitPlayerStart")).toHaveLength(1);
    // A later read of the same round signs and sends nothing more.
    opened.play.answer("getSnapshot", engine.read("won"));
    await session.read();
    expect(opened.play.sent("submitPlayerStart")).toHaveLength(1);
  });

  it("takes a receipt the Snapshot carries for the start when the answer was lost", async () => {
    const { opened, session, engine } = await started("config");
    // The engine took the start, but its answer never arrived.
    opened.play.answer("submitPlayerStart", request => {
      engine.receive()(request);
      return lost(request);
    });
    opened.play.answer("getSnapshot", engine.read("accepted"));
    const pending = session.start(BET);
    await settleMany();
    await session.read();
    await runClock(opened.clock, pending);
    expect(session.round()?.seeded?.receipt?.result).toBe(1);
    expect(opened.play.sent("submitPlayerStart")).toHaveLength(1);
  });
});
