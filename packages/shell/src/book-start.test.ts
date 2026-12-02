// W-75 to W-79: a signed-start book round's start, on the scripted Play API
// and a scripted Solana RPC. The happy path signs the exact `PlayerStart`
// (recovering to the session's key), with the kit's slot or the engine's
// fallback; every failed check signs nothing and sends nothing.

import {
  createSigner,
  recoverPlayerStart,
} from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { BOOK_ROUND_ID, bookSnapshot } from "./fixtures/book.ts";
import { ok } from "./fixtures/fake-play.ts";
import { settleMany } from "./fixtures/play-session.ts";
import { recordingRandom } from "./fixtures/seeded.ts";
import {
  bodyOf,
  FIRST_SEED,
  receipted,
  startOf,
} from "./fixtures/signed-start-answers.ts";
import { signedStartRound } from "./fixtures/signed-start-round.ts";
import {
  acknowledged,
  CLUSTER_HEX,
  DEADLINE_MS,
  drawDomain,
  EUR_BYTES32,
  FALLBACK,
  issuedSignature,
  KIT_BLOCK_HEX,
  ROUND,
  SECRET_HASH,
  SESSION_BYTES32,
  signedStartConfig,
  slotsAt,
  startingSnapshot,
} from "./fixtures/signed-start.ts";
import { OTHER_ROUND_ID } from "./fixtures/vectors.ts";

describe("the signed start (W-76 to W-80)", () => {
  it("signs the checked start with the kit's slot, sends it, and keeps the receipt", async () => {
    const started = await signedStartRound({ scripts: slotsAt(1_000n) });
    started.play.answer("submitStart", receipted());
    await started.round.observe(startingSnapshot());

    const [sent] = started.play.sent("submitStart");
    const body = bodyOf(sent);
    expect(body.roundId).toBe(BOOK_ROUND_ID);
    expect(body.playerStart).toEqual({
      round: ROUND,
      session: SESSION_BYTES32,
      currency: EUR_BYTES32,
      stake: "100",
      secretHash: SECRET_HASH,
      clientSeed: FIRST_SEED,
      cluster: CLUSTER_HEX,
      slot: "1000",
      blockhash: KIT_BLOCK_HEX,
      slotSource: 1,
    });
    expect(recoverPlayerStart(drawDomain, startOf(body), body.signature)).toBe(
      started.session.address(),
    );
    const evidence = started.round.evidence().start;
    expect(evidence.receipt?.startHash).toBe(evidence.signed?.startHash);
    expect(evidence.clientSeed).toEqual({
      seed: FIRST_SEED,
      source: "generated",
    });
    expect(started.round.verdict()).toEqual({ state: "ready" });
    // The slot read: the tip check's calls, then `getBlock` of the low slot.
    const blocks = started.rpc
      .calls()
      .filter(c => c.call.method === "getBlock");
    expect(blocks.map(c => c.call.params)).toEqual(
      Array.from({ length: 3 }, () => [
        1000,
        {
          commitment: "finalized",
          encoding: "json",
          transactionDetails: "none",
          rewards: false,
          maxSupportedTransactionVersion: 0,
        },
      ]),
    );
  });

  it.each([
    [
      "the endpoints give no block",
      { s1: { slot: 1_000n }, s2: { slot: 1_000n }, s3: { slot: 1_000n } },
    ],
    [
      "too few endpoints answer",
      {
        s1: { slot: "error" as const },
        s2: { slot: "error" as const },
        s3: { slot: 1_000n },
      },
    ],
  ])(
    "uses the engine's fallback with slotSource 2 when %s",
    async (_, scripts) => {
      const started = await signedStartRound({ scripts });
      started.play.answer("submitStart", ok(acknowledged()));
      await started.round.observe(startingSnapshot());
      const body = bodyOf(started.play.sent("submitStart")[0]);
      expect(body.playerStart).toMatchObject({
        slot: FALLBACK.slot,
        blockhash: FALLBACK.blockhash,
        slotSource: 2,
      });
    },
  );

  it("signs nothing when the kit's sample is too old and its refresh fails, and the fallback is unusable", async () => {
    const scripts = { ...slotsAt(1_000n) };
    const started = await signedStartRound({ scripts });
    started.parts.slots?.prefetch();
    await settleMany();
    // The head moved six slots, and no endpoint gives a block any more.
    for (const provider of ["s1", "s2", "s3"]) {
      scripts[provider] = { slot: 1_006n, blockhash: { raw: null } };
    }
    await started.round.observe(
      startingSnapshot({
        fallback: {
          slot: "99999999999999999999",
          blockhash: FALLBACK.blockhash,
        },
      }),
    );
    expect(started.play.sent("submitStart")).toEqual([]);
    expect(started.round.verdict()).toMatchObject({
      state: "failed",
      shown: "chain-unverified",
      failure: "signed-start",
      startFailure: "no-slot",
    });
  });

  it("signs a prefetched sample still within five slots of the head", async () => {
    let head = 1_000n;
    const started = await signedStartRound({ scripts: slotsAt(() => head) });
    started.parts.slots?.prefetch();
    await settleMany();
    head = 1_005n;
    started.play.answer("submitStart", ok(acknowledged()));
    await started.round.observe(startingSnapshot());
    expect(
      bodyOf(started.play.sent("submitStart")[0]).playerStart,
    ).toMatchObject({ slot: "1000", slotSource: 1 });
  });
});

const TWO = (): string | undefined => "2";
const THREE_HALVES = (): string | undefined => "3/2";
// A lookup that knows no mode.
const KNOWN = new Map<string, string>();
const UNKNOWN = (game: { readonly mode: string }): string | undefined =>
  KNOWN.get(game.mode);

describe("no signature when a check fails (W-75, W-76, W-79)", () => {
  const otherKey = startingSnapshot({
    issued: issuedSignature(
      ROUND,
      SECRET_HASH,
      BigInt(DEADLINE_MS / 1000),
      createSigner({ random: recordingRandom(11) }),
    ),
  });
  const noDrawDomain = signedStartConfig({ drawRegistryDomain: undefined });

  it.each([
    [
      "the draw registry domain is not pinned",
      { config: noDrawDomain },
      startingSnapshot(),
      "no-draw-domain",
    ],
    ["StartIssued is another key's", {}, otherKey, "issuance"],
    [
      "the deadline has passed, to the whole second",
      { now: DEADLINE_MS },
      startingSnapshot(),
      "deadline",
    ],
    [
      "a fraction of a second past the whole-second deadline",
      { now: DEADLINE_MS + 500 },
      startingSnapshot({ expiresAt: "2026-10-16T12:00:10.900Z" }),
      "deadline",
    ],
    [
      "the stake is twice the bet with no cost lookup",
      {},
      startingSnapshot({ stake: "200" }),
      "stake",
    ],
    [
      "the cost lookup gives a whole number but not the stake",
      { modeCost: TWO },
      startingSnapshot({ stake: "100" }),
      "stake",
    ],
    [
      "the cost lookup knows no cost",
      { modeCost: UNKNOWN },
      startingSnapshot(),
      "stake",
    ],
    [
      "the cost makes a fraction of a base unit",
      { modeCost: THREE_HALVES, bet: { value: "101", unit: "EUR" } },
      startingSnapshot({ stake: "151" }),
      "stake",
    ],
    [
      "the Snapshot's session is another",
      {},
      startingSnapshot({ sessionId: `ses_${"cd".repeat(16)}` }),
      "session",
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

  it("signs just before the whole-second deadline", async () => {
    const started = await signedStartRound({
      scripts: slotsAt(),
      now: DEADLINE_MS - 1,
    });
    started.play.answer("submitStart", ok(acknowledged()));
    await started.round.observe(startingSnapshot());
    expect(started.play.sent("submitStart")).toHaveLength(1);
  });

  it("signs a stake of twice the bet under a cost of 2", async () => {
    const started = await signedStartRound({
      scripts: slotsAt(),
      modeCost: () => "2",
    });
    started.play.answer("submitStart", ok(acknowledged()));
    await started.round.observe(startingSnapshot({ stake: "200" }));
    expect(bodyOf(started.play.sent("submitStart")[0]).playerStart.stake).toBe(
      "200",
    );
  });

  it("never signs for a Snapshot of another round than the tracked one", async () => {
    const started = await signedStartRound({
      scripts: slotsAt(),
      roundId: OTHER_ROUND_ID,
    });
    await started.round.observe(startingSnapshot());
    expect(started.play.sent("submitStart")).toEqual([]);
    expect(started.rpc.calls()).toEqual([]);
  });

  it("signs nothing for a Snapshot the session's W-53 guard refuses", async () => {
    const started = await signedStartRound({
      scripts: slotsAt(),
      admit: () => false,
    });
    await started.round.observe(startingSnapshot());
    expect(started.play.sent("submitStart")).toEqual([]);
  });

  it("signs nothing once W-52 found the round changed", async () => {
    const started = await signedStartRound({ scripts: slotsAt() });
    // The bound `starting`, with `randomnessProof`, then `start` without it.
    await started.round.observe(bookSnapshot("starting"));
    await started.round.observe(startingSnapshot({ version: 3 }));
    expect(started.play.sent("submitStart")).toEqual([]);
    expect(started.round.verdict()).toMatchObject({ failure: "changed" });
  });
});
