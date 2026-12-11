// W-57: a cover shown as the alert fills its message, the page's alert region,
// once the region is in the page, every time the cover shows, so the same
// cover returning (a second failed round) is announced again.

import { describe, expect, it } from "vitest";

import { createSections, elementBuilder } from "./dom.ts";
import { messagesFor } from "./messages.ts";
import type { StagePlan } from "./stage-plan.ts";
import { createStageView } from "./stage-view.ts";

const m = messagesFor("en").messages;

const FAILED: StagePlan = {
  frameShown: true,
  inert: true,
  overlay: {
    form: "cover",
    cover: {
      key: "verification-failed",
      heading: m["state.verificationFailed"],
      icon: "error",
      lines: [],
      alert: true,
      focusOnPlayer: false,
    },
  },
};

const PLAYABLE: StagePlan = {
  frameShown: true,
  inert: false,
  overlay: { form: "none" },
};

describe("the cover's alert region (W-57)", () => {
  it("is filled again when the same cover returns", () => {
    const el = elementBuilder(document);
    const stage = createStageView(
      document,
      el,
      createSections(document),
      el("button"),
      el("div"),
    );
    stage.show(FAILED, m, "en");
    const first = stage.element.querySelector('[role="alert"] h1');
    stage.show(PLAYABLE, m, "en");
    stage.show(FAILED, m, "en");
    const again = stage.element.querySelector('[role="alert"] h1');
    expect(first?.textContent).toContain(m["state.verificationFailed"]);
    expect(again?.textContent).toContain(m["state.verificationFailed"]);
    expect(again).not.toBe(first);
  });
});
