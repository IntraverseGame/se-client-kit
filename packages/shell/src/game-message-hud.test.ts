// T-96's shell half, the parser (W-38's message rules, W-104, W-105, W-111):
// the closed schema of every new game message and each field's bounds.

import { describe, expect, it } from "vitest";

import { CONTROLLER_SCHEMA, ROUND_STATUSES } from "./controller-protocol.ts";
import { parseGameMessage } from "./game-message.ts";

const SDK = { name: "@intraverse/se-client-game-sdk-ts", version: "0.1.0" };

const hello = (
  extra: Readonly<Record<string, unknown>>,
): Readonly<Record<string, unknown>> => ({
  schema: CONTROLLER_SCHEMA,
  type: "hello",
  presentations: ["steps"],
  statuses: [...ROUND_STATUSES],
  ...extra,
});

const kindOf = (data: unknown): string => parseGameMessage(data).kind;

describe("the hello's controls (W-38, W-104)", () => {
  it("takes controls exactly with the controls capability", () => {
    const parsed = parseGameMessage(
      hello({
        capabilities: ["reveal", "controls"],
        controls: { toasts: "game", sdk: SDK },
      }),
    );
    expect(parsed).toEqual({
      kind: "hello",
      message: hello({
        capabilities: ["reveal", "controls"],
        controls: { toasts: "game", sdk: SDK },
      }),
    });
    expect(
      kindOf(
        hello({ capabilities: ["controls"], controls: { toasts: "wrapper" } }),
      ),
    ).toBe("hello");
  });

  it.each([
    ["the capability without the field", { capabilities: ["controls"] }],
    [
      "the field without the capability",
      { capabilities: ["reveal"], controls: { toasts: "game" } },
    ],
    ["the field with no capabilities", { controls: { toasts: "game" } }],
    [
      "toasts outside the list",
      { capabilities: ["controls"], controls: { toasts: "both" } },
    ],
    [
      "an extra key in controls",
      { capabilities: ["controls"], controls: { toasts: "game", x: 1 } },
    ],
    [
      "controls not an object",
      { capabilities: ["controls"], controls: "game" },
    ],
    [
      "sdk with an extra key",
      {
        capabilities: ["controls"],
        controls: { toasts: "game", sdk: { ...SDK, build: 1 } },
      },
    ],
    [
      "an empty sdk name",
      {
        capabilities: ["controls"],
        controls: { toasts: "game", sdk: { ...SDK, name: "" } },
      },
    ],
    [
      "an sdk name of 65 characters",
      {
        capabilities: ["controls"],
        controls: { toasts: "game", sdk: { ...SDK, name: "a".repeat(65) } },
      },
    ],
    [
      "a version that is not semver",
      {
        capabilities: ["controls"],
        controls: { toasts: "game", sdk: { ...SDK, version: "1.0" } },
      },
    ],
    [
      "a version of 33 characters",
      {
        capabilities: ["controls"],
        controls: {
          toasts: "game",
          sdk: { ...SDK, version: `1.0.0-${"a".repeat(27)}` },
        },
      },
    ],
    [
      "an unknown capability",
      { capabilities: ["hud", "controls"], controls: { toasts: "game" } },
    ],
  ])("ignores a hello with %s", (_name, extra) => {
    expect(kindOf(hello(extra))).toBe("ignored");
  });

  it("takes an sdk name of 64 and a version of 32 characters", () => {
    expect(
      kindOf(
        hello({
          capabilities: ["controls"],
          controls: {
            toasts: "game",
            sdk: { name: "a".repeat(64), version: `1.0.0-${"a".repeat(26)}` },
          },
        }),
      ),
    ).toBe("hello");
  });
});

describe("controlsAck (W-104)", () => {
  it("takes exactly its two fields", () => {
    expect(kindOf({ schema: CONTROLLER_SCHEMA, type: "controlsAck" })).toBe(
      "controlsAck",
    );
    expect(
      kindOf({ schema: CONTROLLER_SCHEMA, type: "controlsAck", id: "a" }),
    ).toBe("ignored");
  });
});

const command = (
  type: string,
  extra: Readonly<Record<string, unknown>>,
): unknown => ({ schema: CONTROLLER_SCHEMA, type, id: "c-1", ...extra });

describe("the HUD's commands (W-105, W-111)", () => {
  it.each(["stake", "start"])("reads %s's amount as base units", type => {
    expect(parseGameMessage(command(type, { amount: "100" }))).toEqual({
      kind: "command",
      type,
      id: "c-1",
      command: command(type, { amount: "100" }),
    });
    for (const bad of ["01", "1.5", "-1", "", "1".repeat(31), 100]) {
      const parsed = parseGameMessage(command(type, { amount: bad }));
      // A well-formed envelope, content failing the schema.
      expect(parsed).toEqual({
        kind: "command",
        type,
        id: "c-1",
        command: undefined,
      });
    }
    expect(kindOf(command(type, { amount: "1".repeat(30) }))).toBe("command");
  });

  it("reads cashout with exactly its id", () => {
    expect(parseGameMessage(command("cashout", {}))).toMatchObject({
      command: command("cashout", {}),
    });
    expect(kindOf(command("cashout", { amount: "1" }))).toBe("ignored");
  });

  it("reads autoplay's optional fields, and nothing else", () => {
    const full = command("autoplay", {
      rounds: 10,
      lossLimit: "500",
      winLimit: "1000",
      stopOnWin: true,
    });
    expect(parseGameMessage(full)).toMatchObject({ command: full });
    expect(parseGameMessage(command("autoplay", { rounds: 10 }))).toMatchObject(
      {
        command: command("autoplay", { rounds: 10 }),
      },
    );
    expect(kindOf(command("autoplay", { rounds: 10, strategy: "x" }))).toBe(
      "ignored",
    );
    expect(kindOf(command("autoplay", {}))).toBe("ignored");
    for (const bad of [
      { rounds: 0 },
      { rounds: 1.5 },
      { rounds: "10" },
      { rounds: 10, lossLimit: "05" },
      { rounds: 10, winLimit: 5 },
      { rounds: 10, stopOnWin: "yes" },
    ]) {
      expect(parseGameMessage(command("autoplay", bad))).toMatchObject({
        kind: "command",
        command: undefined,
      });
    }
  });

  it("ignores a command whose envelope is not well formed", () => {
    for (const id of ["", "a".repeat(65), "a b", 1]) {
      expect(kindOf(command("start", { id, amount: "1" }))).toBe("ignored");
    }
    expect(kindOf(command("start", {}))).toBe("ignored");
    expect(kindOf(command("start", { amount: "1", extra: 1 }))).toBe("ignored");
    expect(kindOf(command("navigate", { to: "lobby" }))).toBe("ignored");
  });
});

describe("revealed with an id (W-105)", () => {
  const roundId = "01890a5d-ac96-774b-bcce-b302099a8057";

  it("takes an optional id beside the optional round id", () => {
    for (const extra of [
      {},
      { roundId },
      { id: "r-1" },
      { roundId, id: "r-1" },
    ]) {
      expect(
        parseGameMessage({
          schema: CONTROLLER_SCHEMA,
          type: "revealed",
          ...extra,
        }),
      ).toEqual({
        kind: "revealed",
        message: { schema: CONTROLLER_SCHEMA, type: "revealed", ...extra },
      });
    }
    expect(
      kindOf({ schema: CONTROLLER_SCHEMA, type: "revealed", id: "a b" }),
    ).toBe("ignored");
  });
});
