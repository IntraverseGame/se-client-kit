import type { SessionRead } from "@intraverse/se-client-shell";
import { describe, expect, it } from "vitest";

import type { Outcome } from "./stand-in-rounds.ts";
import { createStandIn, type StandInOptions } from "./stand-in-session.ts";

const BET = { value: "500", unit: "EUR", decimals: 2 };

const standIn = (overrides: Partial<StandInOptions> = {}) =>
  createStandIn({
    game: new URL("http://localhost:5173/"),
    grant: "refused",
    rounds: "book",
    demo: false,
    outcome: "won",
    online: () => true,
    log: () => {},
    ...overrides,
  });

const snapshotOf = (read: SessionRead) => {
  if (read.kind !== "snapshot")
    throw new TypeError(`no Snapshot: ${read.kind}`);
  return read.snapshot;
};

/** A book round at 5.00 from the idle vector's balance of 99.00. */
const playOne = async (outcome: Outcome) => {
  const { session } = standIn({ outcome });
  const snapshot = snapshotOf(await session.start(BET));
  return { session, snapshot };
};

describe("the stand-in's book rounds", () => {
  it("pays a won round twice the stake it was played at", async () => {
    const { snapshot } = await playOne("won");
    expect(snapshot.status).toBe("won");
    expect(snapshot.payout?.value).toBe("1000");
    expect(snapshot.payout?.formatted).toBe("€10.00");
    expect(snapshot.bet.balance.value).toBe("10400");
  });

  it("pays nothing for a lost round", async () => {
    const { snapshot } = await playOne("lost");
    expect(snapshot.status).toBe("lost");
    expect(snapshot.payout?.value).toBe("0");
    expect(snapshot.bet.balance.value).toBe("9400");
  });

  it("cancels an expired round and refunds its stake", async () => {
    const { snapshot } = await playOne("expired");
    expect(snapshot.status).toBe("canceled");
    expect(snapshot.closeReason).toBe("expired");
    expect(snapshot.payout).toBeUndefined();
    expect(snapshot.bet.balance.value).toBe("9900");
  });

  it("puts a failed round in the shell's failed-round state", async () => {
    const { session, snapshot } = await playOne("failed");
    expect(session.round()).toMatchObject({
      roundId: snapshot.roundId,
      verdict: "failed",
      seededFailure: { check: "reveal" },
    });
  });

  it("holds a won round as checked and over", async () => {
    const { session } = await playOne("won");
    expect(session.round()).toMatchObject({ verdict: "ready", over: true });
  });

  it("answers a start above the balance with INSUFFICIENT_FUNDS", async () => {
    const { session } = standIn({ balance: 499n });
    expect(await session.start(BET)).toMatchObject({
      kind: "problem",
      problem: { code: "INSUFFICIENT_FUNDS" },
    });
    expect(snapshotOf(await session.read()).bet.balance.value).toBe("499");
  });

  it("fails every call as a network failure while offline", async () => {
    const { session } = standIn({ online: () => false });
    expect(await session.start(BET)).toEqual({ kind: "network" });
    expect(await session.read()).toEqual({ kind: "network" });
  });

  it("fails the next round when no round is shown yet", async () => {
    const { session, failVerification } = standIn();
    failVerification();
    await session.start(BET);
    expect(session.round()?.verdict).toBe("failed");
  });
});

describe("the stand-in's steps rounds", () => {
  it("holds the active round, so the Wrapper lets the game play it", async () => {
    const { session } = standIn({ rounds: "steps" });
    const snapshot = snapshotOf(await session.start(BET));
    expect(snapshot.status).toBe("active");
    expect(session.round()).toMatchObject({
      roundId: snapshot.roundId,
      verdict: "ready",
      over: false,
    });
  });
});
