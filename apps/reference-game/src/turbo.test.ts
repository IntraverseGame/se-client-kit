// The game's side of the `turbo` capability (RFC-010, W-38): the `settings`
// message is taken with exactly its fields and a boolean `turbo`, and refused
// otherwise; the page's transitions are 150 ms with turbo off and none with it
// on, set through the CSSOM only; a `settings` from anywhere but the parent is
// ignored, and nothing is answered to one.

import { describe, expect, it } from "vitest";

import { fakeParent, PARENT_ORIGIN } from "./fixtures/parent.ts";
import { mountGame } from "./mount.ts";
import { DEFAULT_SETTINGS, parseWrapperMessage, SCHEMA } from "./protocol.ts";
import { MOTION_MS, motionMs } from "./turbo.ts";

const settings = (turbo: unknown): unknown => ({
  schema: SCHEMA,
  type: "settings",
  turbo,
});

const root = document.documentElement;

const mounted = () => {
  const host = document.createElement("div");
  document.body.replaceChildren(host);
  root.style.removeProperty("--rg-motion");
  delete root.dataset["turbo"];
  const parent = fakeParent();
  mountGame({
    doc: document,
    host,
    parent: parent.window,
    parentOrigin: PARENT_ORIGIN,
    listen: parent.listen,
  });
  return parent;
};

describe("the settings message (RFC-010)", () => {
  it("takes turbo on and off, as a fresh frozen copy", () => {
    for (const turbo of [false, true]) {
      const data = settings(turbo);
      const parsed = parseWrapperMessage(data);
      expect(parsed).toEqual(data);
      expect(parsed).not.toBe(data);
      expect(Object.isFrozen(parsed)).toBe(true);
    }
  });

  it.each<[string, unknown]>([
    ["a string turbo", settings("true")],
    ["a numeric turbo", settings(1)],
    ["a missing turbo", { schema: SCHEMA, type: "settings" }],
    [
      "the earlier speed fields",
      { schema: SCHEMA, type: "settings", speed: "turbo", skipScreens: true },
    ],
    ["an extra field", { ...(settings(true) as object), speed: "turbo" }],
    [
      "another schema",
      { ...(settings(true) as object), schema: "se.controller/2" },
    ],
  ])("refuses %s", (_name, data) => {
    expect(parseWrapperMessage(data)).toBeUndefined();
  });
});

describe("the game's motion under turbo (RFC-010)", () => {
  it("is 150 ms with turbo off and none with it on", () => {
    expect(MOTION_MS).toEqual({ off: 150, on: 0 });
    expect(motionMs(DEFAULT_SETTINGS)).toBe(150);
    expect(motionMs({ turbo: true })).toBe(0);
  });

  it("applies each settings to the page, through the CSSOM only", () => {
    const parent = mounted();
    parent.send(settings(true));
    expect(root.style.getPropertyValue("--rg-motion")).toBe("0ms");
    expect(root.dataset["turbo"]).toBe("true");
    parent.send(settings(false));
    expect(root.style.getPropertyValue("--rg-motion")).toBe("150ms");
    expect(root.dataset["turbo"]).toBe("false");
    expect(document.querySelector("[style]:not(html)")).toBeNull();
  });

  it("ignores settings from anywhere but its parent, and malformed ones", () => {
    const parent = mounted();
    parent.send(settings(true), { origin: "https://elsewhere.example.test" });
    parent.send(settings("on"));
    expect(root.dataset["turbo"]).toBeUndefined();
    // Nothing is answered to a `settings`.
    expect(parent.posted).toHaveLength(1);
  });
});
