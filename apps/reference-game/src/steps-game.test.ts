// The controller on a `steps` round that is not Coin Flip (Cash or Crash
// `[3,3,4]`): one pick at a time, named by the row's `index` and the tile, held
// until a newer Snapshot or its own reject answers, and refused when the round
// takes no pick, on another row, or for a tile the row does not have.

import { describe, expect, it } from "vitest";

import { CASH_OR_CRASH } from "./fixtures/cash-or-crash.ts";
import {
  rejectMessage,
  SNAPSHOTS,
  snapshotMessage,
} from "./fixtures/snapshots.ts";
import {
  fakeWrapper,
  PARENT_ORIGIN,
  rejectPick,
  send,
  sentTypes,
  settle,
} from "./fixtures/wrapper.ts";
import { createGame, type GameView } from "./game.ts";

/** The views are not read here: the tests read `game.view()`. */
const ignoreView = (): void => {
  // Nothing to do.
};

const start = async () => {
  const wrapper = fakeWrapper();
  const game = await createGame({
    connect: wrapper.connect,
    parentOrigin: PARENT_ORIGIN,
    onView: ignoreView,
  });
  return { wrapper, game };
};

const stepsOf = (view: GameView) => {
  if (view.kind !== "steps") throw new Error(`not steps: ${view.kind}`);
  return view;
};

describe("a steps round", () => {
  it("is shown as rows, not as Coin Flip", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(CASH_OR_CRASH.active));
    expect(stepsOf(game.view()).round.steps).toHaveLength(3);
    expect(stepsOf(game.view()).pending).toBeUndefined();
  });

  it("keeps Coin Flip's one step of two options as Coin Flip", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    expect(game.view().kind).toBe("round");
  });

  it("asks for the tile of the row being played and holds further picks", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(CASH_OR_CRASH.active));
    game.pickTile(1, 0);
    expect(wrapper.last("action")).toMatchObject({
      verb: "pick",
      args: { step: 1, option: 0 },
    });
    expect(stepsOf(game.view()).pending).toEqual({ step: 1, option: 0 });
    game.pickTile(1, 2);
    expect(wrapper.received).toHaveLength(2);
  });

  it("is answered by a newer Snapshot", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(CASH_OR_CRASH.active));
    game.pickTile(1, 0);
    send(wrapper, snapshotMessage(CASH_OR_CRASH.resolving));
    expect(stepsOf(game.view()).pending).toBeUndefined();
  });

  it.each(["not_legal", "not_active", "busy", "invalid"] as const)(
    "is answered by its own reject: %s",
    async reason => {
      const { wrapper, game } = await start();
      send(wrapper, snapshotMessage(CASH_OR_CRASH.active));
      game.pickTile(1, 0);
      await rejectPick(wrapper, reason);
      expect(stepsOf(game.view())).toMatchObject({
        pending: undefined,
        rejected: reason,
      });
      game.pickTile(1, 1);
      expect(wrapper.received).toHaveLength(3);
    },
  );

  it("ignores a reject for another id", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(CASH_OR_CRASH.active));
    game.pickTile(1, 0);
    send(wrapper, rejectMessage("pick-9", "busy"));
    await settle();
    expect(stepsOf(game.view()).pending).toEqual({ step: 1, option: 0 });
  });

  it.each<[string, number, number]>([
    ["a row that is not the one being played", 0, 0],
    ["a row it does not have", 7, 0],
    ["a tile the row does not have", 1, 3],
  ])("sends nothing for %s", async (_name, step, option) => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(CASH_OR_CRASH.active));
    game.pickTile(step, option);
    expect(wrapper.received).toHaveLength(1);
  });

  it.each([
    ["idle", ["hello"]],
    ["resolving", ["hello"]],
    ["lost", ["hello", "revealed"]],
    ["wonByCashOut", ["hello", "revealed"]],
  ] as const)("sends nothing while the round is %s", async (name, sent) => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(CASH_OR_CRASH[name]));
    game.pickTile(1, 0);
    game.pickTile(2, 0);
    // The hello, and the end of a result's reveal: never an action.
    expect(sentTypes(wrapper)).toEqual(sent);
  });

  it("never goes back to an older Snapshot", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(CASH_OR_CRASH.lost));
    send(wrapper, snapshotMessage(CASH_OR_CRASH.active));
    expect(stepsOf(game.view()).round.status).toBe("lost");
  });

  it("drops a pending pick when the Snapshot is Coin Flip again", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(CASH_OR_CRASH.active));
    game.pickTile(1, 0);
    send(wrapper, snapshotMessage({ ...SNAPSHOTS.active, version: 9 }));
    expect(game.view().kind).toBe("round");
    game.pick("heads");
    expect(wrapper.received.at(-1)).toMatchObject({
      args: { step: 0, option: 0 },
    });
  });

  it("shows a round with no rows as unsupported and takes no pick", async () => {
    const { wrapper, game } = await start();
    send(
      wrapper,
      snapshotMessage({
        ...CASH_OR_CRASH.active,
        config: { kind: "steps", steps: [] },
      }),
    );
    expect(game.view()).toEqual({ kind: "unsupported" });
    game.pickTile(1, 0);
    expect(wrapper.received).toHaveLength(1);
  });
});
