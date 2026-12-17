// `connect` (RFC-013 section F; decisions 35, 49, 83, 88, 89, 96; ADR-024):
// the `hello` and its tiers, settling on the first message, the grant in two
// phases, the version gate's console lines, and the parent origin. Every timer runs on the fake Wrapper's manual clock.

import { describe, expect, it } from "vitest";

import { connectWith } from "./connect.ts";
import { createFakeWrapper } from "./fake-wrapper.ts";
import { HUD_GAME, PLAIN_GAME, ROUND, stepsSnapshot } from "./fixtures/game.ts";
import type { Platform, PlatformMessage } from "./platform.ts";
import { CONTROLLER_SCHEMA, ROUND_STATUSES } from "./vocabulary.ts";

const S = CONTROLLER_SCHEMA;
const SDK = { name: "@intraverse/se-client-game-sdk-ts", version: "0.0.0" };
const ACK = { schema: S, type: "controlsAck" };

describe("the hello and the grant in two phases (decision 96)", () => {
  it("asks in protocol order, acks a granted answer, then resolves granted", async () => {
    const wrapper = createFakeWrapper({ mode: "real" });
    const sdk = await wrapper.connect(HUD_GAME);
    expect(wrapper.received).toEqual([
      {
        schema: S,
        type: "hello",
        presentations: ["steps"],
        statuses: ROUND_STATUSES,
        capabilities: ["inset", "reveal", "sound", "controls"],
        controls: { toasts: "game", sdk: SDK },
      },
      ACK,
    ]);
    expect(sdk.grant).toEqual({
      granted: true,
      mode: "real",
      unit: "EUR",
      decimals: 2,
      sdk: { status: "ok", requiredFrom: null, advisory: null },
    });
  });

  it("brings reveal with controls, and declares all seven statuses by default", async () => {
    const wrapper = createFakeWrapper();
    await wrapper.connect({
      capabilities: ["controls"],
      presentations: ["steps"],
    });
    expect(wrapper.last("hello")).toMatchObject({
      statuses: ROUND_STATUSES,
      capabilities: ["reveal", "controls"],
    });
  });

  it("asks with toasts wrapper by default, and takes a refusal without an ack", async () => {
    const wrapper = createFakeWrapper({ answer: "refuse" });
    const sdk = await wrapper.connect({
      ...HUD_GAME,
      toasts: undefined,
    } as never);
    expect(wrapper.last("hello")?.controls?.toasts).toBe("wrapper");
    expect(wrapper.last("controlsAck")).toBeUndefined();
    expect(sdk.grant).toMatchObject({
      granted: false,
      mode: null,
      sdk: { status: "ok" },
    });
  });

  it("ignores a granted controls once settled, and never acks it", async () => {
    const wrapper = createFakeWrapper({ answer: "silent" });
    const connecting = wrapper.connect(HUD_GAME);
    wrapper.snapshot(stepsSnapshot(ROUND, []));
    const sdk = await connecting;
    wrapper.send({
      type: "controls",
      granted: true,
      toasts: "game",
      mode: "demo",
      unit: "EUR",
      decimals: 2,
      sdk: { status: "ok" },
    });
    expect(sdk.grant.granted).toBe(false);
    expect(wrapper.last("controlsAck")).toBeUndefined();
  });
});

describe("the fallback in tiers (decision 89)", () => {
  it("strips controls and unknown capabilities, then sends a plain hello, then settles", async () => {
    const wrapper = createFakeWrapper({ answer: "silent" });
    let settled = false;
    const connecting = wrapper
      .connect({ ...HUD_GAME, timeoutMs: 500 })
      .then(sdk => {
        settled = true;
        return sdk;
      });
    wrapper.advance(499);
    expect(wrapper.received).toHaveLength(1);
    wrapper.advance(1);
    expect(wrapper.received[1]).toEqual({
      schema: S,
      type: "hello",
      presentations: ["steps"],
      statuses: ROUND_STATUSES,
      capabilities: ["inset", "reveal"],
    });
    wrapper.advance(500);
    expect(wrapper.received[2]).not.toHaveProperty("capabilities");
    await Promise.resolve();
    expect(settled).toBe(false);
    wrapper.advance(500);
    const sdk = await connecting;
    expect(sdk.grant).toEqual({
      granted: false,
      mode: null,
      unit: null,
      decimals: null,
      sdk: null,
    });
    wrapper.advance(10_000);
    expect(wrapper.received).toHaveLength(3);
  });

  it("skips a tier identical to the one before it", () => {
    const wrapper = createFakeWrapper();
    void wrapper.connect({ ...PLAIN_GAME, capabilities: ["inset"] });
    wrapper.advance(2000);
    wrapper.advance(2000);
    expect(wrapper.received.map(each => "capabilities" in each)).toEqual([
      true,
      false,
    ]);
  });

  it("settles on any first message, which the game still hears", async () => {
    const wrapper = createFakeWrapper({ answer: "silent" });
    const connecting = wrapper.connect(HUD_GAME);
    wrapper.advance(2000);
    wrapper.send({ type: "layout", insetBottom: 72 });
    const sdk = await connecting;
    const heard: number[] = [];
    sdk.on("layout", value => heard.push(value));
    expect(sdk.grant.granted).toBe(false);
    expect(heard).toEqual([72]);
  });
});

describe("the version gate's lines (decision 83)", () => {
  it("errors once on blocked, acks nothing, and sends no fallback", async () => {
    const wrapper = createFakeWrapper({
      answer: "refuse",
      sdk: { status: "blocked", advisory: "GHSA-2222-3333-4444" },
    });
    const sdk = await wrapper.connect(HUD_GAME);
    wrapper.advance(10_000);
    expect(wrapper.received.map(each => each.type)).toEqual(["hello"]);
    expect(sdk.grant).toMatchObject({
      granted: false,
      sdk: { status: "blocked", advisory: "GHSA-2222-3333-4444" },
    });
    expect(wrapper.console.error).toHaveLength(1);
    expect(String(wrapper.console.error[0])).toContain("GHSA-2222-3333-4444");
    expect(String(wrapper.console.error[0])).not.toMatch(
      /newer|upgrade|later/u,
    );
  });

  it("warns once per page on deprecated, naming the date, and stays granted", async () => {
    const wrapper = createFakeWrapper({
      sdk: { status: "deprecated", requiredFrom: "2027-02-15" },
    });
    const sdk = await wrapper.connect(HUD_GAME);
    await wrapper.connect(HUD_GAME);
    expect(sdk.grant.granted).toBe(true);
    expect(wrapper.console.warn).toHaveLength(1);
    expect(String(wrapper.console.warn[0])).toContain("2027-02-15");
  });
});

const platformOf = (
  search: string,
  ancestorOrigins?: readonly string[],
): Platform & {
  readonly posted: unknown[];
  readonly fire: (event: PlatformMessage) => void;
} => {
  const posted: unknown[] = [];
  let listener: ((event: PlatformMessage) => void) | undefined;
  return {
    search,
    ...(ancestorOrigins === undefined ? {} : { ancestorOrigins }),
    parent: "parent",
    posted,
    post: (message, targetOrigin) => posted.push([message, targetOrigin]),
    listen: next => {
      listener = next;
      return () => {};
    },
    setTimeout: () => 0,
    clearTimeout: () => {},
    console: { warn: () => {}, error: () => {}, debug: () => {} },
    page: { warned: false, unparented: false },
    fire: event => listener?.(event),
  };
};

describe("the parent origin (decisions 49, 88)", () => {
  it.each([
    ["no parameter", "", undefined],
    [
      "a repeated parameter",
      "?parentOrigin=https%3A%2F%2Fa.example&parentOrigin=https%3A%2F%2Fa.example",
      undefined,
    ],
    ["a wildcard", "?parentOrigin=*", undefined],
    ["a path", "?parentOrigin=https%3A%2F%2Fa.example%2F", undefined],
    ["http off loopback", "?parentOrigin=http%3A%2F%2Fa.example", undefined],
    [
      "a different report",
      "?parentOrigin=https%3A%2F%2Fa.example",
      ["https://b.example"],
    ],
    [
      "a report that is no origin",
      "?parentOrigin=https%3A%2F%2Fa.example",
      ["about:blank"],
    ],
  ])("talks to nobody with %s", async (_name, search, ancestors) => {
    const platform = platformOf(search, ancestors);
    const sdk = await connectWith(platform, PLAIN_GAME);
    expect(platform.posted).toEqual([]);
    expect(sdk.grant.granted).toBe(false);
  });

  it("warns once per page, without debug, when it talks to nobody", async () => {
    const warned: unknown[][] = [];
    const platform = {
      ...platformOf(""),
      console: {
        warn: (...data: unknown[]) => warned.push(data),
        error: () => {},
        debug: () => {},
      },
    };
    await connectWith(platform, PLAIN_GAME);
    await connectWith(platform, PLAIN_GAME);
    expect(warned).toEqual([
      [
        "[se-client-game-sdk] talking to nobody: the frame URL's parentOrigin is missing, repeated, invalid, or not the reported parent",
      ],
    ]);
  });

  it("takes the parameter with a masked report, and only the parent's messages", async () => {
    const platform = platformOf("?parentOrigin=https%3A%2F%2Fa.example", [
      "null",
    ]);
    const connecting = connectWith(platform, PLAIN_GAME);
    expect(platform.posted[0]).toEqual([
      expect.objectContaining({ type: "hello" }),
      "https://a.example",
    ]);
    const layout = { schema: S, type: "layout", insetBottom: 1 };
    platform.fire({
      source: "other",
      origin: "https://a.example",
      data: layout,
    });
    platform.fire({
      source: "parent",
      origin: "https://b.example",
      data: layout,
    });
    platform.fire({
      source: "parent",
      origin: "https://a.example",
      data: { ...layout, extra: 1 },
    });
    platform.fire({
      source: "parent",
      origin: "https://a.example",
      data: { ...layout, insetBottom: 2 },
    });
    const sdk = await connecting;
    const heard: number[] = [];
    sdk.on("layout", value => heard.push(value));
    expect(heard).toEqual([2]);
  });
});
