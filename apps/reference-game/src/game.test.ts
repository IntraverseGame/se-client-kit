// The game's controller under the SDK's fake Wrapper: it connects with its
// declaration (CONNECT_OPTIONS), talks to nobody when it is not framed or does
// not know its parent's origin, takes only a Snapshot whose copy parses, keeps
// the latest Snapshot (never a lower version), asks for one pick at a time,
// and handles every reject reason. Where a message comes from is the SDK's
// rule, tested with the SDK.

import { describe, expect, it } from "vitest";

import {
  rejectMessage,
  SNAPSHOTS,
  snapshotMessage,
  withFields,
} from "./fixtures/snapshots.ts";
import {
  type FakeWrapper,
  fakeWrapper,
  PARENT_ORIGIN,
  send,
  sentTypes,
  settle,
} from "./fixtures/wrapper.ts";
import { createGame, type GameView, type ViewCause } from "./game.ts";

const start = async (
  options: {
    readonly framed?: boolean;
    readonly parentOrigin?: string | undefined;
  } = {},
) => {
  const wrapper = fakeWrapper();
  const views: [GameView, ViewCause][] = [];
  const game = await createGame({
    connect: options.framed === false ? undefined : wrapper.connect,
    parentOrigin:
      "parentOrigin" in options ? options.parentOrigin : PARENT_ORIGIN,
    onView: (view, cause) => {
      views.push([view, cause]);
    },
  });
  return { wrapper, game, views };
};

const roundOf = (view: GameView) => {
  if (view.kind !== "round") throw new Error(`not a round: ${view.kind}`);
  return view;
};

/** The action the game sent last. */
const lastAction = (wrapper: FakeWrapper) => {
  const action = wrapper.last("action");
  if (action === undefined) throw new Error("no action");
  return action;
};

describe("hello", () => {
  it("says hello once, asking for the HUD, and waits", async () => {
    const { wrapper, game } = await start();
    expect(wrapper.received).toEqual([
      expect.objectContaining({
        type: "hello",
        presentations: ["steps", "playback"],
        capabilities: ["inset", "turbo", "overlap", "reveal", "controls"],
      }),
    ]);
    expect(game.view()).toEqual({ kind: "waiting" });
  });

  it("talks to nobody when it is not framed", async () => {
    const { wrapper, game } = await start({ framed: false });
    expect(wrapper.received).toEqual([]);
    expect(game.view()).toEqual({ kind: "unavailable", reason: "not-framed" });
  });

  it("talks to nobody when it does not know its parent's origin", async () => {
    const { wrapper, game } = await start({ parentOrigin: undefined });
    expect(wrapper.received).toEqual([]);
    expect(game.view()).toEqual({
      kind: "unavailable",
      reason: "no-parent-origin",
    });
    game.pick("heads");
    expect(wrapper.received).toEqual([]);
  });
});

describe("what the game takes", () => {
  it("takes a Snapshot from its parent", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    expect(roundOf(game.view()).round.status).toBe("active");
  });

  it("ignores a message that fails the schema, and keeps the latest Snapshot", async () => {
    const { wrapper, game, views } = await start();
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    send(wrapper, snapshotMessage(withFields(SNAPSHOTS.won, { bet: {} })));
    send(wrapper, { schema: "se.controller/1", type: "resize", height: 10 });
    send(wrapper, "not a message");
    expect(roundOf(game.view()).round.status).toBe("active");
    expect(views).toHaveLength(2);
  });

  it("stops taking messages once closed", async () => {
    const { wrapper, game } = await start();
    game.close();
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    expect(game.view()).toEqual({ kind: "waiting" });
  });
});

describe("Snapshots", () => {
  it("never goes back to a lower version (W-29)", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(SNAPSHOTS.resolving));
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    expect(roundOf(game.view()).round.status).toBe("resolving");
  });

  it("shows that a Snapshot with no rows has nothing to play", async () => {
    const { wrapper, game } = await start();
    const noRows = withFields(SNAPSHOTS.active, {
      config: { kind: "steps", steps: [] },
    });
    send(wrapper, snapshotMessage(noRows));
    expect(game.view()).toEqual({ kind: "unsupported" });
    game.pick("heads");
    expect(sentTypes(wrapper)).toEqual(["hello"]);
  });

  it.each(Object.entries(SNAPSHOTS))(
    "shows the %s Snapshot",
    async (_name, snapshot) => {
      const { wrapper, game } = await start();
      send(wrapper, snapshotMessage(snapshot));
      expect(roundOf(game.view()).round.status).toBe(snapshot.status);
    },
  );
});

describe("a pick", () => {
  it("asks the parent for the pick", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    game.pick("tails");
    expect(lastAction(wrapper)).toMatchObject({
      type: "action",
      verb: "pick",
      args: { step: 0, option: 1 },
    });
    expect(roundOf(game.view()).pending).toBe("tails");
  });

  it("asks for one pick at a time", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    game.pick("heads");
    game.pick("tails");
    expect(sentTypes(wrapper)).toEqual(["hello", "action"]);
  });

  it.each([
    ["idle", ["hello"]],
    ["starting", ["hello"]],
    ["resolving", ["hello"]],
    ["won", ["hello", "revealed"]],
    ["lost", ["hello", "revealed"]],
    ["canceled", ["hello", "revealed"]],
  ] as const)(
    "asks for nothing while the round is %s",
    async (status, sent) => {
      const { wrapper, game } = await start();
      send(wrapper, snapshotMessage(SNAPSHOTS[status]));
      game.pick("heads");
      // The hello, and the end of a result's reveal: never an action.
      expect(sentTypes(wrapper)).toEqual(sent);
    },
  );

  it("asks for nothing before a Snapshot", async () => {
    const { wrapper, game } = await start();
    game.pick("heads");
    expect(sentTypes(wrapper)).toEqual(["hello"]);
  });

  it("asks for nothing on an active Snapshot with no current step", async () => {
    const { wrapper, game } = await start();
    send(
      wrapper,
      snapshotMessage(withFields(SNAPSHOTS.active, { step: undefined })),
    );
    game.pick("heads");
    expect(sentTypes(wrapper)).toEqual(["hello"]);
  });

  it("is answered by the next Snapshot, which shows it", async () => {
    const { wrapper, game, views } = await start();
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    game.pick("tails");
    send(wrapper, snapshotMessage(SNAPSHOTS.resolving));
    await settle();
    const view = roundOf(game.view());
    expect(view.pending).toBeUndefined();
    expect(view.rejected).toBeUndefined();
    expect(view.round.call).toBe("tails");
    expect(views.at(-1)?.[1]).toBe("answered");
  });

  it("is not answered by a Snapshot of the same version", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    game.pick("tails");
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    await settle();
    expect(roundOf(game.view()).pending).toBe("tails");
  });

  it.each(["not_legal", "not_active", "busy", "invalid"] as const)(
    "handles reject: %s, and can pick again",
    async reason => {
      const { wrapper, game, views } = await start();
      send(wrapper, snapshotMessage(SNAPSHOTS.active));
      game.pick("heads");
      const first = lastAction(wrapper).id;
      wrapper.reject(first, reason);
      await settle();
      const view = roundOf(game.view());
      expect(view.pending).toBeUndefined();
      expect(view.rejected).toBe(reason);
      expect(views.at(-1)?.[1]).toBe("answered");
      game.pick("tails");
      expect(lastAction(wrapper)).toMatchObject({
        args: { step: 0, option: 1 },
      });
      expect(lastAction(wrapper).id).not.toBe(first);
      expect(roundOf(game.view()).rejected).toBeUndefined();
    },
  );

  it("ignores a reject for a pick it did not ask for", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    send(wrapper, rejectMessage("pick-1", "busy"));
    await settle();
    expect(roundOf(game.view()).rejected).toBeUndefined();
    game.pick("heads");
    send(wrapper, rejectMessage("pick-9", "busy"));
    await settle();
    expect(roundOf(game.view()).pending).toBe("heads");
  });

  it("ignores a reject for a pick a Snapshot already answered", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    game.pick("heads");
    const { id } = lastAction(wrapper);
    send(
      wrapper,
      snapshotMessage(withFields(SNAPSHOTS.active, { version: 9 })),
    );
    wrapper.reject(id, "busy");
    await settle();
    expect(roundOf(game.view()).rejected).toBeUndefined();
  });

  it("forgets a reject once a newer Snapshot arrives", async () => {
    const { wrapper, game } = await start();
    send(wrapper, snapshotMessage(SNAPSHOTS.active));
    game.pick("heads");
    wrapper.reject(lastAction(wrapper).id, "not_active");
    await settle();
    send(wrapper, snapshotMessage(SNAPSHOTS.canceled));
    expect(roundOf(game.view()).rejected).toBeUndefined();
  });
});
