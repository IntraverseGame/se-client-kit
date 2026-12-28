// The removed-control rule (W-46) for a bar control that stays in the page but
// is hidden, as a popover's link is when its popover closes: the browser drops
// the focus to the body, and the rule hands it to a heading on any update.

import { describe, expect, it } from "vitest";

import { type FocusInput, focusTarget } from "./focus-rules.ts";
import { messagesFor } from "./messages.ts";
import { stagePlan } from "./stage-plan.ts";
import { initialState, type WrapperState } from "./wrapper-state.ts";

const state: WrapperState = { ...initialState, blocking: "out-of-sync" };

const inputWith = (over: Partial<FocusInput>): FocusInput => ({
  state,
  cause: "poll",
  plan: stagePlan(messagesFor("en").messages, state, false),
  calling: false,
  cover: undefined,
  coverChanged: true,
  coverHeading: globalThis.document.createElement("h1"),
  bar: {
    error: undefined,
    alertChanged: false,
    changed: true,
    showsRound: false,
    statusHeading: undefined,
    alertHeading: undefined,
  },
  frameHadFocus: false,
  barControl: undefined,
  focusDropped: true,
  ...over,
});

describe("the removed-control rule for a hidden control (W-46)", () => {
  it("hands the focus a connected control dropped to the heading", () => {
    const barControl = globalThis.document.createElement("a");
    globalThis.document.body.append(barControl);
    const input = inputWith({ barControl });
    expect(focusTarget(input)).toBe(input.coverHeading);
  });

  it("moves nothing while the control keeps the focus, or when none had it", () => {
    const barControl = globalThis.document.createElement("a");
    expect(
      focusTarget(inputWith({ barControl, focusDropped: false })),
    ).toBeUndefined();
    expect(focusTarget(inputWith({}))).toBeUndefined();
  });
});
