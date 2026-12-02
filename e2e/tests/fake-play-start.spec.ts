// The signed start's harness, on its own (RFC-008, T-61): the round read from
// the `player-start/v1` vectors (signed-start-round.ts), its draw seed against
// `kernel/public/v1/book-seed`, the fake Play API's engine (fake-play-start.ts:
// the Snapshots it answers, `SECOND_START` in any state, the identical resend,
// a lost answer to an accepted start, the receipt only for the vector's start).
// Each refusal code and the BFF's 400 are fake-play-start-checks.spec.ts. The fake's route and the
// fake Solana RPC's head block are fake-play-start-wire.spec.ts.

import { isVectorStart } from "./harness/fake-play-start-checks.ts";
import { createStartEngine } from "./harness/fake-play-start.ts";
import type { Answer } from "./harness/fake-play-wire.ts";
import { expect, test } from "./harness/fixtures.ts";
import { KIT_SLOT } from "./harness/signed-start-play.ts";
import {
  awaitingSnapshot,
  bookSeed,
  START_ROUND,
  VECTOR_FALLBACK,
  VECTOR_START,
  wonSnapshot,
} from "./harness/signed-start-round.ts";
import { kernelVector } from "./harness/vectors.ts";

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

test.describe("the signed-start round of the vectors", () => {
  test("is one round: its session, currency, deadline, and signers", () => {
    expect(START_ROUND.roundId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u,
    );
    expect(START_ROUND.sessionId).toMatch(/^ses_[0-9a-f]{32}$/u);
    expect(START_ROUND.currency).toBe("USD");
    expect(START_ROUND.expiresAt).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/u);
    expect(START_ROUND.runtimeSigner).not.toBe(START_ROUND.actionKey);
    expect(VECTOR_START.slotSource).toBe(2);
  });

  test("binds the draw by kernel/public/v1/book-seed's formula", () => {
    const vector = kernelVector("book-seed", "signed-start-v1") as {
      readonly input: Record<string, string>;
      readonly expected: { readonly seed: string };
    };
    const hex = (key: string): string => `0x${vector.input[key] ?? ""}`;
    expect(
      bookSeed({
        round: hex("roundId"),
        blockhash: hex("blockhash"),
        secret: hex("secret"),
        clientSeed: hex("clientSeed"),
      }),
    ).toBe(`0x${vector.expected.seed}`);
    expect(
      bookSeed({
        round: VECTOR_START.round,
        blockhash: VECTOR_START.blockhash,
        secret: START_ROUND.roundSecret,
        clientSeed: VECTOR_START.clientSeed,
      }),
    ).toBe(START_ROUND.seed);
  });

  test("its Snapshots carry the issuance, the round, and the receipt", () => {
    const awaiting = awaitingSnapshot();
    expect(awaiting["status"]).toBe("starting");
    expect(awaiting["roundId"]).toBe(START_ROUND.roundId);
    expect(awaiting["start"]).toEqual({
      secretHash: VECTOR_START.secretHash,
      stake: VECTOR_START.stake,
      fallback: VECTOR_FALLBACK,
      expiresAt: START_ROUND.expiresAt,
      issued: START_ROUND.issued,
    });
    expect((awaiting["context"] as Json)["sessionId"]).toBe(
      START_ROUND.sessionId,
    );
    expect(wonSnapshot(VECTOR_START.blockhash, true)["startReceipt"]).toEqual(
      START_ROUND.receipt,
    );
    expect(wonSnapshot(VECTOR_START.blockhash, false)).not.toHaveProperty(
      "startReceipt",
    );
  });
});

test.describe("the fake engine's signed start", () => {
  test("answers idle, then starting with start, and binds the vector's start with its receipt", () => {
    const engine = createStartEngine({ kitSlot: KIT_SLOT });
    expect(documentOf(computed(engine.getSnapshot, {}))["status"]).toBe("idle");
    expect(documentOf(computed(engine.startRound, {}))["start"]).toBeDefined();
    expect(engine.state()).toBe("awaiting");
    const won = documentOf(computed(engine.submitStart, startBody()));
    expect(won["status"]).toBe("won");
    expect(won["startReceipt"]).toEqual(START_ROUND.receipt);
    expect(engine.state()).toBe("bound");
    expect(engine.drawSeed()).toBe(START_ROUND.seed);
    expect(documentOf(computed(engine.getSnapshot, {}))["status"]).toBe("won");
  });

  test("answers the identical bytes as the round stands, and another start SECOND_START, changing nothing", () => {
    const engine = createStartEngine();
    computed(engine.startRound, {});
    computed(engine.submitStart, startBody());
    expect(
      documentOf(computed(engine.submitStart, startBody()))["status"],
    ).toBe("won");
    const other = startBody({ clientSeed: `0x${"11".repeat(32)}` });
    const second = problemOf(computed(engine.submitStart, other));
    expect([second["status"], second["code"], second["retryable"]]).toEqual([
      422,
      "SECOND_START",
      false,
    ]);
    expect(engine.state()).toBe("bound");
    expect(engine.drawSeed()).toBe(START_ROUND.seed);
    // An identical resend is the same start.
    expect(engine.starts()).toHaveLength(2);
  });

  test("binds a kit sample (slotSource 1) from the player's seed, with no receipt", () => {
    const engine = createStartEngine({ kitSlot: KIT_SLOT });
    computed(engine.startRound, {});
    const seed = `0x${"22".repeat(32)}`;
    const kit = startBody({ ...KIT_SLOT, slotSource: 1, clientSeed: seed });
    expect(isVectorStart(kit)).toBe(false);
    const won = documentOf(computed(engine.submitStart, kit));
    expect(won).not.toHaveProperty("startReceipt");
    expect(engine.drawSeed()).toBe(
      bookSeed({
        round: VECTOR_START.round,
        blockhash: KIT_SLOT.blockhash,
        secret: START_ROUND.roundSecret,
        clientSeed: seed,
      }),
    );
  });

  test("after a void, the identical start gets the void's problem and another SECOND_START", () => {
    const engine = createStartEngine();
    computed(engine.startRound, {});
    const refused = startBody({ stake: "100" });
    computed(engine.submitStart, refused);
    const again = problemOf(computed(engine.submitStart, refused));
    expect([again["code"], again["detail"]]).toEqual([
      "SIGNED_START_FAILED",
      "STAKE_MISMATCH",
    ]);
    const other = problemOf(computed(engine.submitStart, startBody()));
    expect(other["code"]).toBe("SECOND_START");
    expect(engine.starts()).toHaveLength(2);
    expect(engine.state()).toBe("void");
  });

  for (const how of ["network-failure", "unavailable"] as const) {
    test(`failAcceptedAnswer (${how}) loses the answer, and the resend reads the bound round`, () => {
      const engine = createStartEngine();
      engine.failAcceptedAnswer(how);
      computed(engine.startRound, {});
      expect(computed(engine.submitStart, startBody()).kind).toBe(
        how === "network-failure" ? "network-failure" : "problem",
      );
      expect(engine.state()).toBe("bound");
      const won = documentOf(computed(engine.submitStart, startBody()));
      expect(won["status"]).toBe("won");
      expect(engine.starts()).toHaveLength(1);
    });
  }

  test("refuseNext refuses even the vector's start (BAD_SIGNATURE's only source), with its receipt", () => {
    const engine = createStartEngine();
    engine.refuseNext("BAD_SIGNATURE");
    computed(engine.startRound, {});
    const refused = problemOf(computed(engine.submitStart, startBody()));
    expect(refused["detail"]).toBe("BAD_SIGNATURE");
    expect(refused["startReceipt"]).toEqual(START_ROUND.receipt);
  });

  test("checks the start's bet and key", () => {
    const engine = createStartEngine();
    expect(
      engine.startRound.expect?.({ bet: { value: "1", unit: "USD" } }),
    ).toBeDefined();
  });
});
