// W-76 and W-79's remaining refusals: no pinned cluster, a currency with no
// `bytes32` form, another round, and `StartIssued` under another draw domain or
// over another secret hash or deadline; and the seed drawn only after the
// issuance verified (W-77).

import { describe, expect, it } from "vitest";

import { BOOK_ROUND_ID } from "./fixtures/book.ts";
import { configDocument } from "./fixtures/chain-config.ts";
import { ok } from "./fixtures/fake-play.ts";
import { recordingRandom } from "./fixtures/seeded.ts";
import { signedStartRound } from "./fixtures/signed-start-round.ts";
import {
  acknowledged,
  BET,
  DEADLINE_MS,
  issuedSignature,
  ROUND,
  SECRET_HASH,
  SESSION,
  signedStartConfig,
  slotsAt,
  startingSnapshot,
} from "./fixtures/signed-start.ts";
import { OTHER_ROUND_ID } from "./fixtures/vectors.ts";
import { checkStart } from "./start-checks.ts";

const evm = configDocument();
const noSolana = signedStartConfig({
  rpcEndpoints: evm["rpcEndpoints"],
  entropyChainKind: evm["entropyChainKind"],
  entropyChainId: evm["entropyChainId"],
  tipLagMargin: evm["tipLagMargin"],
});
const otherDraw = signedStartConfig({
  drawRegistryDomain: {
    chainId: 84_532,
    verifyingContract: "0xd4d4d4d4d4d4d4d4d4d4d4d4d4d4d4d4d4d4d4d4",
  },
});
const DEADLINE = BigInt(DEADLINE_MS / 1000);

describe("no signature when a check fails (W-76, W-79)", () => {
  it.each([
    [
      "no `solana` source pins the cluster",
      { config: noSolana },
      startingSnapshot(),
      "no-cluster",
    ],
    [
      "a currency longer than 32 bytes",
      { bet: { value: "100", unit: "E".repeat(33) } },
      startingSnapshot(),
      "currency",
    ],
    [
      "a currency that is not ASCII",
      { bet: { value: "100", unit: "€UR" } },
      startingSnapshot(),
      "currency",
    ],
    [
      "StartIssued signed under another draw domain",
      { config: otherDraw },
      startingSnapshot(),
      "issuance",
    ],
    [
      "StartIssued over another secret hash",
      {},
      startingSnapshot({
        issued: issuedSignature(ROUND, `0x${"5b".repeat(32)}`, DEADLINE),
      }),
      "issuance",
    ],
    [
      "StartIssued over another deadline",
      {},
      startingSnapshot({
        issued: issuedSignature(ROUND, SECRET_HASH, DEADLINE + 1n),
      }),
      "issuance",
    ],
  ] as const)("%s", async (_, setup, snapshot, failure) => {
    const started = await signedStartRound({ scripts: slotsAt(), ...setup });
    await started.round.observe(snapshot);
    expect(started.play.sent("submitStart")).toEqual([]);
    expect(started.round.verdict()).toMatchObject({
      state: "failed",
      failure: "signed-start",
      startFailure: failure,
    });
  });

  // The book round reads only its own round's Snapshots, so the check is
  // reached here directly: a start for another round than the tracked bet's.
  it("refuses a start naming another round than the tracked one", () => {
    const snapshot = startingSnapshot();
    expect(snapshot.roundId).toBe(BOOK_ROUND_ID);
    const failure = checkStart(
      {
        config: signedStartConfig(),
        roundId: OTHER_ROUND_ID,
        request: { actionKey: `0x${"11".repeat(20)}`, bet: BET },
        sessionId: SESSION,
        modeCost: () => "1",
      },
      snapshot as Parameters<typeof checkStart>[1],
    );
    expect(failure).toBe("round");
  });
});

describe("the client seed is drawn after the issuance verified (W-77)", () => {
  it("draws nothing for a refused issuance", async () => {
    const random = recordingRandom(9);
    const started = await signedStartRound({
      scripts: slotsAt(),
      seedRandom: random,
      config: otherDraw,
    });
    await started.round.observe(startingSnapshot());
    expect(random.draws()).toEqual([]);
  });

  it("draws one seed once the issuance verified", async () => {
    const random = recordingRandom(9);
    const started = await signedStartRound({
      scripts: slotsAt(),
      seedRandom: random,
    });
    started.play.answer("submitStart", ok(acknowledged()));
    await started.round.observe(startingSnapshot());
    expect(random.draws()).toHaveLength(1);
  });
});
