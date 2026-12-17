// The game's side of the `reveal` capability (W-38): after it shows a result
// (`won`, `lost`, `canceled`) of a round, it plays its reveal (its motion:
// 150 ms, none with turbo on) and then says `revealed` with that round's id,
// once per round, through the SDK's `revealed`; nothing on a round that is not
// over, and nothing after the game closed.

import { CONTROLLER_SCHEMA as SCHEMA } from "@intraverse/se-client-game-sdk-ts";
import { describe, expect, it } from "vitest";

import { SNAPSHOTS, snapshotMessage } from "./fixtures/snapshots.ts";
import {
  type FakeWrapper,
  fakeWrapper,
  PARENT_ORIGIN,
  send,
} from "./fixtures/wrapper.ts";
import { createGame } from "./game.ts";
import { createReveal } from "./reveal.ts";
import { MOTION_MS } from "./turbo.ts";

/** Hand-driven timers: each armed timer with its delay. */
const manualTimers = () => {
  const armed: { callback: () => void; ms: number }[] = [];
  return {
    armed,
    setTimeout: (callback: () => void, ms: number): unknown => {
      const timer = { callback, ms };
      armed.push(timer);
      return timer;
    },
    clearTimeout: (handle: unknown): void => {
      const at = armed.indexOf(handle as (typeof armed)[number]);
      if (at !== -1) armed.splice(at, 1);
    },
  };
};

const start = async () => {
  const wrapper = fakeWrapper();
  const timers = manualTimers();
  const game = await createGame({
    connect: wrapper.connect,
    parentOrigin: PARENT_ORIGIN,
    onView: () => {},
    timers,
  });
  return { wrapper, game, timers };
};

const revealedOf = (wrapper: FakeWrapper) =>
  wrapper.received.filter(message => message.type === "revealed");

const roundIdOf = (status: "won" | "lost" | "canceled"): string => {
  const { roundId } = SNAPSHOTS[status];
  if (roundId === undefined) throw new Error("no round id");
  return roundId;
};

describe("the revealed message (W-38)", () => {
  it.each(["won", "lost", "canceled"] as const)(
    "says revealed after the reveal of a %s round, once",
    async status => {
      const { wrapper, timers } = await start();
      send(wrapper, snapshotMessage(SNAPSHOTS[status]));
      expect(revealedOf(wrapper)).toEqual([]);
      expect(timers.armed.map(timer => timer.ms)).toEqual([MOTION_MS.off]);
      timers.armed.shift()?.callback();
      expect(revealedOf(wrapper)).toEqual([
        { schema: SCHEMA, type: "revealed", roundId: roundIdOf(status) },
      ]);
      // The same round again reveals nothing more.
      send(wrapper, snapshotMessage({ ...SNAPSHOTS[status], version: 99 }));
      expect(timers.armed).toEqual([]);
    },
  );

  it("reveals at once with turbo on", async () => {
    const { wrapper, timers } = await start();
    wrapper.send({ type: "settings", turbo: true });
    send(wrapper, snapshotMessage(SNAPSHOTS.won));
    expect(timers.armed.map(timer => timer.ms)).toEqual([MOTION_MS.on]);
  });

  it("says nothing on a round that is not over", async () => {
    const { wrapper, timers } = await start();
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    expect(timers.armed).toEqual([]);
    expect(revealedOf(wrapper)).toEqual([]);
  });

  it("says nothing once the game closed", async () => {
    const { wrapper, game, timers } = await start();
    send(wrapper, snapshotMessage(SNAPSHOTS.won));
    game.close();
    expect(timers.armed).toEqual([]);
    expect(revealedOf(wrapper)).toEqual([]);
  });
});

describe("reveals of rounds in flight together (ADR-019)", () => {
  it("says revealed for each round, one never cancelling another", () => {
    const timers = manualTimers();
    const posted: unknown[] = [];
    const reveal = createReveal({
      say: roundId => posted.push(roundId),
      timers,
    });
    const first = SNAPSHOTS.won;
    const second = {
      ...SNAPSHOTS.lost,
      roundId: "01927c5e-8b3a-7f21-9c4d-0000000000ff",
    };
    reveal.shown(first);
    reveal.shown(second);
    // A later copy of a round already revealing begins nothing more.
    reveal.shown(first);
    expect(timers.armed).toHaveLength(2);
    for (const timer of timers.armed) timer.callback();
    expect(posted).toEqual([first.roundId, second.roundId]);
  });

  it("says nothing more for any round once closed", () => {
    const timers = manualTimers();
    const posted: unknown[] = [];
    const reveal = createReveal({
      say: roundId => posted.push(roundId),
      timers,
    });
    reveal.shown(SNAPSHOTS.won);
    reveal.shown({
      ...SNAPSHOTS.lost,
      roundId: "01927c5e-8b3a-7f21-9c4d-0000000000ff",
    });
    reveal.close();
    expect(timers.armed).toEqual([]);
    expect(posted).toEqual([]);
  });
});
