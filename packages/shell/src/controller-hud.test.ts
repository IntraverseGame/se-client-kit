// T-96's shell half, the grant (W-104, W-107, W-110): the `controls` answer's
// exact shape, the grant in two phases with the 5 s ack deadline on the
// injected clock, the late ack's withdrawal, `not_granted`, the order after the
// ack, and the SDK version gate's `blocked`.

import type { ValidSnapshotV2 } from "@intraverse/se-client-snapshot";
import { describe, expect, it } from "vitest";

import { CONTROLLER_SCHEMA } from "./controller-protocol.ts";
import { HELLO, mount } from "./fixtures/fake-game.ts";
import {
  amount,
  controlsHello,
  createHudGame,
  granted,
  messages,
  MONEY,
} from "./fixtures/fake-hud.ts";
import { snapshot } from "./fixtures/vectors.ts";

const later = (): ValidSnapshotV2 => {
  const active = snapshot("active");
  return { ...active, version: active.version + 1 };
};
const ACK = { schema: CONTROLLER_SCHEMA, type: "controlsAck" };
const S = CONTROLLER_SCHEMA;
const OK_SDK = { status: "ok" };
const types = (list: unknown[]): unknown[] =>
  list.map(each =>
    typeof each === "object" && each !== null && "type" in each
      ? each.type
      : undefined,
  );

describe("the controls answer (W-104)", () => {
  it("grants with exactly its fields, and sends nothing more before the ack", () => {
    const game = createHudGame();
    const bridge = mount(game);
    bridge.sendSnapshot(snapshot("active"));
    game.send(controlsHello());
    expect(messages(game)).toEqual([
      {
        schema: S,
        type: "controls",
        granted: true,
        toasts: "game",
        mode: "real",
        unit: "EUR",
        decimals: 2,
        sdk: OK_SDK,
      },
    ]);
    bridge.sendSnapshot(later());
    bridge.layout(80);
    expect(messages(game)).toHaveLength(1);
  });

  it.each([
    ["without the session's grant", {}, false, ["reveal", "controls"]],
    ["without reveal", {}, true, ["inset", "controls"]],
  ])("refuses %s", (_name, overrides, withHud, capabilities) => {
    const game = createHudGame(overrides, withHud);
    mount(game);
    game.send(controlsHello({ toasts: "game" }, capabilities));
    expect(messages(game)[0]).toEqual({
      schema: S,
      type: "controls",
      granted: false,
      sdk: OK_SDK,
    });
  });

  it("refuses where the engine has no activation or no consumer", () => {
    const game = createHudGame();
    game.activation.supported = false;
    mount(game);
    game.send(controlsHello());
    expect(messages(game)[0]).toMatchObject({ granted: false });
  });

  it("refuses with an invalid unit or decimals, failing closed", () => {
    for (const hud of [{ unit: "eur" }, { decimals: 78 }]) {
      const base = createHudGame();
      const game = createHudGame({
        hud: { ...base.options.hud, ...hud } as never,
      });
      mount(game);
      game.send(controlsHello());
      expect(messages(game)[0]).toMatchObject({ granted: false });
    }
  });

  it("answers a hello without sdk with status ok", () => {
    const game = createHudGame();
    mount(game);
    game.send(controlsHello({ toasts: "wrapper" }));
    expect(messages(game)[0]).toMatchObject({ granted: true, sdk: OK_SDK });
  });

  it("sends a plain game no controls at all", () => {
    const game = createHudGame();
    const bridge = mount(game);
    bridge.sendSnapshot(snapshot("active"));
    game.send(HELLO);
    expect(types(messages(game))).toEqual(["snapshot"]);
  });
});

describe("the grant in two phases (W-104, W-107)", () => {
  it("takes effect on the ack, in W-107's order", () => {
    const game = createHudGame();
    const bridge = mount(game);
    bridge.money(MONEY);
    bridge.autoplayPolicy({ counts: [10, 25], requireLossLimit: false });
    bridge.sendSnapshot(snapshot("active"));
    game.send(controlsHello());
    game.posted.length = 0;
    game.send(ACK);
    expect(game.grants).toEqual(["effective"]);
    expect(types(messages(game))).toEqual([
      "money",
      "autoplayPolicy",
      "snapshot",
      "layout",
      "status",
    ]);
    expect(messages(game)[3]).toMatchObject({ insetBottom: 0 });
    expect(messages(game)[4]).toMatchObject({ status: "none" });
    // While granted: no settings, the Wrapper's band, money only on a change.
    game.posted.length = 0;
    bridge.settings({ turbo: true });
    bridge.layout(40);
    bridge.money(MONEY);
    expect(messages(game)).toEqual([
      { schema: S, type: "layout", insetBottom: 40 },
    ]);
    game.posted.length = 0;
    bridge.money({ ...MONEY, armed: amount("200") });
    expect(types(messages(game))).toEqual(["money"]);
  });

  it("tells the Wrapper the game's toasts with the grant", () => {
    const game = createHudGame();
    const bridge = mount(game);
    game.send(controlsHello({ toasts: "wrapper" }));
    game.send(ACK);
    bridge.withdrawGrant();
    expect(game.grants).toEqual(["effective", "withdrawn"]);
    expect(game.toasts).toEqual(["wrapper", "wrapper"]);
  });

  it("sends the Wrapper's band to a granted game that did not declare inset", () => {
    const game = createHudGame({ insetBottom: () => 48 });
    mount(game);
    game.send(controlsHello(undefined, ["reveal", "controls"]));
    game.send(ACK);
    expect(messages(game)).toContainEqual({
      schema: S,
      type: "layout",
      insetBottom: 48,
    });
  });

  it("plays ungranted from the 5 s deadline, and withdraws a late ack: the frame reloads", () => {
    const game = createHudGame();
    const bridge = mount(game);
    bridge.sendSnapshot(snapshot("active"));
    game.send(controlsHello());
    game.posted.length = 0;
    game.clock.advance(4999);
    expect(messages(game)).toEqual([]);
    game.clock.advance(1);
    expect(types(messages(game))).toEqual(["snapshot", "layout", "settings"]);
    game.posted.length = 0;
    game.send(ACK);
    game.send(ACK);
    bridge.money(MONEY);
    expect(messages(game)).toEqual([]);
    expect(game.grants).toEqual(["withdrawn"]);
    expect(game.withdrawals).toEqual(["late-ack"]);
    expect(bridge.state()).toBe("closed");
  });

  it("ignores an ack after an accepted one, or with no granted answer", () => {
    const game = granted();
    game.send(ACK);
    expect(messages(game)).toEqual([]);
    const plain = createHudGame();
    mount(plain);
    plain.send(HELLO);
    plain.send(ACK);
    expect(messages(plain)).toEqual([]);
  });

  it("answers not_granted to a well-formed command before the ack", () => {
    const game = createHudGame();
    mount(game);
    game.send(controlsHello());
    game.posted.length = 0;
    game.send({ schema: S, type: "start", id: "s-1", amount: "100" });
    // A well-formed envelope with bad content still gets not_granted.
    game.send({ schema: S, type: "stake", id: "s-2", amount: "01" });
    game.send({ schema: S, type: "stake", id: "bad id", amount: "1" });
    expect(messages(game)).toEqual([
      { schema: S, type: "reject", id: "s-1", reason: "not_granted" },
      { schema: S, type: "reject", id: "s-2", reason: "not_granted" },
    ]);
  });

  it("answers not_granted to a game that never asked, and nothing before its hello", () => {
    const game = createHudGame();
    mount(game);
    game.send({ schema: S, type: "cashout", id: "c-1" });
    expect(messages(game)).toEqual([]);
    game.send(HELLO);
    game.send({ schema: S, type: "cashout", id: "c-1" });
    expect(messages(game)).toEqual([
      { schema: S, type: "reject", id: "c-1", reason: "not_granted" },
    ]);
  });

  it("withdraws a grant in effect once, closing: the game is sent nothing", () => {
    const game = granted({ insetBottom: () => 72 });
    game.bridge.withdrawGrant();
    game.bridge.withdrawGrant();
    game.send({ schema: S, type: "start", id: "s-1", amount: "100" });
    expect(messages(game)).toEqual([]);
    expect(game.grants).toEqual(["effective", "withdrawn"]);
    expect(game.withdrawals).toEqual(["self-check"]);
  });
});

describe("the gate at the hello (W-110)", () => {
  it("blocks: answers blocked, then sends and accepts nothing", () => {
    const game = createHudGame({
      gameSdk: {
        now: () => Date.UTC(2026, 11, 17),
        policy: {
          "@intraverse/se-client-game-sdk-ts": {
            blocked: [
              { range: [{ below: "1.0.0" }], advisory: "GHSA-2222-3333-4444" },
            ],
          },
        },
      },
    });
    const bridge = mount(game);
    bridge.sendSnapshot(snapshot("active"));
    game.send(controlsHello());
    expect(messages(game)).toEqual([
      {
        schema: S,
        type: "controls",
        granted: false,
        sdk: { status: "blocked", advisory: "GHSA-2222-3333-4444" },
      },
    ]);
    expect(bridge.state()).toBe("blocked");
    expect(game.blocked()).toBe(1);
    game.send(ACK);
    game.send(HELLO);
    bridge.sendSnapshot(later());
    expect(messages(game)).toHaveLength(1);
  });

  it("grants a deprecated SDK as usual, naming the date", () => {
    const game = createHudGame({
      gameSdk: {
        now: () => Date.UTC(2026, 11, 17),
        policy: {
          "@intraverse/se-client-game-sdk-ts": {
            deprecated: [
              { range: [{ below: "1.0.0" }], requiredFrom: "2027-02-15" },
            ],
          },
        },
      },
    });
    mount(game);
    game.send(controlsHello());
    expect(messages(game)[0]).toMatchObject({
      granted: true,
      sdk: { status: "deprecated", requiredFrom: "2027-02-15" },
    });
  });
});
