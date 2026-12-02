// The signed start's harness through the wire (RFC-008, T-61): the fake Play
// API plays a computed answer (the engine's, fake-play-start.ts) and a
// harness-written problem, refusing either with a status the operation does
// not list; and the fake Solana RPC's head block (fake-solana-rpc.ts), the
// kit's slot read (W-78), under each behavior.

import { createStartEngine } from "./harness/fake-play-start.ts";
import {
  AHEAD_SLOTS,
  base58Of,
  headExchange,
  otherHash,
  solanaAnswer,
  type SolanaBehavior,
} from "./harness/fake-solana-rpc.ts";
import { expect, test } from "./harness/fixtures.ts";
import { PAGES_ORIGIN } from "./harness/origins.ts";
import { call, openSession } from "./harness/play-calls.ts";
import { KIT_SLOT } from "./harness/signed-start-play.ts";
import { START_ROUND, VECTOR_START } from "./harness/signed-start-round.ts";
import {
  blockOptionsOf,
  SKIPPED_CODE,
  solanaLedger,
} from "./harness/solana-ledger.ts";

/** The vector's start as the shell submits it, with `change` applied. */
const startBody = (
  change: Partial<Record<keyof typeof VECTOR_START, unknown>> = {},
): Record<string, unknown> => ({
  roundId: START_ROUND.roundId,
  playerStart: { ...VECTOR_START, ...change },
  signature: `0x${"ab".repeat(65)}`,
});

test.describe("the fake Play API's computed and written answers", () => {
  test.use({ playApiBaseUrl: `${PAGES_ORIGIN}/play/v1` });

  test.beforeEach(async ({ page }) => {
    await page.goto(`${PAGES_ORIGIN}/blank.html`);
  });

  test("plays a computed answer, and a harness-written problem with its own status", async ({
    page,
    fakePlayApi,
  }) => {
    const engine = createStartEngine();
    fakePlayApi.answerEvery("submitStart", engine.submitStart);
    const token = await openSession(page, fakePlayApi);
    const refused = await call(page, "/play/v1/rounds:submitStart", {
      token,
      body: startBody({ stake: "1" }),
    });
    expect(refused.status).toBe(422);
    expect(refused.contentType).toBe("application/problem+json");
    expect(fakePlayApi.unexpected()).toEqual([]);
  });

  test("refuses a computed answer with a status the operation does not list", async ({
    page,
    fakePlayApi,
  }) => {
    fakePlayApi.answerEvery("submitStart", {
      kind: "computed",
      answer: () => ({
        kind: "problem-document",
        body: {
          type: "about:blank",
          title: "Play error",
          status: 409,
          code: "CONFLICT",
          retryable: false,
        },
      }),
    });
    const token = await openSession(page, fakePlayApi);
    const answered = await call(page, "/play/v1/rounds:submitStart", {
      token,
      body: startBody(),
    });
    expect(answered.status).toBe(400);
    expect(fakePlayApi.takeUnexpected()).toHaveLength(1);
  });

  test("refuses a harness-written problem of an unlisted status when it is queued", ({
    fakePlayApi,
  }) => {
    expect(() =>
      fakePlayApi.answer("submitStart", {
        kind: "problem-document",
        body: {
          type: "about:blank",
          title: "Play error",
          status: 409,
          code: "CONFLICT",
          retryable: false,
        },
      }),
    ).toThrow("submitStart does not list");
  });
});

test.describe("the fake Solana RPC's head block (W-78)", () => {
  const ledger = solanaLedger("produced-slot");
  const scene = {
    ledger,
    lagMargin: 64n,
    headBlock: KIT_SLOT.blockhash,
  };
  const head = [Number(ledger.finalizedSlot), blockOptionsOf(ledger)];
  const answer = (behavior: SolanaBehavior, method: string, params: unknown) =>
    solanaAnswer(behavior, method, params, scene, ledger.exchanges);

  test("encodes a blockhash in base58 as Solana writes it", () => {
    expect(base58Of(`0x${"00".repeat(32)}`)).toBe("1".repeat(32));
    // The vendored read's own blockhash, decoded and encoded again.
    expect(
      base58Of(
        "0x45296998a6f8e2a784db5d9f95e18fc23f70441a1039446801089879b08c7ef0",
      ),
    ).toBe("5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d");
  });

  test("answers the head's block with the scripted hash, and nothing for other options", () => {
    expect(answer("agree", "getBlock", head)).toMatchObject({
      result: {
        blockhash: base58Of(KIT_SLOT.blockhash),
        parentSlot: Number(ledger.finalizedSlot - 1n),
      },
    });
    expect(
      answer("agree", "getBlock", [Number(ledger.finalizedSlot), {}]),
    ).toBeUndefined();
    expect(headExchange("agree", { ledger, lagMargin: 64n })).toBeUndefined();
  });

  test("under other-hash, skip, pruned, error, and ahead", () => {
    expect(answer("other-hash", "getBlock", head)).toMatchObject({
      result: { blockhash: base58Of(otherHash(KIT_SLOT.blockhash)) },
    });
    expect(answer("skip", "getBlock", head)).toMatchObject({
      error: { code: SKIPPED_CODE },
    });
    expect(answer("pruned", "getBlock", head)).toMatchObject({
      error: { code: -32_001 },
    });
    expect(answer("error", "getBlock", head)).toMatchObject({
      error: { code: -32_000 },
    });
    expect(answer("ahead", "getSlot", [{ commitment: "finalized" }])).toEqual({
      result: Number(ledger.finalizedSlot + AHEAD_SLOTS),
    });
  });
});
