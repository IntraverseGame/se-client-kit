// Resending the starts the evidence store keeps (W-89, W-90): a book start with
// no receipt is sent again with its stored bytes and no credentials, a config
// start or a start that has its receipt is not.

import { createSigner } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import type { EvidenceStore } from "./evidence-store.ts";
import { runClock } from "./fixtures/clock-run.ts";
import { lost } from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";
import { recordingRandom } from "./fixtures/seeded.ts";
import { signedStartConfig } from "./fixtures/signed-start.ts";
import { resendKeptStarts } from "./kept-starts.ts";

type Kept = NonNullable<
  NonNullable<ReturnType<EvidenceStore["get"]>>["commitment"]
>;

/** A session whose start was sent and never answered, then ended (a page gone). */
const abandoned = async (kind: "book" | "config") => {
  const ctx = await seededSession({
    kind,
    engine: { deadlineIn: 10_000 },
  });
  const { opened, session, engine } = ctx;
  opened.play.answer("startRound", engine.start);
  for (let i = 0; i < 50; i += 1) opened.play.answer("submitPlayerStart", lost);
  const pending = session.start(BET);
  for (let i = 0; i < 4; i += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one turn of the clock at a time
    await settleMany();
    opened.clock.advance(250);
  }
  session.end();
  for (let i = 0; i < 4; i += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one turn of the clock at a time
    await settleMany();
    opened.clock.advance(250);
  }
  await pending;
  return ctx;
};

/** Resends, advancing the fixture clock past the answers still queued as lost. */
const resend = (ctx: Awaited<ReturnType<typeof abandoned>>): Promise<void> =>
  runClock(
    ctx.opened.clock,
    resendKeptStarts({
      store: ctx.store,
      transport: ctx.opened.play.transport,
      config: signedStartConfig(),
      clock: ctx.opened.clock,
    }),
  );

describe("kept starts (W-89, W-90)", () => {
  it("sends a demo book start again, checked against the demo key and domain (F15)", async () => {
    const demo = createSigner({ random: recordingRandom(9) });
    const ctx = await seededSession({
      kind: "book",
      engine: { deadlineIn: 10_000, demo },
      session: { config: signedStartConfig({ demoSigner: demo.address }) },
    });
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    for (let i = 0; i < 50; i += 1)
      opened.play.answer("submitPlayerStart", lost);
    const pending = session.start(BET);
    for (let i = 0; i < 4; i += 1) {
      // oxlint-disable-next-line no-await-in-loop -- one turn of the clock at a time
      await settleMany();
      opened.clock.advance(250);
    }
    session.end();
    for (let i = 0; i < 4; i += 1) {
      // oxlint-disable-next-line no-await-in-loop -- one turn of the clock at a time
      await settleMany();
      opened.clock.advance(250);
    }
    await pending;
    opened.play.answer("submitPlayerStart", engine.receive());
    const config = signedStartConfig({ demoSigner: demo.address });
    await runClock(
      opened.clock,
      resendKeptStarts({
        store: ctx.store,
        transport: opened.play.transport,
        config,
        clock: opened.clock,
      }),
    );
    expect(ctx.store.get(engine.roundId)?.receipt?.message.result).toBe(1);
  });

  it("sends a book start that has no receipt again with the same bytes, no token, and keeps the receipt", async () => {
    const ctx = await abandoned("book");
    const before = ctx.opened.play.sent("submitPlayerStart");
    expect(before.length).toBeGreaterThan(0);
    expect(ctx.store.get(ctx.engine.roundId)?.receipt).toBeUndefined();
    ctx.opened.play.answer("submitPlayerStart", ctx.engine.receive());
    await resend(ctx);
    const after = ctx.opened.play.sent("submitPlayerStart");
    const last = after.at(-1);
    expect(last?.body).toEqual(before[0]?.body);
    expect(last?.authorization).toBeUndefined();
    expect(ctx.store.get(ctx.engine.roundId)?.receipt?.message.result).toBe(1);
  });

  it("sends nothing for a start that has its receipt, and nothing more after it", async () => {
    const ctx = await abandoned("book");
    ctx.opened.play.answer("submitPlayerStart", ctx.engine.receive());
    await resend(ctx);
    const sent = ctx.opened.play.sent("submitPlayerStart").length;
    await resend(ctx);
    expect(ctx.opened.play.sent("submitPlayerStart")).toHaveLength(sent);
  });

  it("sends nothing once the commitment's start deadline has passed", async () => {
    const ctx = await abandoned("book");
    const sent = ctx.opened.play.sent("submitPlayerStart").length;
    ctx.opened.clock.advance(10_001 * 1000);
    ctx.opened.play.answer("submitPlayerStart", ctx.engine.receive());
    await resend(ctx);
    expect(ctx.opened.play.sent("submitPlayerStart")).toHaveLength(sent);
    expect(ctx.store.get(ctx.engine.roundId)?.receipt).toBeUndefined();
  });

  it("sends nothing for a commitment the pinned engine key did not sign", async () => {
    const ctx = await abandoned("book");
    const sent = ctx.opened.play.sent("submitPlayerStart").length;
    const kept = ctx.store.get(ctx.engine.roundId)?.commitment as Kept;
    ctx.store.update(ctx.engine.roundId, {
      commitment: {
        message: {
          ...kept.message,
          stake: String(BigInt(kept.message.stake) + 1n),
        },
        signature: kept.signature,
      },
    });
    ctx.opened.play.answer("submitPlayerStart", ctx.engine.receive());
    await resend(ctx);
    expect(ctx.opened.play.sent("submitPlayerStart")).toHaveLength(sent);
  });

  it("leaves a config start alone: its round cannot be played without the key", async () => {
    const ctx = await abandoned("config");
    const sent = ctx.opened.play.sent("submitPlayerStart").length;
    ctx.opened.play.answer("submitPlayerStart", ctx.engine.receive());
    await resend(ctx);
    expect(ctx.opened.play.sent("submitPlayerStart")).toHaveLength(sent);
    expect(ctx.store.get(ctx.engine.roundId)?.receipt).toBeUndefined();
  });
});
