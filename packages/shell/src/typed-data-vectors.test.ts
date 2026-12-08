// The typedData the shell sends is the canonical encoding, byte for byte: a
// move and a cash-out built by the shell carry exactly the vendored
// `typed-data/` vectors' base64. The Coin Flip pick is tied to the vendored
// round `valid/coinflip-active-ready-hash` (`previous` is its `readyHash`); the
// multi-path pick and the cash-out to the worked round of `signing.json`
// (`previous` is its T_2 and T_3).

import { describe, expect, it } from "vitest";

import { createFakePlay } from "./fixtures/fake-play.ts";
import { openTestSession, openWorkedRound } from "./fixtures/session.ts";
import { vectorRound } from "./fixtures/vector-round.ts";
import { ROUND_ID, snapshot, typedDataVector } from "./fixtures/vectors.ts";
import { cashOut, playMoves, requestOf } from "./fixtures/worked-round.ts";
import { createRoundDelivery, type RoundDelivery } from "./round-delivery.ts";
import { legalMove } from "./round-legality.ts";
import type { RoundSigner } from "./round-signer.ts";

const AUTHORIZATION = (): string => "Bearer placeholder";

/** The request of a legal move, or a thrown error. */
const moveRequest = (
  ...args: Parameters<typeof legalMove>
): Parameters<RoundDelivery["sign"]>[1] => {
  const legality = legalMove(...args);
  if (!legality.legal) throw new TypeError("fixture: the move is not legal");
  return legality.request;
};

/** The request builder over the worked round's transcript state. */
const builder = (round: RoundSigner): RoundDelivery =>
  createRoundDelivery(
    { transport: createFakePlay().transport, authorization: AUTHORIZATION },
    {
      roundId: ROUND_ID,
      observe: () => Promise.resolve(),
      signer: () => round,
    },
  );

describe("through the request builder, on the vendored Coin Flip round", () => {
  it("the first Coin Flip move carries the coinflip-pick vector", async () => {
    const round = await vectorRound("coinflip-active-ready-hash");
    const sent = round.pick({ step: 0, option: 1 });
    const vector = typedDataVector("coinflip-pick");
    expect(sent.body["typedData"]).toBe(vector.base64);
    expect(sent.action.message.previous).toBe(round.readyHash);
    expect(`0x${Buffer.from(vector.base64, "base64").toString("hex")}`).toBe(
      vector.hex,
    );
  });
});

describe("through the request builder, on the worked round", () => {
  it("the third move (path [0, 1, 2]) carries the pick-multi-path vector", async () => {
    const round = openWorkedRound(await openTestSession());
    playMoves(round, 2);
    const request = moveRequest(snapshot("active", { step: 2 }), 2, {
      step: 2,
      option: 2,
    });
    const sent = builder(round).sign(round, request);
    expect(sent.body.typedData).toBe(typedDataVector("pick-multi-path").base64);
  });

  it("the cash-out after three moves carries the cash-out vector", async () => {
    const round = openWorkedRound(await openTestSession());
    playMoves(round, 3);
    const sent = builder(round).sign(round, requestOf(cashOut));
    expect(sent.body.typedData).toBe(typedDataVector("cash-out").base64);
  });
});
