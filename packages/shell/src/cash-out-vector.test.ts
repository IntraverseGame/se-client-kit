// The `PlayerCashOut` the shell signs on the vendored Cash or Crash round
// (`valid/cashorcrash-cash-out-active-step0`, `T_0` its `readyHash`) after its
// first pick survived is the independent signer's
// `signed-action/cashorcrash-cash-out` vector: the same message, struct hash,
// digest, and typedData, and a signature that recovers to the session's own
// key. The pick before it carries `typed-data/cashorcrash-pick`. (The exact
// signature bytes with the vector's test key are `signing`'s replay of the
// same vector.)

import { recoverAddress } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { cashOrCrashCashOutVector } from "./fixtures/signed-action.ts";
import { vectorRound } from "./fixtures/vector-round.ts";
import { typedDataVector } from "./fixtures/vectors.ts";

describe("the Cash or Crash cash-out (signed-action/cashorcrash-cash-out)", () => {
  it("is signed as the independent signer's vector, after the pick of typed-data/cashorcrash-pick", async () => {
    const vector = cashOrCrashCashOutVector();
    const round = await vectorRound("cashorcrash-cash-out-active-step0");
    const pick = round.pick({ step: 0, option: 2 });
    expect(pick.body["typedData"]).toBe(
      typedDataVector("cashorcrash-pick").base64,
    );
    expect(pick.action.message.previous).toBe(round.readyHash);

    const cashOut = round.cashOut();
    expect(cashOut.action.kind).toBe("cash-out");
    expect(cashOut.action.message).toEqual({
      action: "cash out",
      path: [0],
      sequence: 2,
      round: vector.round,
      previous: vector.previous,
    });
    expect(cashOut.action.structHash).toBe(vector.structHash);
    expect(cashOut.action.digest).toBe(vector.digest);
    expect(
      recoverAddress(cashOut.action.digest, cashOut.action.signature),
    ).toBe(round.address);
    expect(cashOut.body["typedData"]).toBe(vector.typedDataBase64);
    expect(cashOut.body["typedData"]).toBe(
      typedDataVector("cashorcrash-cash-out").base64,
    );
    expect(cashOut.body["signature"]).toBe(cashOut.action.signature);
  });
});
