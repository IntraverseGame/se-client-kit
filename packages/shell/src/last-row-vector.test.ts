// The vendored Cash or Crash round played through its last row
// (`valid/cashorcrash-last-row-active-step0`, `T_0` its `readyHash`). The shell
// signs its three picks with the bytes of
// `typed-data/cashorcrash-last-row-pick-row0` to `-row2`, each chained on the
// one before it, and offers no cash-out once the last pick is made: the move
// that survives the last step ends the round. (`signing`'s replay of the same
// vectors proves the chain's hashes on their own.)

import { recoverAddress } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { vectorRound } from "./fixtures/vector-round.ts";
import { typedDataVector } from "./fixtures/vectors.ts";

/** Each pick and its `typed-data/` vector. */
const PICKS = [
  { pick: { step: 0, option: 0 }, typedData: "cashorcrash-last-row-pick-row0" },
  { pick: { step: 1, option: 2 }, typedData: "cashorcrash-last-row-pick-row1" },
  { pick: { step: 2, option: 1 }, typedData: "cashorcrash-last-row-pick-row2" },
] as const;

describe("the Cash or Crash round won on its last row (typed-data/cashorcrash-last-row-pick-*)", () => {
  it("signs the three picks as the vectors, chained, and a cash-out after the last is not legal", async () => {
    const round = await vectorRound("cashorcrash-last-row-active-step0");
    const signed = PICKS.map(({ pick, typedData }) => {
      const sent = round.pick(pick);
      expect(sent.body["typedData"]).toBe(typedDataVector(typedData).base64);
      expect(sent.body["roundId"]).toBe(round.roundId);
      return sent.action;
    });
    expect(signed.map(each => each.kind)).toEqual([
      "action",
      "action",
      "action",
    ]);
    expect(signed[0]?.message.previous).toBe(round.readyHash);
    for (const [index, each] of signed.entries()) {
      expect(each.message.sequence).toBe(index + 1);
      expect(recoverAddress(each.digest, each.signature)).toBe(round.address);
    }
    // Each later pick's `previous` is the struct hash of the one before it.
    expect(signed.slice(1).map(each => each.message.previous)).toEqual(
      signed.slice(0, -1).map(each => each.structHash),
    );
    // After the last row no step is left: a cash-out is not legal.
    expect(() => round.cashOut()).toThrow("not legal");
  });
});
