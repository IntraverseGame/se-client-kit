// @vitest-environment jsdom
// VT-27: the status page's view over a refresh (V-45).
import { describe, expect, it } from "vitest";

import { ROUND_ID } from "./fixtures/page.ts";
import { answered, mountStatusView as mount } from "./fixtures/status-view.ts";
import {
  mismatchBody,
  mismatchOf,
  OTHER_ROUND_ID,
  statusBody,
} from "./fixtures/status.ts";

describe("a refresh (V-45)", () => {
  it("keeps the focus and rebuilds nothing when the answer is the same", () => {
    const ui = mount();
    ui.show(answered(mismatchBody()));
    const [link] = ui.links();
    const heading = ui.host.querySelector("h1");
    link?.focus();
    ui.show(answered(mismatchBody()), 5_000);
    expect(ui.links()[0]).toBe(link);
    expect(ui.host.querySelector("h1")).toBe(heading);
    expect(document.activeElement).toBe(link);
  });

  it("keeps the focus on the same round when the list changes", () => {
    const ui = mount();
    ui.show(answered(mismatchBody()));
    ui.links()[0]?.focus();
    ui.show(
      answered(mismatchBody(2, [mismatchOf(OTHER_ROUND_ID), mismatchOf()])),
    );
    expect(document.activeElement).toBe(ui.links()[1]);
  });

  it("keeps the focus on the second link of a round that fails two checks", () => {
    const ui = mount();
    const both = [mismatchOf(), mismatchOf(ROUND_ID, "seed_commitment")];
    ui.show(answered(mismatchBody(2, both)));
    ui.links()[1]?.focus();
    ui.show(answered(mismatchBody(3, both)));
    expect(document.activeElement).toBe(ui.links()[1]);
  });

  it("moves the focus to the heading when what held it is gone", () => {
    const ui = mount();
    ui.show({ kind: "unavailable" });
    ui.host.querySelector("button")?.focus();
    ui.show(answered(statusBody()));
    expect(document.activeElement).toBe(ui.host.querySelector("h1"));
  });

  it("moves no focus on its own", () => {
    const ui = mount();
    ui.show({ kind: "unavailable" });
    ui.show(answered(statusBody()));
    expect(document.activeElement).toBe(document.body);
  });
});
