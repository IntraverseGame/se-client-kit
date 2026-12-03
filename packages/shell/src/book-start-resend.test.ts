// W-77, W-79 to W-81: one signed start per round. A lost answer resends the
// identical bytes and never signs again; a refusal is kept as the backend gave
// it and never retried; a call that fails is followed by a read of the round,
// never taken as a void; a receipt is kept only when it is the runtime
// signer's over this round and the start sent; a player's seed is used by one
// start only.

import { ProblemError } from "@intraverse/se-client-play-client";
import { describe, expect, it } from "vitest";

import { roundIdBytes32 } from "./bytes32-text.ts";
import { lost, ok, type Responder } from "./fixtures/fake-play.ts";
import {
  bodyOf,
  FIRST_SEED,
  receipted,
  startHashOf,
  startOf,
} from "./fixtures/signed-start-answers.ts";
import { signedStartRound } from "./fixtures/signed-start-round.ts";
import {
  acknowledged,
  receiptSignature,
  ROUND,
  slotsAt,
  startingSnapshot,
} from "./fixtures/signed-start.ts";
import { OTHER_ROUND_ID } from "./fixtures/vectors.ts";

/** A problem answering the start, with its detail and, optionally, a receipt. */
const problemWith =
  (
    status: number,
    code: string,
    detail: string,
    receipt: boolean,
    retryable: boolean,
  ): Responder =>
  request => {
    const startHash = startHashOf(request);
    const body = {
      type: "about:blank",
      title: code,
      status,
      code,
      retryable,
      detail,
      ...(receipt
        ? {
            startReceipt: {
              startHash,
              signature: receiptSignature(ROUND, startHash),
            },
          }
        : {}),
    };
    throw new ProblemError(request, { status, code, retryable }, body);
  };

/** A 422 refusal of the start, with its detail and, optionally, a receipt. */
const refused = (code: string, detail: string, receipt = false): Responder =>
  problemWith(422, code, detail, receipt, false);

/** A 503 void of the round with its detail, which the backend marks retryable. */
const voided = (code: string, detail: string): Responder =>
  problemWith(503, code, detail, false, true);

const PLAYER_SEED = `0x${"11".repeat(32)}`;

describe("one start per round (W-79, W-80)", () => {
  it("resends the identical bytes after a lost answer, and signs once", async () => {
    const started = await signedStartRound({ scripts: slotsAt() });
    started.play.answer("submitStart", lost, ok(acknowledged()));
    await started.round.observe(startingSnapshot());
    const [first, second] = started.play.sent("submitStart");
    expect(JSON.stringify(second?.body)).toBe(JSON.stringify(first?.body));
    // A later Snapshot that still carries `start` signs and sends nothing more.
    await started.round.observe(startingSnapshot({ version: 4 }));
    expect(started.play.sent("submitStart")).toHaveLength(2);
    // The key custody refuses a second start for the round.
    const start = startOf(bodyOf(first));
    expect(() =>
      started.session.signStart(
        {
          name: "SuperEngine",
          version: "1",
          chainId: 1n,
          verifyingContract: `0x${"01".repeat(20)}`,
        },
        start,
      ),
    ).toThrow("this round is already open");
  });

  it("reads the round after the resend is lost too, and calls it no void", async () => {
    const started = await signedStartRound({ scripts: slotsAt() });
    started.play.answer("submitStart", lost, lost);
    started.play.answer("getSnapshot", ok(acknowledged()));
    await started.round.observe(startingSnapshot());
    expect(started.play.sent("submitStart")).toHaveLength(2);
    expect(started.play.sent("getSnapshot")).toHaveLength(1);
    expect(started.round.latest().version).toBe(3);
    expect(started.round.verdict()).toEqual({ state: "ready" });
  });

  it.each(["SIGNED_START_FAILED", "SECOND_START"])(
    "keeps a %s refusal with its detail, never retries it, and reads the round",
    async code => {
      const started = await signedStartRound({ scripts: slotsAt() });
      started.play.answer("submitStart", refused(code, "SLOT_TOO_OLD", true));
      started.play.answer("getSnapshot", ok(acknowledged()));
      await started.round.observe(startingSnapshot());
      expect(started.play.sent("submitStart")).toHaveLength(1);
      const evidence = started.round.evidence().start;
      expect(evidence.refusal).toEqual({ code, detail: "SLOT_TOO_OLD" });
      // The problem's receipt is verified and kept.
      expect(evidence.receipt?.startHash).toBe(evidence.signed?.startHash);
      expect(started.round.lastError()).toBeInstanceOf(ProblemError);
    },
  );

  // #337: the backend voids a start that arrived too late with a retryable
  // 503. As every 503 it gets the identical bytes once more (W-80); its
  // answer is then kept as the refusal, so the Wrapper shows W-81's line.
  it("keeps a late start's PREPARATION_TIMEOUT void as its refusal", async () => {
    const started = await signedStartRound({ scripts: slotsAt() });
    const late = voided("PREPARATION_TIMEOUT", "START_TIMEOUT");
    started.play.answer("submitStart", late, late);
    started.play.answer("getSnapshot", ok(acknowledged()));
    await started.round.observe(startingSnapshot());
    const [first, second] = started.play.sent("submitStart");
    expect(JSON.stringify(second?.body)).toBe(JSON.stringify(first?.body));
    expect(started.play.sent("submitStart")).toHaveLength(2);
    expect(started.round.evidence().start.refusal).toEqual({
      code: "PREPARATION_TIMEOUT",
      detail: "START_TIMEOUT",
    });
    expect(started.round.lastError()).toBeInstanceOf(ProblemError);
  });

  it.each([
    ["PREPARATION_TIMEOUT", "DEBIT_FAILED"],
    ["ROUND_VOIDED", "START_TIMEOUT"],
  ])(
    "keeps no refusal for a retryable %s with the detail %s",
    async (code, detail) => {
      const started = await signedStartRound({ scripts: slotsAt() });
      started.play.answer(
        "submitStart",
        voided(code, detail),
        voided(code, detail),
      );
      started.play.answer("getSnapshot", ok(acknowledged()));
      await started.round.observe(startingSnapshot());
      expect(started.play.sent("submitStart")).toHaveLength(2);
      expect(started.round.evidence().start.refusal).toBeUndefined();
    },
  );
});

describe("the receipt (W-80)", () => {
  it.each([
    ["signed over another round", receipted(roundIdBytes32(OTHER_ROUND_ID))],
    [
      "naming another start's digest",
      ok(
        acknowledged({
          startHash: ROUND,
          signature: receiptSignature(ROUND, ROUND),
        }),
      ),
    ],
  ])("is not kept when %s", async (_, answer) => {
    const started = await signedStartRound({ scripts: slotsAt() });
    started.play.answer("submitStart", answer);
    await started.round.observe(startingSnapshot());
    expect(started.round.evidence().start.receipt).toBeUndefined();
  });
});

describe("the client seed (W-77)", () => {
  it("binds the player's seed into one start, and the next round's is fresh", async () => {
    const first = await signedStartRound({ scripts: slotsAt() });
    expect(first.parts.seeds.set("not a seed")).toBe(false);
    expect(first.parts.seeds.set(PLAYER_SEED)).toBe(true);
    first.play.answer("submitStart", ok(acknowledged()));
    await first.round.observe(startingSnapshot());
    expect(
      bodyOf(first.play.sent("submitStart")[0]).playerStart.clientSeed,
    ).toBe(PLAYER_SEED);
    expect(first.round.evidence().start.clientSeed?.source).toBe("player");

    const next = await signedStartRound({
      scripts: slotsAt(),
      parts: first.parts,
    });
    next.play.answer("submitStart", ok(acknowledged()));
    await next.round.observe(startingSnapshot());
    expect(
      bodyOf(next.play.sent("submitStart")[0]).playerStart.clientSeed,
    ).toBe(FIRST_SEED);
  });

  it("keeps the player's seed for the next start when this one was not signed", async () => {
    const started = await signedStartRound({ scripts: slotsAt() });
    started.parts.seeds.set(PLAYER_SEED);
    await started.round.observe(startingSnapshot({ stake: "999" }));
    expect(started.parts.seeds.next()).toEqual({
      seed: PLAYER_SEED,
      source: "player",
    });
  });
});
