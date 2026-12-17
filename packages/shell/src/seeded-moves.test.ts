// A move and a cash-out of a config round the player-seed start made (W-15,
// W-16, W-20, W-23, W-24): re-checked against the shell's own latest
// validated Snapshot, signed once per step with the canonical text and path
// on `T_0` of the commitment's record hash and the Snapshot's seed hash,
// recorded before they are sent, and resent with the same bytes and key.

import {
  configTranscriptRoot,
  createSigner,
  domainSeparator,
  hashPlayerAction,
  type Hex,
  recoverAddress,
  typedDataDigest,
} from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { createFakeGame, HELLO, mountOf } from "./fixtures/fake-game.ts";
import { deferred, lost } from "./fixtures/fake-play.ts";
import { GAME, settleMany } from "./fixtures/play-session.ts";
import { type Playing, playing } from "./fixtures/seeded-play.ts";
import { seededSession } from "./fixtures/seeded-session.ts";
import { recordingRandom } from "./fixtures/seeded.ts";
import { signedStartConfig } from "./fixtures/signed-start.ts";
import { canonicalTypedData, typedDataOf } from "./typed-data.ts";

const BUSY = { accepted: false, reason: "busy" };
const NOT_ACTIVE = { accepted: false, reason: "not_active" };
const NOT_LEGAL = { accepted: false, reason: "not_legal" };
const ACCEPTED = { accepted: true };

type Context = Playing;

/** `T_0`: the transcript root of the round's commitment and seed hash. */
const initialOf = ({ engine }: Context): Hex =>
  configTranscriptRoot(
    engine.commitment()?.recordHash as Hex,
    engine.seedHash() as Hex,
  );

describe("move (W-20, W-23)", () => {
  it("signs PlayerAction at sequence 1 from T_0, with the canonical text and path, and sends it", async () => {
    const ctx = await playing();
    const { opened, engine } = ctx;
    opened.play.answer("continueRound", ctx.at(1));
    expect(await ctx.pick(0, 2)).toEqual(ACCEPTED);
    const [sent] = opened.play.sent("continueRound");
    const body = sent?.body as Record<string, string>;
    const message = {
      action: "pick row 0 tile 2",
      path: [0],
      sequence: 1,
      round: engine.round,
      previous: initialOf(ctx),
    };
    expect(body).toEqual({
      idempotencyKey: expect.any(String),
      roundId: engine.roundId,
      typedData: typedDataOf(canonicalTypedData, { kind: "action", message }),
      signature: expect.any(String),
    });
    // The signature is the action key's, over the PlayerAction's digest.
    const digest = typedDataDigest(
      domainSeparator(engine.domain),
      hashPlayerAction(message),
    );
    expect(recoverAddress(digest, body["signature"] as Hex).toLowerCase()).toBe(
      engine.bet()?.actionKey,
    );
  });

  it("signs a demo round's move under the demo domain its commitment was checked under", async () => {
    const demo = createSigner({ random: recordingRandom(9) });
    const ctx = await playing({
      engine: { demo },
      session: { config: signedStartConfig({ demoSigner: demo.address }) },
    });
    const { opened, engine } = ctx;
    opened.play.answer("continueRound", ctx.at(1));
    expect(await ctx.pick(0, 2)).toEqual(ACCEPTED);
    const [sent] = opened.play.sent("continueRound");
    const body = sent?.body as Record<string, string>;
    const digest = typedDataDigest(
      domainSeparator(engine.domain),
      hashPlayerAction({
        action: "pick row 0 tile 2",
        path: [0],
        sequence: 1,
        round: engine.round,
        previous: initialOf(ctx),
      }),
    );
    expect(engine.domain.verifyingContract.toLowerCase()).toBe(
      demo.address.toLowerCase(),
    );
    expect(recoverAddress(digest, body["signature"] as Hex).toLowerCase()).toBe(
      engine.bet()?.actionKey,
    );
  });

  it("builds the path from the steps survived, then the step played (r = len(path) - 1)", async () => {
    const ctx = await playing();
    const { opened, engine } = ctx;
    opened.play.answer("continueRound", ctx.at(1), ctx.at(2));
    await ctx.pick(0, 0);
    await ctx.pick(1, 1);
    const first = {
      action: "pick row 0 tile 0",
      path: [0],
      sequence: 1,
      round: engine.round,
      previous: initialOf(ctx),
    };
    const second = {
      action: "pick row 1 tile 1",
      path: [0, 1],
      sequence: 2,
      round: engine.round,
      // Chained on the first move's struct hash.
      previous: hashPlayerAction(first),
    };
    expect(ctx.sentActions().map(body => body["typedData"])).toEqual([
      typedDataOf(canonicalTypedData, { kind: "action", message: first }),
      typedDataOf(canonicalTypedData, { kind: "action", message: second }),
    ]);
  });

  it.each([
    ["another step", 1, 0],
    ["an option out of range", 0, 3],
  ])("refuses %s and signs nothing", async (_, step, option) => {
    const ctx = await playing();
    expect(await ctx.pick(step, option)).toEqual(NOT_LEGAL);
    expect(ctx.sentActions()).toEqual([]);
  });

  it.each([
    ["null", null],
    ["a negative step", { step: -1, option: 0 }],
    ["a fractional option", { step: 0, option: 1.5 }],
    ["a text step", { step: "0" }],
  ])("refuses the malformed pick (%s) and signs nothing", async (_, args) => {
    const ctx = await playing();
    const before = ctx.game.posted.length;
    ctx.game.send({
      schema: "se.controller/1",
      type: "action",
      id: "bad",
      verb: "pick",
      args,
    });
    await settleMany();
    expect(ctx.game.posted.slice(before).map(({ message }) => message)).toEqual(
      [
        expect.objectContaining({
          type: "reject",
          id: "bad",
          reason: "invalid",
        }),
      ],
    );
    expect(ctx.sentActions()).toEqual([]);
  });

  it("closes Coin Flip on the move that survives its one step, with no cash-out", async () => {
    const ctx = await playing({ steps: false });
    const { opened, session } = ctx;
    expect(await session.cashOut()).toEqual({
      kind: "refused",
      reason: "not_legal",
    });
    opened.play.answer("continueRound", ctx.closed("won", 1));
    expect(await ctx.pick(0, 1)).toEqual(ACCEPTED);
    expect(session.round()?.cashOutOffered).toBe(false);
    expect(await session.cashOut()).toEqual({
      kind: "refused",
      reason: "not_active",
    });
    expect(await ctx.pick(0, 1)).toEqual(NOT_ACTIVE);
    expect(ctx.sentActions()).toHaveLength(1);
  });
});

describe("one signature per step (W-15, the pick use case)", () => {
  it("refuses a second pick for a step it has already signed", async () => {
    const ctx = await playing();
    ctx.opened.play.answer("continueRound", lost);
    expect(await ctx.pick(0, 1)).toEqual(ACCEPTED);
    expect(await ctx.pick(0, 2)).toEqual(BUSY);
    expect(await ctx.pick(0, 1)).toEqual(BUSY);
    expect(ctx.sentActions()).toHaveLength(1);
  });

  it("refuses a step it signed when an older Snapshot arrives after it was applied", async () => {
    const ctx = await playing();
    const { opened, session } = ctx;
    opened.play.answer("continueRound", ctx.at(1));
    await ctx.pick(0, 1);
    opened.play.answer("getSnapshot", ctx.at(0, { version: 3 }));
    await session.read();
    expect(await ctx.pick(0, 2)).toEqual(NOT_LEGAL);
    expect(ctx.sentActions()).toHaveLength(1);
  });

  it("answers busy while a pick is in flight", async () => {
    const ctx = await playing();
    const { opened, session } = ctx;
    const held = deferred();
    opened.play.answer("continueRound", held.responder);
    const first = ctx.pick(0, 1);
    await settleMany();
    expect(await ctx.pick(0, 1)).toEqual(BUSY);
    expect(await session.cashOut()).toEqual({
      kind: "refused",
      reason: "busy",
    });
    held.release(ctx.at(1));
    expect(await first).toEqual(ACCEPTED);
    expect(ctx.sentActions()).toHaveLength(1);
  });

  it("answers not_active while the session holds no round", async () => {
    const { session } = await seededSession({ kind: "config" });
    const game = createFakeGame({ gameOrigin: GAME, gameOrigins: [GAME] });
    expect(session.mountGame(mountOf(game)).ok).toBe(true);
    game.send(HELLO);
    game.send({
      schema: "se.controller/1",
      type: "action",
      id: "a1",
      verb: "pick",
      args: { step: 0, option: 1 },
    });
    await settleMany();
    expect(game.posted.at(-1)?.message).toMatchObject({
      type: "reject",
      reason: NOT_ACTIVE.reason,
    });
  });
});

describe("cash-out (W-24)", () => {
  it("signs PlayerCashOut over the steps survived, only after one, and sends it on its route", async () => {
    const ctx = await playing();
    const { opened, session, engine } = ctx;
    expect(await session.cashOut()).toEqual({
      kind: "refused",
      reason: "not_legal",
    });
    opened.play.answer("continueRound", ctx.at(1));
    await ctx.pick(0, 1);
    expect(session.round()?.cashOutOffered).toBe(true);
    opened.play.answer("cashOutRound", ctx.closed("won", 1));
    expect(await session.cashOut()).toMatchObject({ kind: "snapshot" });
    const [move] = opened.play.sent("continueRound");
    const [cashOut] = opened.play.sent("cashOutRound");
    const moveMessage = {
      action: "pick row 0 tile 1",
      path: [0],
      sequence: 1,
      round: engine.round,
      previous: initialOf(ctx),
    };
    const cashOutBody = cashOut?.body as Record<string, string>;
    const moveBody = move?.body as Record<string, string>;
    expect(cashOutBody["typedData"]).toBe(
      typedDataOf(canonicalTypedData, {
        kind: "cash-out",
        message: {
          action: "cash out",
          path: [0],
          sequence: 2,
          round: engine.round,
          previous: hashPlayerAction(moveMessage),
        },
      }),
    );
    expect(moveBody["roundId"]).toBe(engine.roundId);
    expect(session.round()?.cashOutOffered).toBe(false);
  });
});

describe("resend (W-16)", () => {
  it("sends the same bytes with the same key once, and builds nothing new", async () => {
    const ctx = await playing();
    const { opened, session } = ctx;
    opened.play.answer("continueRound", lost, ctx.at(1));
    await ctx.pick(0, 1);
    // The read shows the move not applied: the one resend goes out.
    opened.play.answer("getSnapshot", ctx.at(0));
    await session.read();
    const [first, again] = opened.play.sent("continueRound");
    expect(again?.body).toEqual(first?.body);
    expect(opened.play.sent("continueRound")).toHaveLength(2);
  });
});
