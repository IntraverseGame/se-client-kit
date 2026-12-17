// The SDK's parser of the Wrapper's messages (W-38, W-104, W-107): exact
// fields, closed values, and amounts that are never a JavaScript `number`.

import { describe, expect, it } from "vitest";

import { MONEY, ROUND, stepsSnapshot } from "./fixtures/game.ts";
import { parseWrapperMessage } from "./wrapper-parse.ts";

const S = "se.controller/1";
const GRANTED = {
  schema: S,
  type: "controls",
  granted: true,
  toasts: "game",
  mode: "demo",
  unit: "EUR",
  decimals: 2,
  sdk: { status: "ok" },
};

describe("parseWrapperMessage", () => {
  it.each([
    GRANTED,
    {
      schema: S,
      type: "controls",
      granted: false,
      sdk: { status: "blocked", advisory: "/docs/game-sdk/security" },
    },
    {
      schema: S,
      type: "controls",
      granted: false,
      sdk: { status: "deprecated", requiredFrom: "2027-02-15" },
    },
    { schema: S, type: "money", ...MONEY },
    {
      schema: S,
      type: "autoplayPolicy",
      counts: null,
      requireLossLimit: false,
    },
    { schema: S, type: "status", status: "autoplay" },
    { schema: S, type: "snapshot", snapshot: stepsSnapshot(ROUND, [1]) },
    { schema: S, type: "reject", id: "c1", reason: "no_activation" },
    { schema: S, type: "ok", id: "c1" },
    { schema: S, type: "layout", insetBottom: 0 },
    { schema: S, type: "settings", turbo: false },
    { schema: S, type: "sound", on: true },
    { schema: S, type: "rounds", depth: 8 },
  ])("takes a well-formed $type", message => {
    expect(parseWrapperMessage(message)).toEqual(message);
  });

  it.each([
    ["another schema", { ...GRANTED, schema: "se.controller/2" }],
    ["an unknown type", { schema: S, type: "navigate" }],
    ["an extra field", { ...GRANTED, balance: "1" }],
    ["a granted answer without its unit", { ...GRANTED, unit: undefined }],
    ["a bad unit", { ...GRANTED, unit: "eur" }],
    ["decimals above 77", { ...GRANTED, decimals: 78 }],
    [
      "an advisory with ok",
      { ...GRANTED, sdk: { status: "ok", advisory: "/docs/game-sdk/x" } },
    ],
    [
      "deprecated without its date",
      { ...GRANTED, sdk: { status: "deprecated" } },
    ],
    [
      "a free-text advisory",
      { ...GRANTED, sdk: { status: "blocked", advisory: "update now" } },
    ],
    [
      "a number amount",
      {
        schema: S,
        type: "money",
        ...MONEY,
        armed: { value: 100, formatted: "€1" },
      },
    ],
    [
      "an amount with an extra field",
      {
        schema: S,
        type: "money",
        ...MONEY,
        payout: { value: "1", formatted: "x", raw: 1 },
      },
    ],
    ["no stakes", { schema: S, type: "money", ...MONEY, stakes: [] }],
    [
      "a fractional count",
      {
        schema: S,
        type: "autoplayPolicy",
        counts: [1.5],
        requireLossLimit: false,
      },
    ],
    [
      "a status the first release lacks",
      { schema: S, type: "status", status: "offline" },
    ],
    [
      "an unknown reason",
      { schema: S, type: "reject", id: "c1", reason: "nope" },
    ],
    ["a bad id", { schema: S, type: "ok", id: "c 1" }],
    ["a negative inset", { schema: S, type: "layout", insetBottom: -1 }],
    ["a string on", { schema: S, type: "sound", on: "true" }],
    [
      "a snapshot without steps",
      {
        schema: S,
        type: "snapshot",
        snapshot: { presentation: "steps", version: 1 },
      },
    ],
    ["an array", [GRANTED]],
  ])("ignores %s", (_name, message) => {
    expect(parseWrapperMessage(message)).toBeUndefined();
  });
});
