// The configuration's `gameSdk` (W-110, ADR-026): the SDK version gate's
// policy, read as the shell's `GameSdkPolicy`; anything malformed refuses the
// whole document with `invalid-game-sdk`, naming the field and no value.

import { describe, expect, it } from "vitest";

import { validateEnvironmentConfig } from "./environment-config.ts";
import { environmentDocument, SE_ORIGIN } from "./fixtures/environment.ts";
import { readGameSdkConfig } from "./game-sdk-config.ts";

const SDK = "@intraverse/se-client-game-sdk-ts";
const RANGE = [{ from: "1.0.0", below: "1.2.0" }];

describe("gameSdk (W-110)", () => {
  it("reads a full policy as given", () => {
    const policy = {
      [SDK]: {
        minimum: { "1": "1.4.3", "2": "2.0.0-rc.1" },
        blocked: [{ range: RANGE, advisory: "GHSA-2c2c-3f3f-4g4g" }],
        deprecated: [
          {
            range: [{ below: "1.3.0" }],
            requiredFrom: "2028-02-29",
            advisory: "/docs/game-sdk/security/1-2",
          },
        ],
      },
    };
    expect(readGameSdkConfig(policy)).toEqual(policy);
  });

  it.each([
    ["not a record", []],
    ["an empty name", { "": {} }],
    ["a name over 64 characters", { ["x".repeat(65)]: {} }],
    ["an unknown entry key", { [SDK]: { latest: "1.0.0" } }],
    ["a minimum that is not semver", { [SDK]: { minimum: "1.4" } }],
    ["a floor of another major", { [SDK]: { minimum: { "1": "2.0.0" } } }],
    ["a major with a leading zero", { [SDK]: { minimum: { "01": "1.0.0" } } }],
    ["an empty range", { [SDK]: { blocked: [{ range: [] }] } }],
    ["a bound without below", { [SDK]: { blocked: [{ range: [{}] }] } }],
    [
      "free text as an advisory",
      { [SDK]: { blocked: [{ range: RANGE, advisory: "update now" }] } },
    ],
    [
      "deprecated without requiredFrom",
      { [SDK]: { deprecated: [{ range: RANGE }] } },
    ],
    [
      "an impossible date",
      { [SDK]: { deprecated: [{ range: RANGE, requiredFrom: "2027-02-30" }] } },
    ],
  ])("refuses %s", (_name, value) => {
    expect(readGameSdkConfig(value)).toBeUndefined();
  });

  it("refuses the whole document for a malformed one, naming only the field", () => {
    const result = validateEnvironmentConfig(
      { ...environmentDocument(), gameSdk: { [SDK]: { minimum: "1.4" } } },
      SE_ORIGIN,
    );
    expect(result).toEqual({
      ok: false,
      issues: [{ code: "invalid-game-sdk", field: "gameSdk" }],
    });
  });

  it("keeps a valid one in the accepted configuration, and none when absent", () => {
    const gameSdk = { [SDK]: { minimum: "1.4.3" } };
    expect(
      validateEnvironmentConfig(
        { ...environmentDocument(), gameSdk },
        SE_ORIGIN,
      ),
    ).toMatchObject({ ok: true, config: { gameSdk } });
    expect(
      validateEnvironmentConfig(environmentDocument(), SE_ORIGIN),
    ).not.toHaveProperty("config.gameSdk");
  });
});

/** The configuration's answer for a document with `gameSdk`. */
const withGameSdk = (gameSdk: unknown) =>
  validateEnvironmentConfig({ ...environmentDocument(), gameSdk }, SE_ORIGIN);

/** The configuration's answer for a document with `gameSdkDenyOrigins`. */
const withDeny = (gameSdkDenyOrigins: unknown) =>
  validateEnvironmentConfig(
    { ...environmentDocument(), gameSdkDenyOrigins },
    SE_ORIGIN,
  );

describe("gameSdkDenyOrigins, the emergency switch (S1)", () => {
  it("reads the deny-list beside the policy per SDK name", () => {
    expect(
      validateEnvironmentConfig(
        {
          ...environmentDocument(),
          gameSdk: { [SDK]: { minimum: "1.4.3" } },
          gameSdkDenyOrigins: ["https://game.example"],
        },
        SE_ORIGIN,
      ),
    ).toMatchObject({
      ok: true,
      config: {
        gameSdk: { [SDK]: { minimum: "1.4.3" } },
        gameSdkDenyOrigins: ["https://game.example"],
      },
    });
  });

  it("refuses a denyOrigins key inside gameSdk, as an SDK name with no valid entry", () => {
    expect(withGameSdk({ denyOrigins: ["https://game.example"] })).toEqual({
      ok: false,
      issues: [{ code: "invalid-game-sdk", field: "gameSdk" }],
    });
  });

  it.each([
    ["not a list", "https://game.example"],
    ["a URL, not an origin", ["https://game.example/"]],
    ["a path", ["https://game.example/play"]],
    ["plain http outside a local document", ["http://game.example"]],
    ["an origin twice", ["https://a.example", "https://a.example"]],
    ["a number", [1]],
  ])("refuses the whole document for %s", (_case, denyOrigins) => {
    expect(withDeny(denyOrigins)).toEqual({
      ok: false,
      issues: [
        { code: "invalid-game-sdk-deny-origins", field: "gameSdkDenyOrigins" },
      ],
    });
  });
});
