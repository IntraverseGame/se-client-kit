// The signed start's checks in the fake Play API (RFC-008, T-61;
// fake-play-start-checks.ts): each refusal code of the engine's table, which
// voids the round and reads it idle, and a body off its wire form, which the
// BFF answers 400 `INVALID_ARGUMENT` before the engine while the round waits.

import { isVectorStart, refusalOf } from "./harness/fake-play-start-checks.ts";
import { createStartEngine } from "./harness/fake-play-start.ts";
import type { Answer } from "./harness/fake-play-wire.ts";
import { expect, test } from "./harness/fixtures.ts";
import {
  START_ROUND,
  VECTOR_FALLBACK,
  VECTOR_START,
} from "./harness/signed-start-round.ts";

type Json = Record<string, unknown>;

/** The vector's start as the shell submits it, with `change` applied. */
const startBody = (
  change: Partial<Record<keyof typeof VECTOR_START, unknown>> = {},
  roundId: string = START_ROUND.roundId,
): Json => ({
  roundId,
  playerStart: { ...VECTOR_START, ...change },
  signature: `0x${"ab".repeat(65)}`,
});

const computed = <Id extends "getSnapshot" | "startRound" | "submitStart">(
  answer: Answer<Id>,
  body: unknown,
): Answer<Id> => {
  if (answer.kind !== "computed") throw new Error("not a computed answer");
  return answer.answer(body);
};

const documentOf = (answer: Answer): Json => {
  if (answer.kind !== "snapshot-document") {
    throw new Error(`a ${answer.kind}, not a Snapshot`);
  }
  return answer.document as Json;
};

const problemOf = (answer: Answer): Json => {
  if (answer.kind !== "problem-document") {
    throw new Error(`a ${answer.kind}, not a problem`);
  }
  return answer.body as Json;
};

test.describe("the fake engine's checks of a start", () => {
  const REFUSALS: readonly (readonly [string, Json, string])[] = [
    [
      "another round id",
      startBody({}, "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3c"),
      "WRONG_ROUND",
    ],
    [
      "another signed round",
      startBody({ round: `0x${"01".repeat(32)}` }),
      "WRONG_ROUND",
    ],
    [
      "another session",
      startBody({ session: `0x${"02".repeat(32)}` }),
      "WRONG_ROUND",
    ],
    [
      "another currency",
      startBody({ currency: `0x${"03".repeat(32)}` }),
      "WRONG_ROUND",
    ],
    ["another stake", startBody({ stake: "100" }), "STAKE_MISMATCH"],
    [
      "another secret hash",
      startBody({ secretHash: `0x${"04".repeat(32)}` }),
      "WRONG_SECRET_HASH",
    ],
    [
      "another cluster",
      startBody({ cluster: `0x${"05".repeat(32)}` }),
      "WRONG_CLUSTER",
    ],
    [
      "another fallback blockhash",
      startBody({ blockhash: `0x${"06".repeat(32)}` }),
      "WRONG_BLOCKHASH",
    ],
    [
      "slotSource 1 with no kit slot known",
      startBody({ slotSource: 1 }),
      "WRONG_BLOCKHASH",
    ],
  ];

  for (const [name, body, code] of REFUSALS) {
    test(`refuses ${name} as ${code}, voids the round, and reads it idle`, () => {
      expect(refusalOf(body, { fallback: VECTOR_FALLBACK })).toBe(code);
      const engine = createStartEngine();
      computed(engine.startRound, {});
      const refused = problemOf(computed(engine.submitStart, body));
      expect([refused["status"], refused["code"], refused["detail"]]).toEqual([
        422,
        "SIGNED_START_FAILED",
        code,
      ]);
      // A receipt signs the start's digest: only the vector's fields have one.
      expect("startReceipt" in refused).toBe(isVectorStart(body));
      expect(engine.state()).toBe("void");
      const read = documentOf(computed(engine.getSnapshot, {}));
      expect([read["status"], read["version"]]).toEqual(["idle", 8]);
    });
  }

  const MALFORMED: readonly (readonly [string, unknown])[] = [
    ["a malformed seed", startBody({ clientSeed: "0x59" })],
    ["a malformed signature", { ...startBody(), signature: "0x00" }],
    ["slotSource 0", startBody({ slotSource: 0 })],
    ["a slot that is a number", startBody({ slot: 1 })],
    ["a body that is no object", "start"],
  ];

  for (const [name, body] of MALFORMED) {
    test(`answers ${name} 400 INVALID_ARGUMENT before the engine, and the round waits`, () => {
      const engine = createStartEngine();
      computed(engine.startRound, {});
      expect(computed(engine.submitStart, body)).toEqual({
        kind: "own-problem",
        code: "INVALID_ARGUMENT",
        status: 400,
      });
      expect([engine.state(), engine.starts()]).toEqual(["awaiting", []]);
      // The vector's start is still the round's first.
      const won = documentOf(computed(engine.submitStart, startBody()));
      expect(won["startReceipt"]).toEqual(START_ROUND.receipt);
    });
  }
});
