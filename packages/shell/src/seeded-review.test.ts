// Review fixes: the session's one default store, the redacting block round, the
// reveal check's cases (W-87), a receipt after a late refusal (W-86), the bet's
// recovery (W-84), and kept starts selected by kind (W-89).

import {
  hashRoundSecret,
  hashRoundSeed,
  roundSeed,
} from "@intraverse/se-client-signing";
import { describe, expect, it } from "vitest";

import { blockRound } from "./block-round.ts";
import { runClock } from "./fixtures/clock-run.ts";
import { lost, ok } from "./fixtures/fake-play.ts";
import { BET, seededSession } from "./fixtures/seeded-session.ts";
import { createWallClock } from "./fixtures/wall-clock.ts";
import { checkReveal } from "./seeded-receipt.ts";
import type { BlockRound } from "./session-round.ts";
import { createSeededUse } from "./session-seeded.ts";

describe("the default evidence store", () => {
  it("is one store for the session, so an earlier round's record is kept", () => {
    const use = createSeededUse({ clock: createWallClock(0) });
    const first = use.evidence.reserve({
      fresh: `0x${"01".repeat(32)}`,
      typed: "",
    });
    use.evidence.reserve({ fresh: `0x${"02".repeat(32)}`, typed: "" });
    expect(use.evidence.list()).toHaveLength(2);
    expect(use.evidence.get(first as string)).toBeDefined();
  });
});

describe("the block round the session holds", () => {
  it("keeps the redacting wrapper: it prints [redacted]", () => {
    const held = blockRound({
      observe: async () => {},
    } as unknown as BlockRound);
    expect(String(held)).toBe("[redacted]");
    expect(JSON.stringify(held)).toBe('"[redacted]"');
  });
});

describe("the reveal check (W-87)", () => {
  const round = `0x${"0a".repeat(32)}` as const;
  const secret = `0x${"0b".repeat(32)}` as const;
  const playerSeed = `0x${"0c".repeat(32)}` as const;
  const base = {
    round,
    secret,
    secretHash: hashRoundSecret(secret),
    playerSeed,
  };
  const seedHash = hashRoundSeed(roundSeed(round, secret, playerSeed));

  it("holds for a config round whose seed hash is the recomputed one", () => {
    expect(checkReveal({ ...base, kind: "config", seedHash })).toBeUndefined();
  });

  it("fails a config round with another seed hash, or none once it ended", () => {
    expect(
      checkReveal({
        ...base,
        kind: "config",
        seedHash: `0x${"66".repeat(32)}`,
      }),
    ).toBe("seed-hash");
    expect(checkReveal({ ...base, kind: "config", seedHash: undefined })).toBe(
      "seed-hash",
    );
  });

  it("fails a wrong `s` for either game, and holds a book round's `H(s)`", () => {
    for (const kind of ["book", "config"] as const) {
      expect(
        checkReveal({
          ...base,
          kind,
          secretHash: `0x${"77".repeat(32)}`,
          seedHash,
        }),
      ).toBe("secret");
    }
    expect(
      checkReveal({ ...base, kind: "book", seedHash: undefined }),
    ).toBeUndefined();
  });
});

describe("a receipt after a late refusal (W-86)", () => {
  it("clears the refusal once the Snapshot shows the accepted receipt", async () => {
    const ctx = await seededSession({
      kind: "config",
      engine: { deadlineIn: 3 },
    });
    const { opened, session, engine } = ctx;
    opened.play.answer("startRound", engine.start);
    for (let i = 0; i < 50; i += 1)
      opened.play.answer("submitPlayerStart", lost);
    opened.play.answer("getSnapshot", engine.read("waiting"));
    await runClock(opened.clock, session.start(BET), 1_000);
    expect(session.round()?.seeded).toMatchObject({ refusal: "late" });
    // The engine took the start after all: its receipt is in the Snapshot.
    const [sent] = opened.play.sent("submitPlayerStart");
    engine.receive()(sent as never);
    opened.play.answer("getSnapshot", engine.read("accepted"));
    await session.read();
    const state = session.round()?.seeded;
    expect(state?.stage).toBe("started");
    expect(state?.refusal).toBeUndefined();
  });
});

describe("a bet with no usable answer (W-84)", () => {
  it("polls after a 200 that is no round, and takes the round the poll shows", async () => {
    const ctx = await seededSession();
    const { opened, session, engine, store } = ctx;
    opened.play.answer("startRound", request => {
      engine.start(request);
      return ok({ not: "a snapshot" })(request);
    });
    opened.play.answer(
      "getSnapshot",
      engine.read("waiting"),
      engine.read("won"),
    );
    opened.play.answer("submitPlayerStart", engine.receive());
    await runClock(opened.clock, session.start(BET));
    expect(session.round()?.seeded?.stage).toBe("started");
    expect(store.list()).toEqual([engine.roundId]);
  });

  it("keeps the seed when the poll shows another bet's round", async () => {
    const ctx = await seededSession({
      engine: {
        edit: m => ({ ...m, playerSeedHash: `0x${"13".repeat(32)}` }),
      },
    });
    const { opened, session, engine, store } = ctx;
    opened.play.answer("startRound", request => {
      engine.start(request);
      return lost(request);
    });
    opened.play.answer("getSnapshot", engine.read("waiting"));
    await runClock(opened.clock, session.start(BET), 500);
    expect(store.list()).toHaveLength(1);
  });
});
