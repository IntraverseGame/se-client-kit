// T-96's shell half, the SDK version gate (W-110, ADR-026): the compiled and
// configured floors, the ranges, `requiredFrom` on the corrected clock as a
// UTC date, the advisory's closed shape, and semver precedence; a block by the
// protocol floor plays the game ungranted, with no cover (D7).

import { describe, expect, it } from "vitest";

import { mount } from "./fixtures/fake-game.ts";
import { controlsHello, createHudGame, messages } from "./fixtures/fake-hud.ts";
import { snapshot } from "./fixtures/vectors.ts";
import { type GameSdkPolicy, PROTOCOL_FLOORS, sdkGate } from "./sdk-gate.ts";
import { compareSemver, parseSemver, type Semver } from "./semver.ts";

const NAME = "@intraverse/se-client-game-sdk-ts";
const DAY = Date.UTC(2026, 11, 17, 23, 59);

const semverOf = (text: string): Semver => {
  const parsed = parseSemver(text);
  if (parsed === undefined) throw new Error(`${text} is not semver`);
  return parsed;
};

const gate = (version: string, policy?: GameSdkPolicy, now = DAY): unknown =>
  sdkGate(
    { name: NAME, version },
    { now: () => now, ...(policy ? { policy } : {}) },
  ).answer;

describe("semver precedence", () => {
  it.each([
    ["1.0.0-alpha", "1.0.0-alpha.1"],
    ["1.0.0-alpha.1", "1.0.0-alpha.beta"],
    ["1.0.0-alpha.beta", "1.0.0-beta"],
    ["1.0.0-beta.2", "1.0.0-beta.11"],
    ["1.0.0-rc.1", "1.0.0"],
    ["1.4.2-rc.1", "1.4.3"],
    ["9.0.0", "10.0.0"],
    ["1.9.9", "1.10.0"],
    ["99999999999999999999.0.0", "100000000000000000000.0.0"],
  ])("%s is below %s", (low, high) => {
    const a = semverOf(low);
    const b = semverOf(high);
    expect(compareSemver(a, b)).toBeLessThan(0);
    expect(compareSemver(b, a)).toBeGreaterThan(0);
  });

  it("ignores build metadata, and refuses what is not semver", () => {
    expect(compareSemver(semverOf("1.0.0+build.1"), semverOf("1.0.0"))).toBe(0);
    for (const text of ["1.0", "01.0.0", "1.0.0-01", "v1.0.0", "1.0.0-", ""]) {
      expect(parseSemver(text)).toBeUndefined();
    }
  });
});

describe("the gate (W-110)", () => {
  it("answers ok for a name with no entry", () => {
    expect(sdkGate({ name: "another-sdk", version: "0.0.1" })).toEqual({
      answer: { status: "ok" },
      cover: false,
    });
  });

  it("blocks below the compiled floor, 0.0.0 until a protocol change", () => {
    expect(PROTOCOL_FLOORS[NAME]).toBe("0.0.0");
    expect(gate("0.0.0-rc.1")).toEqual({ status: "blocked" });
    expect(gate("0.0.0")).toEqual({ status: "ok" });
  });

  it("covers only for the configuration's block, which wins over the floor's", () => {
    const below = { name: NAME, version: "0.0.0-rc.1" };
    const policy: GameSdkPolicy = {
      [NAME]: {
        blocked: [
          { range: [{ below: "1.0.0" }], advisory: "GHSA-2222-3333-4444" },
        ],
      },
    };
    expect(sdkGate(below, { now: () => DAY })).toEqual({
      answer: { status: "blocked" },
      cover: false,
    });
    expect(sdkGate(below, { now: () => DAY, policy })).toEqual({
      answer: { status: "blocked", advisory: "GHSA-2222-3333-4444" },
      cover: true,
    });
  });

  it("blocks below the configured minimum, one version or per major", () => {
    expect(gate("1.4.2", { [NAME]: { minimum: "1.4.3" } })).toEqual({
      status: "blocked",
    });
    const perMajor: GameSdkPolicy = { [NAME]: { minimum: { "1": "1.4.3" } } };
    expect(gate("1.4.2", perMajor)).toEqual({ status: "blocked" });
    expect(gate("1.4.3", perMajor)).toEqual({ status: "ok" });
    // A major with no entry has no floor beyond the compiled one.
    expect(gate("2.0.0", perMajor)).toEqual({ status: "ok" });
  });

  it("blocks inside a blocked range, with its advisory", () => {
    const policy: GameSdkPolicy = {
      [NAME]: {
        blocked: [
          {
            range: [{ from: "1.2.0", below: "1.2.4" }, { below: "0.5.0" }],
            advisory: "GHSA-2222-3333-4444",
          },
        ],
      },
    };
    expect(gate("1.2.3", policy)).toEqual({
      status: "blocked",
      advisory: "GHSA-2222-3333-4444",
    });
    expect(gate("0.4.0", policy)).toMatchObject({ status: "blocked" });
    expect(gate("1.2.4", policy)).toEqual({ status: "ok" });
    expect(gate("1.1.9", policy)).toEqual({ status: "ok" });
  });

  it("deprecates before requiredFrom, and blocks from it (a UTC date)", () => {
    const policy: GameSdkPolicy = {
      [NAME]: {
        deprecated: [
          {
            range: [{ below: "2.0.0" }],
            requiredFrom: "2026-12-18",
            advisory: "/docs/game-sdk/migrate-to-2",
          },
        ],
      },
    };
    expect(gate("1.0.0", policy)).toEqual({
      status: "deprecated",
      requiredFrom: "2026-12-18",
      advisory: "/docs/game-sdk/migrate-to-2",
    });
    expect(gate("1.0.0", policy, Date.UTC(2026, 11, 18))).toEqual({
      status: "blocked",
      advisory: "/docs/game-sdk/migrate-to-2",
    });
    // `below` excludes 2.0.0 but covers its pre-releases.
    expect(gate("2.0.0-rc.1", policy)).toMatchObject({ status: "deprecated" });
    expect(gate("2.0.0", policy)).toEqual({ status: "ok" });
  });

  it("never sends an advisory outside its closed shape", () => {
    const policy: GameSdkPolicy = {
      [NAME]: {
        blocked: [{ range: [{ below: "9.0.0" }], advisory: "update now!" }],
      },
    };
    expect(gate("1.0.0", policy)).toEqual({ status: "blocked" });
  });

  it("does not read a name from the policy's prototype", () => {
    expect(
      sdkGate(
        { name: "constructor", version: "1.0.0" },
        { now: () => DAY, policy: {} },
      ).answer,
    ).toEqual({ status: "ok" });
  });
});

const BELOW_FLOOR = {
  toasts: "game",
  sdk: { name: NAME, version: "0.0.0-rc.1" },
};

describe("a block by the protocol floor (D7)", () => {
  it("still covers a game the configuration blocks too", () => {
    const game = createHudGame({
      gameSdk: {
        now: () => DAY,
        policy: {
          [NAME]: { blocked: [{ range: [{ below: "1.0.0" }] }] },
        },
      },
    });
    const bridge = mount(game);
    game.send(controlsHello(BELOW_FLOOR));
    expect(bridge.state()).toBe("blocked");
    expect(game.blocked()).toBe(1);
  });

  it("plays the game ungranted under the bar, with no cover", () => {
    const game = createHudGame();
    const bridge = mount(game);
    bridge.sendSnapshot(snapshot("active"));
    game.send(controlsHello(BELOW_FLOOR));
    expect(messages(game).map(each => (each as { type: string }).type)).toEqual(
      ["controls", "snapshot", "layout", "settings"],
    );
    expect(messages(game)[0]).toMatchObject({
      granted: false,
      sdk: { status: "blocked" },
    });
    expect(bridge.state()).toBe("ready");
    expect(game.blocked()).toBe(0);
  });
});
