// The game's side of the `turbo` capability (RFC-010, W-38): the page's
// transitions are 150 ms with turbo off and none with it on, set through the
// CSSOM only, and nothing is answered to a `settings`. The `settings` message's
// parsing is the SDK's, tested with it.

import { describe, expect, it } from "vitest";

import { mount } from "./fixtures/page.ts";
import { DEFAULT_SETTINGS } from "./protocol.ts";
import { MOTION_MS, motionMs } from "./turbo.ts";

const root = document.documentElement;

const mounted = async () => {
  root.style.removeProperty("--rg-motion");
  delete root.dataset["turbo"];
  const { wrapper } = await mount();
  return wrapper;
};

describe("the game's motion under turbo (RFC-010)", () => {
  it("is 150 ms with turbo off and none with it on", () => {
    expect(MOTION_MS).toEqual({ off: 150, on: 0 });
    expect(motionMs(DEFAULT_SETTINGS)).toBe(150);
    expect(motionMs({ turbo: true })).toBe(0);
  });

  it("applies each settings to the page, through the CSSOM only", async () => {
    const wrapper = await mounted();
    wrapper.send({ type: "settings", turbo: true });
    expect(root.style.getPropertyValue("--rg-motion")).toBe("0ms");
    expect(root.dataset["turbo"]).toBe("true");
    wrapper.send({ type: "settings", turbo: false });
    expect(root.style.getPropertyValue("--rg-motion")).toBe("150ms");
    expect(root.dataset["turbo"]).toBe("false");
    expect(document.querySelector("[style]:not(html)")).toBeNull();
    // Nothing is answered to a `settings`.
    expect(wrapper.received).toHaveLength(1);
  });

  it("ignores a malformed settings", async () => {
    const wrapper = await mounted();
    wrapper.send({ type: "settings", turbo: "on" as unknown as boolean });
    expect(root.dataset["turbo"]).toBeUndefined();
  });
});
