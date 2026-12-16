// The commitment check through the open session (W-84; T-63): each refusal puts
// the round in the failed-round state, signs nothing, and stores no start.

import { createSigner } from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { runClock } from "./fixtures/clock-run.ts";
import { createEngine } from "./fixtures/seeded-engine.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";
import { recordingRandom } from "./fixtures/seeded.ts";
import { runtime, signedStartConfig } from "./fixtures/signed-start.ts";

const STRANGER = createSigner({ random: recordingRandom(5) });
const DEMO = createSigner({ random: recordingRandom(9) });
const demoConfig = signedStartConfig({ demoSigner: DEMO.address });
type EngineEdit = NonNullable<
  NonNullable<Parameters<typeof seededSession>[0]>["engine"]
>;

describe("the commitment check (W-84; T-63): each refusal fails the round and signs nothing", () => {
  const cases: readonly [string, "book" | "config", EngineEdit, string][] = [
    ["a signature of another key", "book", { signWith: STRANGER }, "signature"],
    [
      "a signature under another registry's domain",
      "config",
      {
        signedUnder: {
          name: "SuperEngine",
          version: "1",
          chainId: 1n,
          verifyingContract: `0x${"d5".repeat(20)}`,
        },
      },
      "signature",
    ],
    ["another stake", "book", { edit: m => ({ ...m, stake: "101" }) }, "stake"],
    [
      "another currency",
      "config",
      { edit: m => ({ ...m, currency: "USD" }) },
      "currency",
    ],
    [
      "another game version",
      "config",
      { edit: m => ({ ...m, gameVersion: 9 }) },
      "game-version",
    ],
    ["another game", "book", { edit: m => ({ ...m, gameId: 9 }) }, "game-id"],
    [
      "another action key",
      "config",
      { edit: m => ({ ...m, actionKey: `0x${"12".repeat(20)}` }) },
      "action-key",
    ],
    [
      "another seed hash",
      "book",
      { edit: m => ({ ...m, playerSeedHash: `0x${"13".repeat(32)}` }) },
      "player-seed-hash",
    ],
    [
      "another terms hash (a book's package)",
      "book",
      { edit: m => ({ ...m, termsHash: `0x${"14".repeat(32)}` }) },
      "terms-hash",
    ],
    [
      "H(s) equal to the seed hash",
      "config",
      { edit: m => ({ ...m, secretHash: m["playerSeedHash"] }) },
      "secret-hash-equals-player-seed-hash",
    ],
    ["a start deadline already passed", "book", { deadlineIn: -1 }, "deadline"],
  ];

  it.each(cases)("%s", async (_name, kind, engineOptions, reason) => {
    const { opened, session, engine, store, failed } = await seededSession({
      kind,
      engine: engineOptions,
    });
    opened.play.answer("startRound", engine.start);
    await runClock(opened.clock, session.start(BET));
    const round = session.round();
    expect(round?.verdict).toBe("failed");
    expect(round?.seededFailure).toEqual({ check: "commitment", reason });
    expect(round?.seeded?.stage).toBe("failed");
    // Nothing is signed, stored, or sent for it.
    expect(opened.play.sent("submitPlayerStart")).toEqual([]);
    const record = store.get(store.list()[0] as string);
    expect(record?.commitment).toBeUndefined();
    expect(record?.start).toBeUndefined();
    // One report to the Wrapper, and no further bet in this page.
    expect(failed).toHaveLength(1);
    expect(await session.start(BET)).toEqual({
      kind: "refused",
      reason: "round-failed",
    });
    expect(opened.play.sent("startRound")).toHaveLength(1);
  });

  it("signs no book start without the draw registry domain pinned", async () => {
    const { opened, session, engine } = await seededSession({
      session: { config: signedStartConfig({ drawRegistryDomain: undefined }) },
    });
    opened.play.answer("startRound", engine.start);
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.seededFailure).toEqual({
      check: "commitment",
      reason: "no-domain",
    });
  });

  it("takes the commitment's domain and signer from the configuration, never the Snapshot", async () => {
    const { opened, session, engine } = await seededSession({
      session: {
        config: signedStartConfig({
          drawRegistryDomain: {
            chainId: 1,
            verifyingContract: `0x${"c3".repeat(20)}`,
          },
        }),
      },
    });
    opened.play.answer("startRound", engine.start);
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.seededFailure).toEqual({
      check: "commitment",
      reason: "domain",
    });
  });
});

describe("the game and version are the session's own (W-84)", () => {
  it.each([
    ["book", { gameId: 3, gameVersion: 2 }, "game-version"],
    ["config", { gameId: 9, gameVersion: 1 }, "game-id"],
  ] as const)(
    "refuses a %s round whose opening record and commitment agree on another game",
    async (kind, game, reason) => {
      const { opened, session, engine } = await seededSession({
        kind,
        engine: { game },
      });
      opened.play.answer("startRound", engine.start);
      await runClock(opened.clock, session.start(BET));
      expect(session.round()?.seededFailure).toEqual({
        check: "commitment",
        reason,
      });
      expect(opened.play.sent("submitPlayerStart")).toEqual([]);
    },
  );

  it("pins the first round's game for the session, and refuses a later round naming another version", async () => {
    const { opened, session, engine } = await seededSession({
      unpinned: true,
    });
    opened.play.answer("startRound", engine.start);
    opened.play.answer("submitPlayerStart", engine.receive());
    opened.play.answer("getSnapshot", engine.read("won"));
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.seeded?.stage).toBe("started");
    const next = createEngine({
      kind: "book",
      roundId: "01927c61-4d5e-7f6a-9b7c-8d9e0f1a2b3d",
      game: { gameId: 3, gameVersion: 2 },
    });
    opened.play.answer("startRound", next.start);
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.seededFailure).toEqual({
      check: "commitment",
      reason: "game-version",
    });
  });

  it("lets the embedder's game win over the first round's", async () => {
    const { opened, session, engine } = await seededSession({
      kind: "book",
      engine: { game: { gameId: 3, gameVersion: 2 } },
    });
    opened.play.answer("startRound", engine.start);
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.seededFailure).toEqual({
      check: "commitment",
      reason: "game-version",
    });
  });
});

const runDemo = async (
  kind: "book" | "config",
  engine: EngineEdit,
  config = demoConfig,
) => {
  const ctx = await seededSession({ kind, engine, session: { config } });
  ctx.opened.play.answer("startRound", ctx.engine.start);
  await runClock(ctx.opened.clock, ctx.session.start(BET));
  return ctx;
};

describe("a demo round's commitment (ADR-076): the demo key under the demo domain", () => {
  it.each(["book", "config"] as const)(
    "accepts a %s round signed by the demo key and checks its start receipt against it",
    async kind => {
      const { session, store, engine, opened } = await runDemo(kind, {
        demo: DEMO,
      });
      expect(session.round()?.seededFailure).toBeUndefined();
      expect(store.get(engine.roundId)?.commitment).toBeDefined();
      expect(opened.play.sent("submitPlayerStart")).toHaveLength(1);
    },
  );

  it("refuses a demo round signed by the real key", async () => {
    const { session } = await runDemo("book", {
      demo: DEMO,
      signWith: runtime,
    });
    expect(session.round()?.seededFailure).toEqual({
      check: "commitment",
      reason: "signature",
    });
  });

  it("refuses a real round signed by the demo key", async () => {
    const { session } = await runDemo("config", { signWith: DEMO });
    expect(session.round()?.seededFailure).toEqual({
      check: "commitment",
      reason: "signature",
    });
  });

  it("refuses a demo round when no demoSigner is pinned", async () => {
    const { session, opened } = await runDemo(
      "book",
      { demo: DEMO },
      signedStartConfig(),
    );
    expect(session.round()?.seededFailure).toEqual({
      check: "commitment",
      reason: "signer",
    });
    expect(opened.play.sent("submitPlayerStart")).toEqual([]);
  });
});
