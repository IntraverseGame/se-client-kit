// The player actions' own guards, each pinned on its own (W-15, W-16, W-23).
// The round layers them (readiness, the transcript state's phase, the
// pending action, the steps signed), so a round test cannot show one alone;
// here the tracking and the transcript state are stand-ins that let exactly
// one guard decide, and a positive control shows the same set-up signs when
// that guard allows it. The signed message that is not the encoded one fails
// closed (W-16, W-20).

import { describe, expect, it } from "vitest";

import { createFakePlay, ok } from "./fixtures/fake-play.ts";
import { openTestSession, openWorkedRound } from "./fixtures/session.ts";
import { snapshot } from "./fixtures/vectors.ts";
import type { RoundSigner } from "./pending-action.ts";
import {
  type ActionsTracking,
  createRoundActions,
  type RoundActions,
} from "./round-actions.ts";
import { createRoundDelivery, type RoundDelivery } from "./round-delivery.ts";
import { canonicalTypedData, type FlowTestHooks } from "./typed-data.ts";

/** A function that gives nothing: no pending action. */
const nothing = (): undefined => {};

const NOT_ACTIVE = { accepted: false, reason: "not_active" } as const;
const NOT_LEGAL = { accepted: false, reason: "not_legal" } as const;
const PICK = { step: 0, option: 2 } as const;

type SetUp = {
  readonly actions: RoundActions;
  readonly delivery: RoundDelivery;
  readonly play: ReturnType<typeof createFakePlay>;
  readonly signer: RoundSigner;
};

const setUp = async (
  options: {
    readonly ready?: boolean;
    readonly wrap?: (signer: RoundSigner) => RoundSigner;
    readonly hooks?: FlowTestHooks;
  } = {},
): Promise<SetUp> => {
  const { ready = true, wrap = signer => signer, hooks } = options;
  const session = await openTestSession();
  const signer = wrap(openWorkedRound(session));
  const latest = snapshot("active", { step: 0 });
  const tracking: ActionsTracking = {
    signer: () => signer,
    ready: () => ready,
    latest: () => latest,
  };
  const play = createFakePlay();
  play.answer("continueRound", ok(latest), ok(latest));
  const delivery = createRoundDelivery(
    { transport: play.transport, authorization: () => "Bearer placeholder" },
    {
      roundId: signer.roundId,
      observe: () => Promise.resolve(),
      signer: () => signer,
    },
    hooks,
  );
  return {
    actions: createRoundActions(session, tracking, delivery),
    delivery,
    play,
    signer,
  };
};

describe("the guards of a new signature", () => {
  it("signs when every guard allows it (the positive control)", async () => {
    const { actions, play } = await setUp();
    expect(await actions.pick(PICK)).toEqual({ accepted: true });
    expect(play.sent("continueRound")).toHaveLength(1);
  });

  it("refuses a round that is not ready, even with an open transcript state", async () => {
    const { actions, play, signer } = await setUp({ ready: false });
    expect(signer.phase()).toBe("open");
    expect(await actions.pick(PICK)).toEqual(NOT_ACTIVE);
    expect(await actions.cashOut()).toEqual(NOT_ACTIVE);
    expect(signer.pending()).toBeUndefined();
    expect(play.all()).toEqual([]);
  });

  it("refuses a transcript state that takes no new signature, even with a ready round", async () => {
    // Its phase says `failed`, but its `sign` would still sign: only the
    // actions' phase check stands between them.
    const { actions, play, signer } = await setUp({
      wrap: real => ({ ...real, phase: () => "failed" }),
    });
    expect(await actions.pick(PICK)).toEqual(NOT_ACTIVE);
    expect(signer.pending()).toBeUndefined();
    expect(play.all()).toEqual([]);
  });

  it("refuses a step already signed, even when no action is pending", async () => {
    // A transcript state that never reports its pending action: only the
    // steps-signed check refuses the same pick again.
    const { actions, play } = await setUp({
      wrap: real => ({ ...real, pending: nothing }),
    });
    expect(await actions.pick(PICK)).toEqual({ accepted: true });
    expect(await actions.pick(PICK)).toEqual(NOT_LEGAL);
    expect(play.sent("continueRound")).toHaveLength(1);
  });
});

describe("a signed message that differs from the encoded one (W-16, W-20)", () => {
  /** An encoder that changes `previous` in the message after encoding it. */
  const changingPrevious: FlowTestHooks = {
    encodeTypedData: action => {
      const bytes = canonicalTypedData(action);
      (action.message as { previous: string }).previous =
        `0x${"11".repeat(32)}`;
      return bytes;
    },
  };

  it("is never sent, fails the round, and shows the error", async () => {
    const { actions, delivery, play, signer } = await setUp({
      hooks: changingPrevious,
    });
    expect(await actions.pick(PICK)).toEqual(NOT_ACTIVE);
    expect(play.sent("continueRound")).toEqual([]);
    expect(signer.phase()).toBe("failed");
    expect(delivery.lastError()).toMatchObject({ code: "invalid-input" });
    expect(await actions.pick({ step: 0, option: 0 })).toEqual(NOT_ACTIVE);
    expect(play.all()).toEqual([]);
  });

  it("signs nothing when the encoder throws", async () => {
    const { actions, play, signer } = await setUp({
      hooks: {
        encodeTypedData: () => {
          throw new Error("encoder failed");
        },
      },
    });
    await expect(actions.pick(PICK)).rejects.toThrow("encoder failed");
    expect(signer.pending()).toBeUndefined();
    expect(play.all()).toEqual([]);
  });
});
