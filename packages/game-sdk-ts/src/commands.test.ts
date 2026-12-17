// The client's commands (RFC-013 section F; decisions 27, 33, 43, 91): ids,
// answers, the typed error with its docs anchor and explanation, the 35 s
// timeout, the pending bound, `not_granted` without a grant, a not-granted
// pick settled by the Snapshots, `revealed`, `setSound`, the events, `close`.

import { describe, expect, it } from "vitest";

import type { GameSdk } from "./client-types.ts";
import { COMMAND_TIMEOUT_MS } from "./commands.ts";
import { ControllerError } from "./errors.ts";
import { createFakeWrapper, type FakeWrapper } from "./fake-wrapper.ts";
import {
  HUD_GAME,
  MONEY,
  PLAIN_GAME,
  ROUND,
  stepsSnapshot,
} from "./fixtures/game.ts";

const S = "se.controller/1";

const grantedSdk = async (
  debug = false,
): Promise<{ readonly wrapper: FakeWrapper; readonly sdk: GameSdk }> => {
  const wrapper = createFakeWrapper();
  const sdk = await wrapper.connect({ ...HUD_GAME, debug });
  return { wrapper, sdk };
};

const ungrantedSdk = async (): Promise<{
  readonly wrapper: FakeWrapper;
  readonly sdk: GameSdk;
}> => {
  const wrapper = createFakeWrapper();
  const connecting = wrapper.connect({
    ...PLAIN_GAME,
    capabilities: ["reveal", "sound"],
  });
  wrapper.snapshot(stepsSnapshot(ROUND, []));
  return { wrapper, sdk: await connecting };
};

const lastId = (wrapper: FakeWrapper): string => {
  const last = wrapper.received.at(-1);
  if (last === undefined || !("id" in last) || last.id === undefined)
    throw new Error("no command");
  return last.id;
};

describe("HUD commands", () => {
  it("send their fields with an id and settle on ok", async () => {
    const { wrapper, sdk } = await grantedSdk();
    const staking = sdk.setStake("200");
    expect(wrapper.last("stake")).toEqual({
      schema: S,
      type: "stake",
      id: lastId(wrapper),
      amount: "200",
    });
    wrapper.ok(lastId(wrapper));
    await expect(staking).resolves.toBeUndefined();
    void sdk.cashOut();
    expect(wrapper.last("cashout")).toEqual({
      schema: S,
      type: "cashout",
      id: lastId(wrapper),
    });
  });

  it("reject with a typed reason, its docs anchor, and the armed stake's text", async () => {
    const { wrapper, sdk } = await grantedSdk(true);
    wrapper.money(MONEY);
    const starting = sdk.start("200");
    wrapper.reject(lastId(wrapper), "stale");
    const error: unknown = await starting.catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ControllerError);
    expect(error).toMatchObject({
      reason: "stale",
      docs: "https://github.com/IntraverseGame/se-client-kit/blob/@intraverse/se-client-game-sdk-ts@0.0.0/docs/game-sdk/errors.md#stale",
      message:
        "stale: stake €2.00 is not the armed stake €1.00; call setStake first",
    });
    expect(wrapper.console.debug.flat().join(" ")).toContain(
      "start rejected: stale",
    );
  });

  it("see the new armed stake once setStake resolves, as the money goes first", async () => {
    const { wrapper, sdk } = await grantedSdk();
    wrapper.money(MONEY);
    let armed: string | undefined;
    sdk.on("money", money => {
      armed = money.armed?.value;
    });
    const staking = sdk.setStake("200").then(() => armed);
    // The Wrapper arms first: its `money` with the stake, then the `ok`.
    wrapper.money({ ...MONEY, armed: { value: "200", formatted: "€2.00" } });
    wrapper.ok(lastId(wrapper));
    await expect(staking).resolves.toBe("200");
  });

  it("ignore a later controls: a grant is withdrawn by reloading the frame", async () => {
    const { wrapper, sdk } = await grantedSdk();
    const starting = sdk.start("100");
    wrapper.send({ type: "controls", granted: false, sdk: { status: "ok" } });
    wrapper.ok(lastId(wrapper));
    await expect(starting).resolves.toBeUndefined();
    expect(sdk.grant.granted).toBe(true);
  });

  it("are refused not_granted and not sent without the grant", async () => {
    const { wrapper, sdk } = await ungrantedSdk();
    const sent = wrapper.received.length;
    const reasons = await Promise.all(
      [
        sdk.setStake("1"),
        sdk.start("1"),
        sdk.cashOut(),
        sdk.autoplay({ rounds: 10 }),
      ].map(command => command.catch((error: unknown) => error)),
    );
    expect(reasons).toEqual(
      Array.from({ length: 4 }, () =>
        expect.objectContaining({ reason: "not_granted" }),
      ),
    );
    expect(wrapper.received).toHaveLength(sent);
  });

  it("time out after 35 s; autoplay waits for the player and leaves out absent limits", async () => {
    const { wrapper, sdk } = await grantedSdk();
    const starting = sdk.start("100");
    const autoplaying = sdk.autoplay({ rounds: 10, stopOnWin: true });
    expect(wrapper.last("autoplay")).toEqual({
      schema: S,
      type: "autoplay",
      id: lastId(wrapper),
      rounds: 10,
      stopOnWin: true,
    });
    wrapper.advance(COMMAND_TIMEOUT_MS - 1);
    wrapper.advance(1);
    await expect(starting).rejects.toMatchObject({ reason: "timeout" });
    wrapper.advance(600_000);
    wrapper.ok(lastId(wrapper));
    await expect(autoplaying).resolves.toBeUndefined();
  });

  it("refuse a ninth pending command timeout at once, unsent", async () => {
    const { wrapper, sdk } = await grantedSdk();
    for (let index = 0; index < 8; index += 1) void sdk.cashOut();
    const sent = wrapper.received.length;
    await expect(sdk.cashOut()).rejects.toMatchObject({ reason: "timeout" });
    expect(wrapper.received).toHaveLength(sent);
  });

  it("never reuse an id across connects in one page", async () => {
    const first = await grantedSdk();
    void first.sdk.cashOut();
    const second = await grantedSdk();
    void second.sdk.cashOut();
    expect(lastId(second.wrapper)).not.toBe(lastId(first.wrapper));
  });

  it("reject closed once the SDK is closed", async () => {
    const { sdk } = await grantedSdk();
    const starting = sdk.start("100");
    sdk.close();
    await expect(starting).rejects.toMatchObject({ reason: "closed" });
    await expect(sdk.cashOut()).rejects.toMatchObject({ reason: "closed" });
  });
});

describe("pick and revealed (decision 91)", () => {
  it("granted: settle on the answer", async () => {
    const { wrapper, sdk } = await grantedSdk();
    const picking = sdk.pick(0, 2);
    expect(wrapper.last("action")).toMatchObject({
      verb: "pick",
      args: { step: 0, option: 2 },
    });
    wrapper.ok(lastId(wrapper));
    await expect(picking).resolves.toBeUndefined();
    const revealing = sdk.revealed(ROUND);
    expect(wrapper.last("revealed")).toEqual({
      schema: S,
      type: "revealed",
      roundId: ROUND,
      id: lastId(wrapper),
    });
    wrapper.ok(lastId(wrapper));
    await expect(revealing).resolves.toBeUndefined();
  });

  it("not granted: a pick lands on the Snapshot of its round showing the option", async () => {
    const { wrapper, sdk } = await ungrantedSdk();
    const picking = sdk.pick(0, 2);
    wrapper.ok(lastId(wrapper));
    wrapper.snapshot(stepsSnapshot(ROUND, []));
    wrapper.snapshot(stepsSnapshot(ROUND, [2]));
    await expect(picking).resolves.toBeUndefined();
  });

  it.each([
    ["another option", stepsSnapshot(ROUND, [1])],
    [
      "another round",
      stepsSnapshot("01890a5d-ac96-774b-bcce-b302099a8058", []),
    ],
  ])("not granted: a pick is superseded by %s", async (_name, snapshot) => {
    const { wrapper, sdk } = await ungrantedSdk();
    const picking = sdk.pick(0, 2);
    wrapper.snapshot(snapshot);
    await expect(picking).rejects.toMatchObject({ reason: "superseded" });
  });

  it("not granted: a pick rejects on a reject, else times out", async () => {
    const { wrapper, sdk } = await ungrantedSdk();
    const refused = sdk.pick(0, 9);
    wrapper.reject(lastId(wrapper), "not_legal");
    await expect(refused).rejects.toMatchObject({ reason: "not_legal" });
    const waiting = sdk.pick(0, 1);
    wrapper.advance(COMMAND_TIMEOUT_MS);
    await expect(waiting).rejects.toMatchObject({ reason: "timeout" });
  });

  it("not granted: revealed resolves once posted, without an id", async () => {
    const { wrapper, sdk } = await ungrantedSdk();
    await expect(sdk.revealed()).resolves.toBeUndefined();
    expect(wrapper.last("revealed")).toEqual({ schema: S, type: "revealed" });
  });
});

describe("sound and the events", () => {
  it("sends setSound only with the sound capability and no grant", async () => {
    const { wrapper, sdk } = await ungrantedSdk();
    sdk.setSound(false);
    expect(wrapper.last("sound")).toEqual({
      schema: S,
      type: "sound",
      on: false,
    });
    const granted = await grantedSdk();
    granted.sdk.setSound(true);
    expect(granted.wrapper.last("sound")).toBeUndefined();
  });

  it("gives each event its value, the latest at once, until unsubscribed", async () => {
    const { wrapper, sdk } = await grantedSdk();
    wrapper.money(MONEY);
    wrapper.autoplayPolicy({ counts: [10, 25], requireLossLimit: false });
    wrapper.status("settling");
    wrapper.send({ type: "rounds", depth: 8 });
    wrapper.send({ type: "settings", turbo: true });
    wrapper.send({ type: "sound", on: false });
    const heard: unknown[] = [];
    for (const event of [
      "money",
      "autoplayPolicy",
      "status",
      "rounds",
      "settings",
      "sound",
    ] as const) {
      sdk.on(event, value => heard.push(value));
    }
    expect(heard).toEqual([
      MONEY,
      { counts: [10, 25], requireLossLimit: false },
      "settling",
      8,
      true,
      false,
    ]);
    const off = sdk.on("status", value => heard.push(value));
    off();
    wrapper.status("none");
    expect(heard.at(-1)).toBe("none");
    expect(heard.filter(each => each === "none")).toHaveLength(1);
  });
});
